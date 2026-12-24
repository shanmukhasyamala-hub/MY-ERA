export interface CustomFocusTrackMeta {
  id: string;
  title: string;
  mimeType: string;
  size: number;
  createdAt: number;
}

interface StoredCustomFocusTrack extends CustomFocusTrackMeta {
  blob: Blob;
}

const DB_NAME = 'my_era_focus_tracks_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

const ACTIVE_TRACK_KEY = 'my_era_active_focus_track_v1';
const LOOP_PREF_KEY = 'my_era_focus_track_loop_v1';

const ALLOWED_EXT_RE = /\.(mp3|wav|m4a|ogg|webm)$/i;

function openFocusTracksDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open focus tracks DB'));
  });
}

export function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return ALLOWED_EXT_RE.test(file.name);
}

export async function listCustomFocusTracks(): Promise<CustomFocusTrackMeta[]> {
  try {
    const db = await openFocusTracksDb();
    return await new Promise<CustomFocusTrackMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as StoredCustomFocusTrack[];
        const metas: CustomFocusTrackMeta[] = rows
          .map(({ id, title, mimeType, size, createdAt }) => ({
            id,
            title,
            mimeType,
            size,
            createdAt,
          }))
          .sort((a, b) => b.createdAt - a.createdAt);
        resolve(metas);
      };
      req.onerror = () => reject(req.error || new Error('Failed to list custom tracks'));
    });
  } catch {
    return [];
  }
}

export async function saveCustomFocusTrack(
  file: File,
  customTitle?: string
): Promise<CustomFocusTrackMeta> {
  if (!isSupportedAudioFile(file)) {
    throw new Error('Please upload an .mp3, .wav, .m4a, .ogg, or .webm audio file.');
  }

  const fallbackName = file.name.replace(/\.[^.]+$/, '').trim() || 'My Focus Track';
  const title = (customTitle || '').trim().slice(0, 60) || fallbackName.slice(0, 60);

  const record: StoredCustomFocusTrack = {
    id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    createdAt: Date.now(),
    blob: file,
  };

  const db = await openFocusTracksDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save track'));
  });

  return {
    id: record.id,
    title: record.title,
    mimeType: record.mimeType,
    size: record.size,
    createdAt: record.createdAt,
  };
}

export async function getCustomFocusTrackBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openFocusTracksDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const row = req.result as StoredCustomFocusTrack | undefined;
        resolve(row?.blob || null);
      };
      req.onerror = () => reject(req.error || new Error('Failed to read track'));
    });
  } catch {
    return null;
  }
}

export async function deleteCustomFocusTrack(id: string): Promise<void> {
  try {
    const db = await openFocusTracksDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete track'));
    });
  } catch {
    // ignore
  }
}

export function getSavedFocusTrackId(): string {
  try {
    return window.localStorage.getItem(ACTIVE_TRACK_KEY) || 'lofi-rain-keys';
  } catch {
    return 'lofi-rain-keys';
  }
}

export function saveFocusTrackId(trackId: string): void {
  try {
    window.localStorage.setItem(ACTIVE_TRACK_KEY, trackId);
  } catch {
    // ignore
  }
}

export function getSavedFocusLoop(): boolean {
  try {
    const raw = window.localStorage.getItem(LOOP_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveFocusLoop(loop: boolean): void {
  try {
    window.localStorage.setItem(LOOP_PREF_KEY, String(loop));
  } catch {
    // ignore
  }
}
