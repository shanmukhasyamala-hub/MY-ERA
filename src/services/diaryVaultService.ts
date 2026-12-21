import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getBytes,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { generateSafeId } from './userService';
import {
  decryptBinaryMedia,
  decryptDiaryPayload,
  encryptBinaryMedia,
  encryptDiaryPayload,
} from './diaryCrypto';
import type {
  DecryptedDiaryEntry,
  DecryptedDiaryPayload,
  DiaryAttachmentKind,
  DiaryAttachmentMeta,
  DiaryVaultConfig,
  EncryptedDiaryEntryDoc,
} from '../types';

const MAX_MEDIA_BYTES = 12 * 1024 * 1024; // 12 MB cap per encrypted attachment

// --- Vault Header Config (users/{uid}/diaryVault/config) ---
// Cached in-memory per uid (metadata header only; never caches derived CryptoKey or decrypted text)
const vaultConfigCache = new Map<string, DiaryVaultConfig | null>();

export function hasCachedDiaryVaultConfig(uid: string): boolean {
  return vaultConfigCache.has(uid);
}

export function getCachedDiaryVaultConfig(uid: string): DiaryVaultConfig | null {
  return vaultConfigCache.get(uid) ?? null;
}

export function clearDiaryVaultCache(uid?: string): void {
  if (uid) {
    vaultConfigCache.delete(uid);
  } else {
    vaultConfigCache.clear();
  }
}

export async function getDiaryVaultConfig(uid: string): Promise<DiaryVaultConfig | null> {
  const path = `users/${uid}/diaryVault/config`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'diaryVault', 'config'));
    const cfg = snap.exists() ? (snap.data() as DiaryVaultConfig) : null;
    vaultConfigCache.set(uid, cfg);
    return cfg;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveNewDiaryVaultConfig(
  uid: string,
  header: Omit<DiaryVaultConfig, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
): Promise<DiaryVaultConfig> {
  const path = `users/${uid}/diaryVault/config`;
  const payload = {
    id: 'config' as const,
    uid,
    ...header,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'diaryVault', 'config'), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'diaryVault', 'config'));
    const cfg = fresh.data() as DiaryVaultConfig;
    vaultConfigCache.set(uid, cfg);
    return cfg;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDiaryVaultConfig(
  uid: string,
  updates: Partial<
    Pick<
      DiaryVaultConfig,
      | 'iterations'
      | 'passphraseSalt'
      | 'passphraseIv'
      | 'wrappedKeyByPassphrase'
      | 'recoverySalt'
      | 'recoveryIv'
      | 'wrappedKeyByRecovery'
      | 'autoLockMinutes'
    >
  >
): Promise<void> {
  const path = `users/${uid}/diaryVault/config`;
  try {
    await updateDoc(doc(db, 'users', uid, 'diaryVault', 'config'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    const cached = vaultConfigCache.get(uid);
    if (cached) {
      vaultConfigCache.set(uid, { ...cached, ...updates });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Encrypted Diary Entries (users/{uid}/diaryEntries) ---

export async function listAndDecryptDiaryEntries(
  uid: string,
  vaultKey: CryptoKey
): Promise<DecryptedDiaryEntry[]> {
  const path = `users/${uid}/diaryEntries`;
  let docs: EncryptedDiaryEntryDoc[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'diaryEntries'),
      where('uid', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    docs = snap.docs.map((d) => d.data() as EncryptedDiaryEntryDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const decrypted: DecryptedDiaryEntry[] = [];
  for (const item of docs) {
    try {
      const payload = await decryptDiaryPayload(vaultKey, item.iv, item.ciphertext);
      decrypted.push({
        id: item.id,
        uid: item.uid,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        ...payload,
      });
    } catch {
      // Skip any corrupted entry without crashing the rest of the vault
      console.warn(`Could not decrypt diary entry ${item.id}`);
    }
  }

  return decrypted.sort((a, b) => {
    if (a.memoryDate !== b.memoryDate) return b.memoryDate.localeCompare(a.memoryDate);
    return (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);
  });
}

export async function createEncryptedDiaryEntry(
  uid: string,
  vaultKey: CryptoKey,
  payload: DecryptedDiaryPayload
): Promise<DecryptedDiaryEntry> {
  const entryId = generateSafeId('diary');
  const path = `users/${uid}/diaryEntries/${entryId}`;
  const { iv, ciphertext } = await encryptDiaryPayload(vaultKey, payload);
  if (ciphertext.length > 395_000) {
    throw new Error('Encrypted entry exceeds maximum text size. Please shorten text or attach large media separately.');
  }

  const storagePaths = payload.attachments
    .map((a) => a.storagePath)
    .filter((p) => p.startsWith(`users/${uid}/diary/`))
    .slice(0, 8);

  const docData = {
    id: entryId,
    uid,
    version: 1 as const,
    iv,
    ciphertext,
    storagePaths,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'diaryEntries', entryId), docData);
    const fresh = await getDoc(doc(db, 'users', uid, 'diaryEntries', entryId));
    const saved = fresh.data() as EncryptedDiaryEntryDoc;
    return {
      id: saved.id,
      uid: saved.uid,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
      ...payload,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEncryptedDiaryEntry(
  uid: string,
  vaultKey: CryptoKey,
  entryId: string,
  payload: DecryptedDiaryPayload
): Promise<void> {
  const path = `users/${uid}/diaryEntries/${entryId}`;
  // Always generates a brand-new random IV for every update
  const { iv, ciphertext } = await encryptDiaryPayload(vaultKey, payload);
  if (ciphertext.length > 395_000) {
    throw new Error('Encrypted entry exceeds maximum text size.');
  }
  const storagePaths = payload.attachments
    .map((a) => a.storagePath)
    .filter((p) => p.startsWith(`users/${uid}/diary/`))
    .slice(0, 8);

  try {
    await updateDoc(doc(db, 'users', uid, 'diaryEntries', entryId), {
      iv,
      ciphertext,
      storagePaths,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEncryptedDiaryEntry(
  uid: string,
  entryId: string,
  storagePaths: string[] = []
): Promise<void> {
  const path = `users/${uid}/diaryEntries/${entryId}`;
  // Delete associated encrypted Storage blobs first (best effort)
  await Promise.allSettled(
    storagePaths
      .filter((p) => p.startsWith(`users/${uid}/diary/`))
      .map((p) => deleteObject(storageRef(storage, p)))
  );
  try {
    await deleteDoc(doc(db, 'users', uid, 'diaryEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Client-Side Encrypted Media in Firebase Storage (users/{uid}/diary/{blobId}.enc) ---

export async function uploadEncryptedDiaryMedia(
  uid: string,
  vaultKey: CryptoKey,
  fileOrBlob: Blob,
  kind: DiaryAttachmentKind,
  fileName: string,
  durationSec?: number
): Promise<DiaryAttachmentMeta> {
  if (fileOrBlob.size <= 0) {
    throw new Error('Selected attachment is empty.');
  }
  if (fileOrBlob.size > MAX_MEDIA_BYTES) {
    throw new Error('Attachment must be 12 MB or smaller for fast client-side AES-GCM encryption.');
  }

  const plainBuffer = await fileOrBlob.arrayBuffer();
  const { ivBase64, encryptedBytes } = await encryptBinaryMedia(vaultKey, plainBuffer);

  const attId = generateSafeId('att');
  // Opaque randomized path — never exposes original filename or content type in Storage path
  const storagePath = `users/${uid}/diary/${attId}.enc`;
  const targetRef = storageRef(storage, storagePath);

  await uploadBytes(targetRef, encryptedBytes, {
    contentType: 'application/octet-stream',
    customMetadata: {
      encrypted: 'aes-gcm-v1',
      uid,
    },
  });

  return {
    id: attId,
    kind,
    storagePath,
    mimeType: fileOrBlob.type || (kind === 'photo' ? 'image/jpeg' : kind === 'voice' ? 'audio/webm' : 'video/mp4'),
    fileName: fileName.slice(0, 100) || `${kind}_${attId}`,
    sizeBytes: fileOrBlob.size,
    ivBase64,
    durationSec,
  };
}

export async function deleteSingleDiaryMediaBlob(uid: string, storagePath: string): Promise<void> {
  if (!storagePath.startsWith(`users/${uid}/diary/`)) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch {
    // Ignore if already removed
  }
}

export async function downloadAndDecryptDiaryMedia(
  vaultKey: CryptoKey,
  meta: DiaryAttachmentMeta
): Promise<Blob> {
  const targetRef = storageRef(storage, meta.storagePath);
  const encryptedBuffer = await getBytes(targetRef);
  return decryptBinaryMedia(vaultKey, meta.ivBase64, encryptedBuffer, meta.mimeType);
}

// --- Permanent Vault Wipe (Deletes All Encrypted Entries, Storage Blobs, and Vault Config) ---

export async function permanentlyWipeEntireDiaryVault(uid: string): Promise<void> {
  const entriesPath = `users/${uid}/diaryEntries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'diaryEntries'),
      where('uid', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    const allStoragePaths: string[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Partial<EncryptedDiaryEntryDoc>;
      if (Array.isArray(data.storagePaths)) {
        for (const p of data.storagePaths) {
          if (typeof p === 'string' && p.startsWith(`users/${uid}/diary/`)) {
            allStoragePaths.push(p);
          }
        }
      }
    }

    // Wipe encrypted Storage blobs
    await Promise.allSettled(
      allStoragePaths.map((p) => deleteObject(storageRef(storage, p)))
    );

    // Wipe Firestore diaryEntries in batches
    const refs = snap.docs.map((d) => d.ref);
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }

    // Wipe vault config document
    await deleteDoc(doc(db, 'users', uid, 'diaryVault', 'config'));
    vaultConfigCache.set(uid, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, entriesPath);
  }
}
