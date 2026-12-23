import {
  Timestamp,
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
import {
  base64ToUint8Array,
  bytesToBase64Chunked,
  extractExactError,
  getDiaryStorageSettings,
  idbDeleteEncryptedEntry,
  idbDeleteEncryptedMedia,
  idbGetEncryptedMedia,
  idbListEncryptedEntries,
  idbPutEncryptedEntry,
  idbPutEncryptedMedia,
  idbWipeUserVault,
} from './diaryLocalStore';
import type {
  DecryptedDiaryEntry,
  DecryptedDiaryPayload,
  DiaryAttachmentKind,
  DiaryAttachmentMeta,
  DiaryStorageSettings,
  DiaryVaultConfig,
  EncryptedDiaryEntryDoc,
} from '../types';

const MAX_MEDIA_BYTES = 12 * 1024 * 1024; // 12 MB cap per encrypted attachment
const MAX_FIRESTORE_DOC_BYTES = 900_000; // Strict safety ceiling below Firestore's 1 MB limit

class VaultServiceError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'VaultServiceError';
    this.code = code;
  }
}

/**
 * Recursively strips `undefined` values from objects/arrays so Firestore never rejects writes.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    // Preserve Firestore FieldValue sentinels & Timestamp instances
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeDiaryPayload(payload: DecryptedDiaryPayload): DecryptedDiaryPayload {
  const cleanAttachments: DiaryAttachmentMeta[] = (payload.attachments || [])
    .filter((a): a is DiaryAttachmentMeta => Boolean(a && a.id && a.storagePath && a.ivBase64))
    .slice(0, 8)
    .map((a) => {
      const meta: DiaryAttachmentMeta = {
        id: String(a.id),
        kind: a.kind,
        storagePath: String(a.storagePath),
        mimeType: String(a.mimeType || 'application/octet-stream'),
        fileName: String(a.fileName || 'attachment').slice(0, 120),
        sizeBytes: Number.isFinite(a.sizeBytes) ? Math.max(0, Math.round(a.sizeBytes)) : 0,
        ivBase64: String(a.ivBase64),
      };
      if (a.storageProvider) meta.storageProvider = a.storageProvider;
      if (a.remoteUrl) meta.remoteUrl = String(a.remoteUrl);
      if (typeof a.durationSec === 'number' && Number.isFinite(a.durationSec)) {
        meta.durationSec = Math.max(0, Math.round(a.durationSec));
      }
      return meta;
    });

  return {
    title: String(payload.title || 'Untitled Entry').trim().slice(0, 180),
    body: String(payload.body || ''),
    mood: String(payload.mood || 'Reflective').slice(0, 60),
    memoryDate: String(payload.memoryDate || new Date().toISOString().slice(0, 10)),
    entryKind:
      payload.entryKind === 'letter' || payload.entryKind === 'future-letter'
        ? payload.entryKind
        : 'entry',
    unlockDate: payload.entryKind === 'future-letter' ? String(payload.unlockDate || '') : '',
    tags: (payload.tags || [])
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 12),
    attachments: cleanAttachments,
    allowAiReflection: Boolean(payload.allowAiReflection),
  };
}

function estimateJsonBytes(obj: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(obj)).length;
  } catch {
    return 0;
  }
}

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
  const payload = stripUndefinedDeep({
    id: 'config' as const,
    uid,
    ...header,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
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
    await updateDoc(
      doc(db, 'users', uid, 'diaryVault', 'config'),
      stripUndefinedDeep({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
    const cached = vaultConfigCache.get(uid);
    if (cached) {
      vaultConfigCache.set(uid, { ...cached, ...updates });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Encrypted Diary Entries (IndexedDB Default + Cloud Firestore + BYOK Media) ---

export async function listAndDecryptDiaryEntries(
  uid: string,
  vaultKey: CryptoKey
): Promise<DecryptedDiaryEntry[]> {
  const byId = new Map<
    string,
    {
      id: string;
      uid: string;
      iv: string;
      ciphertext: string;
      createdAt: Timestamp | null;
      updatedAt: Timestamp | null;
      updatedAtMs: number;
    }
  >();

  // 1. Load local IndexedDB encrypted entries (fast, offline-ready, default storage)
  try {
    const localDocs = await idbListEncryptedEntries(uid);
    for (const item of localDocs) {
      byId.set(item.id, {
        id: item.id,
        uid: item.uid,
        iv: item.iv,
        ciphertext: item.ciphertext,
        createdAt: Timestamp.fromMillis(item.createdAtMs || Date.now()),
        updatedAt: Timestamp.fromMillis(item.updatedAtMs || Date.now()),
        updatedAtMs: item.updatedAtMs || 0,
      });
    }
  } catch (err) {
    console.warn('IndexedDB diary list fallback:', err);
  }

  // 2. Also load Cloud Firestore entries (best-effort so switching storage modes preserves entries)
  try {
    const q = query(
      collection(db, 'users', uid, 'diaryEntries'),
      where('uid', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const item = d.data() as EncryptedDiaryEntryDoc;
      const cloudMs = item.updatedAt?.toMillis() ?? item.createdAt?.toMillis() ?? 0;
      const existing = byId.get(item.id);
      if (!existing || cloudMs >= existing.updatedAtMs) {
        byId.set(item.id, {
          id: item.id,
          uid: item.uid,
          iv: item.iv,
          ciphertext: item.ciphertext,
          createdAt: item.createdAt ?? null,
          updatedAt: item.updatedAt ?? null,
          updatedAtMs: cloudMs,
        });
      }
    }
  } catch (err) {
    const settings = getDiaryStorageSettings(uid);
    // Only surface Firestore list failure if user explicitly chose Cloud Firestore mode and has no local cache
    if (settings.mode === 'firestore' && byId.size === 0) {
      const info = extractExactError(err);
      throw new VaultServiceError(info.code, info.message);
    }
    console.warn('Firestore diary entries list skipped/unavailable:', err);
  }

  const decrypted: DecryptedDiaryEntry[] = [];
  for (const item of byId.values()) {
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
  rawPayload: DecryptedDiaryPayload
): Promise<DecryptedDiaryEntry> {
  const payload = sanitizeDiaryPayload(rawPayload);
  const entryId = generateSafeId('diary');
  const settings = getDiaryStorageSettings(uid);

  let iv = '';
  let ciphertext = '';
  try {
    const enc = await encryptDiaryPayload(vaultKey, payload);
    iv = enc.iv;
    ciphertext = enc.ciphertext;
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(info.code || 'crypto/encrypt-failed', info.message);
  }

  const storagePaths = payload.attachments
    .map((a) => a.storagePath)
    .filter((p) => typeof p === 'string' && p.length > 0)
    .slice(0, 8);

  const nowMs = Date.now();

  // Mode 1: Device Local Storage (IndexedDB) — Default, zero cloud limit issues
  if (settings.mode === 'indexeddb') {
    try {
      await idbPutEncryptedEntry({
        id: entryId,
        uid,
        version: 1,
        iv,
        ciphertext,
        storagePaths,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      });
      const ts = Timestamp.fromMillis(nowMs);
      return {
        id: entryId,
        uid,
        createdAt: ts,
        updatedAt: ts,
        ...payload,
      };
    } catch (err) {
      const info = extractExactError(err);
      throw new VaultServiceError(info.code || 'indexeddb/write-failed', info.message);
    }
  }

  // Mode 2 & 3: Cloud Firestore (text-only < 900 KB) / BYOK Cloud
  const firestoreDocPayload = stripUndefinedDeep({
    id: entryId,
    uid,
    version: 1 as const,
    iv,
    ciphertext,
    storagePaths: storagePaths.filter((p) => p.startsWith(`users/${uid}/diary/`)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const estimatedBytes = estimateJsonBytes({
    id: entryId,
    uid,
    version: 1,
    iv,
    ciphertext,
    storagePaths: firestoreDocPayload.storagePaths,
  });

  if (estimatedBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new VaultServiceError(
      'firestore/document-too-large',
      `Encrypted entry is ${(estimatedBytes / 1024).toFixed(0)} KB, exceeding Firestore's safe 900 KB text limit. Shorten text or switch Storage Settings to Device Local Storage (IndexedDB).`
    );
  }

  try {
    await setDoc(doc(db, 'users', uid, 'diaryEntries', entryId), firestoreDocPayload);
    // Also mirror encrypted ciphertext to local IndexedDB for instant offline access
    await idbPutEncryptedEntry({
      id: entryId,
      uid,
      version: 1,
      iv,
      ciphertext,
      storagePaths,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    }).catch(() => {});

    const ts = Timestamp.fromMillis(nowMs);
    return {
      id: entryId,
      uid,
      createdAt: ts,
      updatedAt: ts,
      ...payload,
    };
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(info.code, info.message);
  }
}

export async function updateEncryptedDiaryEntry(
  uid: string,
  vaultKey: CryptoKey,
  entryId: string,
  rawPayload: DecryptedDiaryPayload
): Promise<void> {
  const payload = sanitizeDiaryPayload(rawPayload);
  const settings = getDiaryStorageSettings(uid);

  let iv = '';
  let ciphertext = '';
  try {
    // Always generates a brand-new random 12-byte IV for every update
    const enc = await encryptDiaryPayload(vaultKey, payload);
    iv = enc.iv;
    ciphertext = enc.ciphertext;
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(info.code || 'crypto/encrypt-failed', info.message);
  }

  const storagePaths = payload.attachments
    .map((a) => a.storagePath)
    .filter((p) => typeof p === 'string' && p.length > 0)
    .slice(0, 8);

  const nowMs = Date.now();

  if (settings.mode === 'indexeddb') {
    try {
      await idbPutEncryptedEntry({
        id: entryId,
        uid,
        version: 1,
        iv,
        ciphertext,
        storagePaths,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      });
      return;
    } catch (err) {
      const info = extractExactError(err);
      throw new VaultServiceError(info.code || 'indexeddb/update-failed', info.message);
    }
  }

  const cleanUpdate = stripUndefinedDeep({
    id: entryId,
    uid,
    version: 1 as const,
    iv,
    ciphertext,
    storagePaths: storagePaths.filter((p) => p.startsWith(`users/${uid}/diary/`)),
    updatedAt: serverTimestamp(),
  });

  const estimatedBytes = estimateJsonBytes({
    id: entryId,
    uid,
    version: 1,
    iv,
    ciphertext,
    storagePaths: cleanUpdate.storagePaths,
  });

  if (estimatedBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new VaultServiceError(
      'firestore/document-too-large',
      `Encrypted entry is ${(estimatedBytes / 1024).toFixed(0)} KB, exceeding Firestore's safe 900 KB limit.`
    );
  }

  try {
    // Use setDoc with merge so entries originally created in IndexedDB seamlessly sync to Firestore
    await setDoc(doc(db, 'users', uid, 'diaryEntries', entryId), cleanUpdate, { merge: true });
    await idbPutEncryptedEntry({
      id: entryId,
      uid,
      version: 1,
      iv,
      ciphertext,
      storagePaths,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    }).catch(() => {});
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(info.code, info.message);
  }
}

export async function deleteEncryptedDiaryEntry(
  uid: string,
  entryId: string,
  storagePaths: string[] = []
): Promise<void> {
  // 1. Delete associated media blobs (IndexedDB & Firebase Storage)
  await Promise.allSettled(
    storagePaths.map(async (p) => {
      if (p.startsWith('idb://')) {
        await idbDeleteEncryptedMedia(p.slice('idb://'.length));
      } else if (p.startsWith(`users/${uid}/diary/`)) {
        await deleteObject(storageRef(storage, p));
      }
    })
  );

  // 2. Delete from local IndexedDB
  await idbDeleteEncryptedEntry(entryId).catch(() => {});

  // 3. Delete from Cloud Firestore (best-effort if entry was local-only)
  try {
    await deleteDoc(doc(db, 'users', uid, 'diaryEntries', entryId));
  } catch (err) {
    const settings = getDiaryStorageSettings(uid);
    if (settings.mode === 'firestore') {
      const info = extractExactError(err);
      throw new VaultServiceError(info.code, info.message);
    }
  }
}

// --- BYOK Custom Cloud Storage Upload Helper (Encrypted Ciphertext Only) ---

async function uploadCiphertextToByok(
  settings: DiaryStorageSettings,
  attId: string,
  encryptedBytes: Uint8Array
): Promise<{ storagePath: string; remoteUrl: string }> {
  const safeBlob = new Blob([new Uint8Array(encryptedBytes)], {
    type: 'application/octet-stream',
  });
  const encFileName = `${attId}.enc`;

  if (settings.byokProvider === 'cloudinary') {
    const cloudName = settings.cloudinaryCloudName.trim();
    const uploadPreset = settings.cloudinaryUploadPreset.trim();
    if (!cloudName || !uploadPreset) {
      throw new VaultServiceError(
        'byok/missing-config',
        'Enter your Cloudinary Cloud Name and Unsigned Upload Preset in Vault Settings → Storage Settings (BYOK).'
      );
    }
    const form = new FormData();
    form.append('file', safeBlob, encFileName);
    form.append('upload_preset', uploadPreset);
    const resp = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/upload`,
      { method: 'POST', body: form }
    );
    const data = (await resp.json().catch(() => ({}))) as {
      secure_url?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!resp.ok || (!data.secure_url && !data.url)) {
      throw new VaultServiceError(
        `cloudinary/${resp.status}`,
        data.error?.message || `Cloudinary upload failed (HTTP ${resp.status}).`
      );
    }
    const remoteUrl = data.secure_url || data.url || '';
    return { storagePath: `byok://cloudinary/${attId}`, remoteUrl };
  }

  if (settings.byokProvider === 'supabase') {
    const baseUrl = settings.supabaseUrl.trim().replace(/\/+$/, '');
    const bucket = settings.supabaseBucket.trim();
    const anonKey = settings.supabaseAnonKey.trim();
    if (!baseUrl || !bucket || !anonKey) {
      throw new VaultServiceError(
        'byok/missing-config',
        'Enter your Supabase Project URL, Bucket name, and Anon Key in Vault Settings → Storage Settings (BYOK).'
      );
    }
    const objectPath = `encrypted/${encFileName}`;
    const uploadEndpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`;
    const resp = await fetch(uploadEndpoint, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/octet-stream',
        'x-upsert': 'true',
      },
      body: safeBlob,
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new VaultServiceError(
        `supabase/${resp.status}`,
        errText || `Supabase Storage upload failed (HTTP ${resp.status}).`
      );
    }
    return {
      storagePath: `byok://supabase/${bucket}/${objectPath}`,
      remoteUrl: uploadEndpoint,
    };
  }

  // Custom Upload URL
  const uploadUrl = settings.customUploadUrl.trim();
  if (!uploadUrl) {
    throw new VaultServiceError(
      'byok/missing-config',
      'Enter your Custom Upload URL in Vault Settings → Storage Settings (BYOK).'
    );
  }
  const form = new FormData();
  form.append('file', safeBlob, encFileName);
  if (settings.customUploadPreset.trim()) {
    form.append('upload_preset', settings.customUploadPreset.trim());
  }
  const headers: Record<string, string> = {};
  if (settings.customAuthHeader.trim()) {
    headers.Authorization = settings.customAuthHeader.trim();
  }
  const resp = await fetch(uploadUrl, {
    method: 'POST',
    headers,
    body: form,
  });
  const data = (await resp.json().catch(() => ({}))) as {
    secure_url?: string;
    url?: string;
    downloadUrl?: string;
    message?: string;
  };
  const remoteUrl = data.secure_url || data.url || data.downloadUrl || '';
  if (!resp.ok || !remoteUrl) {
    throw new VaultServiceError(
      `byok/${resp.status}`,
      data.message || `Custom storage endpoint returned HTTP ${resp.status} without a file URL.`
    );
  }
  return { storagePath: `byok://custom/${attId}`, remoteUrl };
}

// --- Client-Side Encrypted Media (IndexedDB / BYOK Custom Cloud / Firebase Storage) ---

export async function uploadEncryptedDiaryMedia(
  uid: string,
  vaultKey: CryptoKey,
  fileOrBlob: Blob,
  kind: DiaryAttachmentKind,
  fileName: string,
  durationSec?: number
): Promise<DiaryAttachmentMeta> {
  if (fileOrBlob.size <= 0) {
    throw new VaultServiceError('media/empty', 'Selected attachment is empty.');
  }
  if (fileOrBlob.size > MAX_MEDIA_BYTES) {
    throw new VaultServiceError(
      'media/too-large',
      'Attachment must be 12 MB or smaller for fast client-side AES-GCM encryption.'
    );
  }

  let ivBase64 = '';
  let encryptedBytes: Uint8Array;
  try {
    const plainBuffer = await fileOrBlob.arrayBuffer();
    const enc = await encryptBinaryMedia(vaultKey, plainBuffer);
    ivBase64 = enc.ivBase64;
    encryptedBytes = enc.encryptedBytes;
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(
      info.code || 'crypto/media-encrypt-failed',
      `AES-GCM encryption failed: ${info.message}`
    );
  }

  const attId = generateSafeId('att');
  const cleanMime =
    fileOrBlob.type ||
    (kind === 'photo' ? 'image/jpeg' : kind === 'voice' ? 'audio/webm' : 'video/mp4');
  const cleanFileName = fileName.slice(0, 100) || `${kind}_${attId}`;
  const cleanDuration =
    typeof durationSec === 'number' && Number.isFinite(durationSec)
      ? Math.max(1, Math.round(durationSec))
      : undefined;

  const settings = getDiaryStorageSettings(uid);

  // Save Base64 encrypted bytes helper for IndexedDB
  const saveToIndexedDb = async () => {
    await idbPutEncryptedMedia({
      id: attId,
      uid,
      ivBase64,
      ciphertextBase64: bytesToBase64Chunked(encryptedBytes),
      mimeType: cleanMime,
      kind,
      fileName: cleanFileName,
      sizeBytes: fileOrBlob.size,
      durationSec: cleanDuration,
      createdAtMs: Date.now(),
    });
  };

  // Mode 1: Device Local Storage (IndexedDB) — Default
  if (settings.mode === 'indexeddb') {
    try {
      await saveToIndexedDb();
      const meta: DiaryAttachmentMeta = {
        id: attId,
        kind,
        storagePath: `idb://${attId}`,
        storageProvider: 'indexeddb',
        mimeType: cleanMime,
        fileName: cleanFileName,
        sizeBytes: fileOrBlob.size,
        ivBase64,
      };
      if (cleanDuration !== undefined) meta.durationSec = cleanDuration;
      return meta;
    } catch (err) {
      const info = extractExactError(err);
      throw new VaultServiceError(info.code || 'indexeddb/media-failed', info.message);
    }
  }

  // Mode 3: BYOK Custom Cloud Storage (Cloudinary / Supabase / Custom URL)
  if (settings.mode === 'byok') {
    const { storagePath, remoteUrl } = await uploadCiphertextToByok(
      settings,
      attId,
      encryptedBytes
    );
    // Keep encrypted local mirror in IndexedDB for fast offline decryption
    await saveToIndexedDb().catch(() => {});
    const meta: DiaryAttachmentMeta = {
      id: attId,
      kind,
      storagePath,
      storageProvider: 'byok',
      remoteUrl,
      mimeType: cleanMime,
      fileName: cleanFileName,
      sizeBytes: fileOrBlob.size,
      ivBase64,
    };
    if (cleanDuration !== undefined) meta.durationSec = cleanDuration;
    return meta;
  }

  // Mode 2: Cloud (Firestore text-only) -> store encrypted media safely in local IndexedDB (never inline in Firestore)
  try {
    await saveToIndexedDb();
    const meta: DiaryAttachmentMeta = {
      id: attId,
      kind,
      storagePath: `idb://${attId}`,
      storageProvider: 'indexeddb',
      mimeType: cleanMime,
      fileName: cleanFileName,
      sizeBytes: fileOrBlob.size,
      ivBase64,
    };
    if (cleanDuration !== undefined) meta.durationSec = cleanDuration;
    return meta;
  } catch (err) {
    const info = extractExactError(err);
    throw new VaultServiceError(info.code || 'media/save-failed', info.message);
  }
}

export async function deleteSingleDiaryMediaBlob(uid: string, storagePath: string): Promise<void> {
  if (storagePath.startsWith('idb://')) {
    await idbDeleteEncryptedMedia(storagePath.slice('idb://'.length)).catch(() => {});
    return;
  }
  if (!storagePath.startsWith(`users/${uid}/diary/`)) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch {
    // Ignore if already removed
  }
}

export async function downloadAndDecryptDiaryMedia(
  vaultKey: CryptoKey,
  meta: DiaryAttachmentMeta,
  uid?: string
): Promise<Blob> {
  try {
    // 1. Local IndexedDB encrypted blob (also acts as fast cache for BYOK uploads)
    const idbKey = meta.storagePath.startsWith('idb://')
      ? meta.storagePath.slice('idb://'.length)
      : meta.id;

    if (meta.storageProvider === 'indexeddb' || meta.storagePath.startsWith('idb://')) {
      const localRecord = await idbGetEncryptedMedia(idbKey);
      if (!localRecord) {
        throw new VaultServiceError(
          'indexeddb/not-found',
          'Encrypted media file was stored locally on another browser/device and is not present in this browser.'
        );
      }
      const bytes = base64ToUint8Array(localRecord.ciphertextBase64);
      return await decryptBinaryMedia(
        vaultKey,
        meta.ivBase64 || localRecord.ivBase64,
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
        meta.mimeType || localRecord.mimeType
      );
    }

    // 2. BYOK Custom Cloud Storage (try local cache first, then fetch encrypted ciphertext from remoteUrl)
    if (meta.storageProvider === 'byok' || meta.remoteUrl) {
      const cachedLocal = await idbGetEncryptedMedia(idbKey).catch(() => null);
      if (cachedLocal) {
        const bytes = base64ToUint8Array(cachedLocal.ciphertextBase64);
        return await decryptBinaryMedia(
          vaultKey,
          meta.ivBase64 || cachedLocal.ivBase64,
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
          meta.mimeType || cachedLocal.mimeType
        );
      }
      if (!meta.remoteUrl) {
        throw new VaultServiceError('byok/missing-url', 'Missing remote URL for encrypted BYOK media.');
      }
      const headers: Record<string, string> = {};
      if (uid && meta.storagePath.startsWith('byok://supabase/')) {
        const settings = getDiaryStorageSettings(uid);
        if (settings.supabaseAnonKey.trim()) {
          headers.apikey = settings.supabaseAnonKey.trim();
          headers.Authorization = `Bearer ${settings.supabaseAnonKey.trim()}`;
        }
      } else if (uid && meta.storagePath.startsWith('byok://custom/')) {
        const settings = getDiaryStorageSettings(uid);
        if (settings.customAuthHeader.trim()) {
          headers.Authorization = settings.customAuthHeader.trim();
        }
      }
      const resp = await fetch(meta.remoteUrl, { headers });
      if (!resp.ok) {
        throw new VaultServiceError(
          `byok/fetch-${resp.status}`,
          `Could not download encrypted media from your BYOK storage (HTTP ${resp.status}).`
        );
      }
      const encryptedBuffer = await resp.arrayBuffer();
      return await decryptBinaryMedia(vaultKey, meta.ivBase64, encryptedBuffer, meta.mimeType);
    }

    // 3. Legacy Firebase Storage encrypted blob
    const targetRef = storageRef(storage, meta.storagePath);
    const encryptedBuffer = await getBytes(targetRef);
    return await decryptBinaryMedia(vaultKey, meta.ivBase64, encryptedBuffer, meta.mimeType);
  } catch (err) {
    if (err instanceof VaultServiceError) throw err;
    const info = extractExactError(err);
    throw new VaultServiceError(
      info.code || 'crypto/decrypt-failed',
      `Could not decrypt media (${info.code}): ${info.message}`
    );
  }
}

// --- Permanent Vault Wipe (Deletes Local IndexedDB + Firestore Entries, Blobs & Vault Config) ---

export async function permanentlyWipeEntireDiaryVault(uid: string): Promise<void> {
  // 1. Always wipe local IndexedDB encrypted entries & media
  await idbWipeUserVault(uid).catch(() => {});

  // 2. Wipe Firestore entries, Firebase Storage blobs, and vault config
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

    await Promise.allSettled(
      allStoragePaths.map((p) => deleteObject(storageRef(storage, p)))
    );

    const refs = snap.docs.map((d) => d.ref);
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }

    await deleteDoc(doc(db, 'users', uid, 'diaryVault', 'config'));
    vaultConfigCache.set(uid, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, entriesPath);
  }
}

export { uploadBytes };
