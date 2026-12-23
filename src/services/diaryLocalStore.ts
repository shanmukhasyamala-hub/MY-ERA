import type { DiaryAttachmentKind, DiaryStorageSettings } from '../types';

const IDB_NAME = 'my_era_secret_diary_vault_v1';
const IDB_VERSION = 1;
const STORE_ENTRIES = 'encrypted_entries';
const STORE_MEDIA = 'encrypted_media';

export interface LocalEncryptedDiaryEntryRecord {
  id: string;
  uid: string;
  version: 1;
  iv: string;
  ciphertext: string;
  storagePaths: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface LocalEncryptedDiaryMediaRecord {
  id: string;
  uid: string;
  ivBase64: string;
  ciphertextBase64: string;
  mimeType: string;
  kind: DiaryAttachmentKind;
  fileName: string;
  sizeBytes: number;
  durationSec?: number;
  createdAtMs: number;
}

export const DEFAULT_DIARY_STORAGE_SETTINGS: DiaryStorageSettings = {
  mode: 'indexeddb',
  byokProvider: 'cloudinary',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  supabaseUrl: '',
  supabaseBucket: 'diary-vault',
  supabaseAnonKey: '',
  customUploadUrl: '',
  customAuthHeader: '',
  customUploadPreset: '',
};

function storageSettingsKey(uid: string): string {
  return `my_era_diary_storage_settings_v1_${uid}`;
}

export function getDiaryStorageSettings(uid: string): DiaryStorageSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_DIARY_STORAGE_SETTINGS };
  try {
    const raw = window.localStorage.getItem(storageSettingsKey(uid));
    if (!raw) return { ...DEFAULT_DIARY_STORAGE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<DiaryStorageSettings>;
    return {
      ...DEFAULT_DIARY_STORAGE_SETTINGS,
      ...parsed,
      mode:
        parsed.mode === 'indexeddb' || parsed.mode === 'firestore' || parsed.mode === 'byok'
          ? parsed.mode
          : 'indexeddb',
      byokProvider:
        parsed.byokProvider === 'cloudinary' ||
        parsed.byokProvider === 'supabase' ||
        parsed.byokProvider === 'custom'
          ? parsed.byokProvider
          : 'cloudinary',
    };
  } catch {
    return { ...DEFAULT_DIARY_STORAGE_SETTINGS };
  }
}

export function saveDiaryStorageSettings(uid: string, settings: DiaryStorageSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageSettingsKey(uid), JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not persist diary storage settings:', err);
  }
}

export function extractExactError(err: unknown): {
  code: string;
  message: string;
  formatted: string;
} {
  if (err && typeof err === 'object') {
    const rec = err as { code?: unknown; message?: unknown; name?: unknown };
    const rawCode = typeof rec.code === 'string' && rec.code.trim() ? rec.code.trim() : '';
    const rawMsg =
      typeof rec.message === 'string' && rec.message.trim()
        ? rec.message.trim()
        : String(err);

    // Handle JSON-wrapped Firestore error messages cleanly
    if (rawMsg.startsWith('{') && rawMsg.includes('"error"')) {
      try {
        const parsed = JSON.parse(rawMsg) as { error?: string; operationType?: string; path?: string };
        const inner = parsed.error || rawMsg;
        const code = rawCode || (parsed.operationType ? `firestore/${parsed.operationType}` : 'firestore/error');
        return {
          code,
          message: inner,
          formatted: `[${code}] ${inner}`,
        };
      } catch {
        // fall through
      }
    }

    const code = rawCode || (typeof rec.name === 'string' && rec.name !== 'Error' ? rec.name : 'vault/error');
    return {
      code,
      message: rawMsg,
      formatted: rawCode ? `[${rawCode}] ${rawMsg}` : rawMsg,
    };
  }

  const msg = typeof err === 'string' ? err : 'Unexpected vault error.';
  return { code: 'vault/error', message: msg, formatted: msg };
}

export function bytesToBase64Chunked(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('by_uid', 'uid', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        const mediaStore = db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
        mediaStore.createIndex('by_uid', 'uid', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local encrypted vault DB.'));
  });
}

export async function idbPutEncryptedEntry(record: LocalEncryptedDiaryEntryRecord): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Failed to write encrypted entry to IndexedDB.'));
    };
  });
}

export async function idbListEncryptedEntries(uid: string): Promise<LocalEncryptedDiaryEntryRecord[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const idx = tx.objectStore(STORE_ENTRIES).index('by_uid');
    const req = idx.getAll(uid);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as LocalEncryptedDiaryEntryRecord[]) || []);
    };
    req.onerror = () => {
      const err = req.error;
      db.close();
      reject(err || new Error('Failed to list encrypted entries from IndexedDB.'));
    };
  });
}

export async function idbDeleteEncryptedEntry(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Failed to delete encrypted entry from IndexedDB.'));
    };
  });
}

export async function idbPutEncryptedMedia(record: LocalEncryptedDiaryMediaRecord): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Failed to save encrypted media blob to IndexedDB.'));
    };
  });
}

export async function idbGetEncryptedMedia(
  id: string
): Promise<LocalEncryptedDiaryMediaRecord | null> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const req = tx.objectStore(STORE_MEDIA).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as LocalEncryptedDiaryMediaRecord | undefined) ?? null);
    };
    req.onerror = () => {
      const err = req.error;
      db.close();
      reject(err || new Error('Failed to read encrypted media blob from IndexedDB.'));
    };
  });
}

export async function idbDeleteEncryptedMedia(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Failed to remove encrypted media blob from IndexedDB.'));
    };
  });
}

export async function idbWipeUserVault(uid: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_MEDIA], 'readwrite');
    const eStore = tx.objectStore(STORE_ENTRIES);
    const mStore = tx.objectStore(STORE_MEDIA);

    const eReq = eStore.index('by_uid').getAllKeys(uid);
    eReq.onsuccess = () => {
      (eReq.result || []).forEach((key) => eStore.delete(key));
    };

    const mReq = mStore.index('by_uid').getAllKeys(uid);
    mReq.onsuccess = () => {
      (mReq.result || []).forEach((key) => mStore.delete(key));
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Failed to wipe local encrypted vault.'));
    };
  });
}
