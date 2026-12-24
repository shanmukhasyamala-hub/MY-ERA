import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { isFirebaseConfigured, storage } from './firebase';

export type BoardVideoSourceType = 'upload' | 'direct' | 'youtube';

export interface ProcessedBoardVideo {
  src: string;
  videoSourceType: BoardVideoSourceType;
  posterUrl?: string;
  youtubeId?: string;
  title: string;
  storageMode: 'firebase-storage' | 'indexeddb' | 'external-url';
}

export const MAX_BOARD_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB local/cloud guard

// ============================================================================
// INDEXEDDB FALLBACK FOR UPLOADED SHORT VIDEOS (NO 5MB LOCALSTORAGE LIMIT)
// ============================================================================

const IDB_NAME = 'my_era_board_videos_v1';
const IDB_STORE = 'videos';
const IDB_PREFIX = 'idb://board-video/';

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local video store.'));
  });
}

async function saveVideoBlobToIdb(key: string, blob: Blob): Promise<void> {
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save video locally.'));
  });
  db.close();
}

async function getVideoBlobFromIdb(key: string): Promise<Blob | null> {
  try {
    const db = await openVideoDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteLocalBoardVideoIfIdb(src?: string): Promise<void> {
  if (!src || !src.startsWith(IDB_PREFIX)) return;
  const key = src.slice(IDB_PREFIX.length);
  try {
    const db = await openVideoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore cleanup error
  }
}

const resolvedObjectUrlCache = new Map<string, string>();

export async function resolveBoardVideoSrc(src?: string): Promise<string | null> {
  if (!src) return null;
  if (!src.startsWith(IDB_PREFIX)) return src;
  const cached = resolvedObjectUrlCache.get(src);
  if (cached) return cached;
  const key = src.slice(IDB_PREFIX.length);
  const blob = await getVideoBlobFromIdb(key);
  if (!blob) return null;
  const objUrl = URL.createObjectURL(blob);
  resolvedObjectUrlCache.set(src, objUrl);
  return objUrl;
}

// ============================================================================
// VIDEO POSTER FRAME CAPTURE (CRISP THUMBNAIL FOR LIVE CARD + PNG/PDF EXPORT)
// ============================================================================

export function captureVideoPosterDataUrl(fileOrUrl: File | string): Promise<string | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val?: string) => {
      if (settled) return;
      settled = true;
      if (tempObjectUrl) {
        try {
          URL.revokeObjectURL(tempObjectUrl);
        } catch {
          // ignore
        }
      }
      resolve(val);
    };

    const tempObjectUrl = typeof fileOrUrl === 'string' ? null : URL.createObjectURL(fileOrUrl);
    const srcUrl = tempObjectUrl || (typeof fileOrUrl === 'string' ? fileOrUrl : '');
    if (!srcUrl) {
      finish(undefined);
      return;
    }

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (typeof fileOrUrl === 'string' && !srcUrl.startsWith('blob:') && !srcUrl.startsWith('data:')) {
      video.crossOrigin = 'anonymous';
    }

    const timeout = window.setTimeout(() => finish(undefined), 5500);

    const drawCurrentFrame = () => {
      window.clearTimeout(timeout);
      try {
        const vw = video.videoWidth || 480;
        const vh = video.videoHeight || 270;
        const maxW = 480;
        const ratio = Math.min(1, maxW / vw);
        const cw = Math.max(160, Math.round(vw * ratio));
        const ch = Math.max(90, Math.round(vh * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(undefined);
          return;
        }
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(video, 0, 0, cw, ch);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        finish(dataUrl);
      } catch {
        finish(undefined);
      }
    };

    video.onloadeddata = () => {
      try {
        if (video.duration && Number.isFinite(video.duration) && video.duration > 0.4) {
          video.currentTime = Math.min(0.5, video.duration * 0.15);
        } else {
          drawCurrentFrame();
        }
      } catch {
        drawCurrentFrame();
      }
    };

    video.onseeked = () => drawCurrentFrame();
    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(undefined);
    };

    video.src = srcUrl;
    video.load();
  });
}

// ============================================================================
// UPLOAD VIDEO (FIREBASE STORAGE WITH INDEXEDDB FALLBACK)
// ============================================================================

export async function uploadBoardVideoFile(
  uid: string | undefined,
  folder: 'memories' | 'vision',
  file: File,
  customTitle?: string
): Promise<ProcessedBoardVideo> {
  const validExt = /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name);
  const validMime = file.type.startsWith('video/');
  if (!validExt && !validMime) {
    throw new Error('Please choose a valid video file (.mp4, .webm, or .mov).');
  }
  if (file.size > MAX_BOARD_VIDEO_BYTES) {
    throw new Error('Video exceeds 50 MB. Please choose a shorter clip or paste a video link.');
  }

  const cleanTitle =
    (customTitle || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')).trim().slice(0, 80) ||
    'Video Clip';
  const posterUrl = await captureVideoPosterDataUrl(file);
  const id = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  // 1. Try Firebase Storage first if configured & authenticated
  if (uid && isFirebaseConfigured) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
      const storageRef = ref(storage, `users/${uid}/board-videos/${folder}/${id}_${safeName}`);
      const uploadPromise = uploadBytes(storageRef, file, {
        contentType: file.type || 'video/mp4',
      }).then((snap) => getDownloadURL(snap.ref));

      const timeoutPromise = new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('Storage upload timed out')), 12000)
      );

      const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
      return {
        src: downloadUrl,
        videoSourceType: 'upload',
        posterUrl,
        title: cleanTitle,
        storageMode: 'firebase-storage',
      };
    } catch {
      // Gracefully fall back to browser IndexedDB if Storage rules or quota are unavailable
    }
  }

  // 2. Local IndexedDB persistence fallback (fast, supports large clips without breaking Firestore/localStorage)
  const idbKey = `${uid || 'guest'}_${folder}_${id}`;
  await saveVideoBlobToIdb(idbKey, file);
  const src = `${IDB_PREFIX}${idbKey}`;
  const objUrl = URL.createObjectURL(file);
  resolvedObjectUrlCache.set(src, objUrl);

  return {
    src,
    videoSourceType: 'upload',
    posterUrl,
    title: cleanTitle,
    storageMode: 'indexeddb',
  };
}

// ============================================================================
// VIDEO LINK PARSER (YOUTUBE + DIRECT MP4/WEBM/MOV LINKS)
// ============================================================================

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{6,16}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{6,16}$/.test(id) ? id : null;
      }
      const match = u.pathname.match(/^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{6,16})/);
      if (match) return match[2];
    }
    return null;
  } catch {
    return null;
  }
}

export async function processVideoLinkUrl(
  rawUrl: string,
  customTitle?: string
): Promise<ProcessedBoardVideo> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please paste a YouTube link or direct MP4/WebM video URL.');
  }

  const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    throw new Error('That does not look like a valid URL. Paste a YouTube or MP4/WebM link.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// video links are supported.');
  }

  const ytId = extractYouTubeVideoId(normalizedUrl);
  if (ytId) {
    return {
      src: normalizedUrl,
      videoSourceType: 'youtube',
      youtubeId: ytId,
      posterUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      title: (customTitle || 'YouTube Video').trim().slice(0, 80),
      storageMode: 'external-url',
    };
  }

  // Direct MP4 / WebM / MOV URL
  const posterUrl = await captureVideoPosterDataUrl(normalizedUrl);
  const urlBase = parsed.pathname.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Video Clip';
  return {
    src: normalizedUrl,
    videoSourceType: 'direct',
    posterUrl,
    title: (customTitle || decodeURIComponent(urlBase).replace(/[_-]+/g, ' ')).trim().slice(0, 80),
    storageMode: 'external-url',
  };
}
