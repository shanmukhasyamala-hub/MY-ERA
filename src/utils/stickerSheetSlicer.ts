import type { UniverseId } from '../types';
import {
  ALL_SHEET_STICKERS,
  SHEET_STICKERS_BY_UNIVERSE,
  getSheetStickerDef,
  type SheetStickerDef,
  type StickerSheetId,
} from './stickerSheetData';
import {
  ALL_MEMORY_STICKERS,
  MEMORY_STICKERS_BY_UNIVERSE,
  MEMORY_STICKER_SHEETS,
  getMemorySheetStickerDef,
  type MemorySheetBgMode,
  type MemorySheetStickerDef,
  type MemoryStickerCategory,
  type MemoryStickerSheetMeta,
} from './memoryStickerSheetData';
import {
  ALL_EMOTION_STICKERS,
  EMOTION_STICKERS_BY_UNIVERSE,
  EMOTION_STICKER_SHEETS,
  getEmotionSheetStickerDef,
  type EmotionSheetBgMode,
  type EmotionSheetStickerDef,
  type EmotionStickerCategory,
  type EmotionStickerSheetMeta,
} from './emotionStickerSheetData';

export {
  ALL_SHEET_STICKERS,
  SHEET_STICKERS_BY_UNIVERSE,
  getSheetStickerDef,
  type SheetStickerDef,
  type StickerSheetId,
  ALL_MEMORY_STICKERS,
  MEMORY_STICKERS_BY_UNIVERSE,
  MEMORY_STICKER_SHEETS,
  getMemorySheetStickerDef,
  type MemorySheetBgMode,
  type MemorySheetStickerDef,
  type MemoryStickerCategory,
  type MemoryStickerSheetMeta,
  ALL_EMOTION_STICKERS,
  EMOTION_STICKERS_BY_UNIVERSE,
  EMOTION_STICKER_SHEETS,
  getEmotionSheetStickerDef,
  type EmotionSheetBgMode,
  type EmotionSheetStickerDef,
  type EmotionStickerCategory,
  type EmotionStickerSheetMeta,
};

const SHEET_META: Record<
  StickerSheetId,
  { src: string; bg: [number, number, number]; tol: number; rbMin: number }
> = {
  'sheet-1': {
    src: '/stickers/sheet-1.png',
    bg: [251, 245, 233],
    tol: 26,
    rbMin: 4,
  },
  'sheet-2': {
    src: '/stickers/sheet-2.png',
    bg: [253, 248, 242],
    tol: 21,
    rbMin: 3,
  },
};

const sheetImagePromiseCache = new Map<StickerSheetId, Promise<HTMLImageElement>>();
const stickerDataUrlCache = new Map<string, string>();
const stickerInFlightCache = new Map<string, Promise<string>>();

function loadSheetImage(sheetId: StickerSheetId): Promise<HTMLImageElement> {
  const existing = sheetImagePromiseCache.get(sheetId);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      sheetImagePromiseCache.delete(sheetId);
      reject(new Error(`Failed to load sticker sheet ${sheetId}`));
    };
    img.src = SHEET_META[sheetId].src;
  });

  sheetImagePromiseCache.set(sheetId, promise);
  return promise;
}

/**
 * Crops a single sticker from the official sticker sheet onto an offscreen canvas,
 * removes ONLY the outer warm cream sheet background via perimeter-seeded flood-fill
 * (preserving the thick white die-cut ring and all light interior artwork),
 * cleans any neighbor edge speck in the padding margin, and returns a transparent PNG data URL.
 */
function sliceStickerFromImage(
  img: HTMLImageElement,
  def: SheetStickerDef
): string {
  const meta = SHEET_META[def.sheetId];
  const pad = 4;
  const sx = Math.max(0, def.x - pad);
  const sy = Math.max(0, def.y - pad);
  const sw = Math.min(img.naturalWidth - sx, def.w + pad * 2);
  const sh = Math.min(img.naturalHeight - sy, def.h + pad * 2);

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  const [bgR, bgG, bgB] = meta.bg;
  const tol = meta.tol;
  const rbMin = meta.rbMin;

  const isCreamBg = (idx: number): boolean => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    return dist <= tol && r - b >= rbMin;
  };

  const total = sw * sh;
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const idx = y * sw + x;
    if (!bgMask[idx] && isCreamBg(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < sw; x++) {
    trySeed(x, 0);
    trySeed(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    trySeed(0, y);
    trySeed(sw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const cx = idx % sw;
    const cy = (idx - cx) / sw;

    if (cx > 0) {
      const n = idx - 1;
      if (!bgMask[n] && isCreamBg(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx < sw - 1) {
      const n = idx + 1;
      if (!bgMask[n] && isCreamBg(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = idx - sw;
      if (!bgMask[n] && isCreamBg(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy < sh - 1) {
      const n = idx + sw;
      if (!bgMask[n] && isCreamBg(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Remove stray neighbor-sticker edge fragments that ONLY exist in the outer 3px padding
  const vis = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  const coreX0 = Math.min(3, Math.floor(sw / 4));
  const coreY0 = Math.min(3, Math.floor(sh / 4));
  const coreX1 = Math.max(coreX0 + 1, sw - 4);
  const coreY1 = Math.max(coreY0 + 1, sh - 4);

  for (let i = 0; i < total; i++) {
    if (bgMask[i] || vis[i]) continue;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = i;
    vis[i] = 1;
    let touchesCore = false;

    while (ch < ct) {
      const cur = compQueue[ch++];
      const cx = cur % sw;
      const cy = (cur - cx) / sw;
      if (cx >= coreX0 && cx <= coreX1 && cy >= coreY0 && cy <= coreY1) {
        touchesCore = true;
      }
      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < sw - 1 ? cur + 1 : -1,
        cy > 0 ? cur - sw : -1,
        cy < sh - 1 ? cur + sw : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !bgMask[n] && !vis[n]) {
          vis[n] = 1;
          compQueue[ct++] = n;
        }
      }
    }

    if (!touchesCore && ct < 180) {
      for (let k = 0; k < ct; k++) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  // Apply clean alpha + 1px anti-aliased edge feathering along cream transitions
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (bgMask[i]) {
      data[o + 3] = 0;
      continue;
    }
    const cx = i % sw;
    const cy = (i - cx) / sw;
    const touchesBg =
      (cx > 0 && bgMask[i - 1]) ||
      (cx < sw - 1 && bgMask[i + 1]) ||
      (cy > 0 && bgMask[i - sw]) ||
      (cy < sh - 1 && bgMask[i + sw]);

    if (touchesBg) {
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      // Only softly feather warm-cream fringe pixels; keep pure white die-cut edges crisp!
      if (r - b >= rbMin && dist < tol + 18) {
        const t = Math.max(0, Math.min(1, (dist - tol + 4) / 22));
        data[o + 3] = Math.round(t * 255);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim excess transparent padding while preserving 2px breathing margin
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return canvas.toDataURL('image/png');
  }

  const trimPad = 2;
  const tx = Math.max(0, minX - trimPad);
  const ty = Math.max(0, minY - trimPad);
  const tw = Math.min(sw - tx, maxX - minX + 1 + trimPad * 2);
  const th = Math.min(sh - ty, maxY - minY + 1 + trimPad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = tw;
  outCanvas.height = th;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return canvas.toDataURL('image/png');
  outCtx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
  return outCanvas.toDataURL('image/png');
}

export function getCachedSheetStickerUrl(stickerId: string): string | undefined {
  return stickerDataUrlCache.get(stickerId);
}

export async function extractSheetStickerUrl(stickerId: string): Promise<string> {
  const cached = stickerDataUrlCache.get(stickerId);
  if (cached) return cached;

  const inflight = stickerInFlightCache.get(stickerId);
  if (inflight) return inflight;

  const def = getSheetStickerDef(stickerId);
  if (!def) return '';

  const promise = loadSheetImage(def.sheetId)
    .then((img) => {
      const url = sliceStickerFromImage(img, def);
      if (url) stickerDataUrlCache.set(stickerId, url);
      stickerInFlightCache.delete(stickerId);
      return url;
    })
    .catch(() => {
      stickerInFlightCache.delete(stickerId);
      return '';
    });

  stickerInFlightCache.set(stickerId, promise);
  return promise;
}

/**
 * Pre-warms a batch of sticker IDs in small idle chunks so the drawer feels instantaneous.
 */
export function prewarmSheetStickers(stickerIds: string[]): void {
  stickerIds.forEach((id) => {
    if (!stickerDataUrlCache.has(id)) {
      void extractSheetStickerUrl(id);
    }
  });
}

// ============================================================================
// MEMORY SCRAPBOOK STICKER SHEETS (10 THEME-SPECIFIC SHEETS, 665+ EXACT STICKERS)
// ============================================================================

const memorySheetImagePromiseCache = new Map<UniverseId, Promise<HTMLImageElement>>();
const memoryStickerUrlCache = new Map<string, string>();
const memoryStickerInFlightCache = new Map<string, Promise<string>>();

function loadMemorySheetImage(universeId: UniverseId): Promise<HTMLImageElement> {
  const existing = memorySheetImagePromiseCache.get(universeId);
  if (existing) return existing;

  const meta = MEMORY_STICKER_SHEETS[universeId];
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      memorySheetImagePromiseCache.delete(universeId);
      reject(new Error(`Failed to load memory sticker sheet for ${universeId}`));
    };
    img.src = meta.src;
  });

  memorySheetImagePromiseCache.set(universeId, promise);
  return promise;
}

function isMemorySheetBackgroundPixel(
  r: number,
  g: number,
  b: number,
  mode: MemorySheetBgMode
): boolean {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx - mn;

  // Preserve the crisp white die-cut outline around every sticker
  if (r >= 242 && g >= 241 && b >= 238 && r - b <= 8) return false;

  if (mode === 'dark') {
    return mx < 108 && b >= r - 12;
  }
  if (mode === 'dark-space') {
    return b < 142 && r < 102 && g < 118 && b >= r - 8;
  }
  if (mode === 'wood-dark') {
    return r < 164 && g < 126 && b < 100 && r >= g - 6 && g >= b - 12;
  }
  if (mode === 'cork') {
    return (
      r >= 134 &&
      r <= 236 &&
      g >= 90 &&
      g <= 202 &&
      b >= 52 &&
      b <= 160 &&
      r - b >= 38 &&
      r - g >= 14 &&
      g - b >= 14
    );
  }
  if (mode === 'wood-light') {
    return (
      r >= 168 &&
      r <= 244 &&
      g >= 134 &&
      g <= 220 &&
      b >= 94 &&
      b <= 188 &&
      r - b >= 34 &&
      r - g >= 8 &&
      g - b >= 14
    );
  }
  if (mode === 'cream-mint') {
    if (r >= 186 && g >= 196 && b >= 178 && sat <= 38) return true;
  }
  // Cream paper, grid lines, and subtle comic halftone dots
  return r >= 210 && g >= 200 && b >= 174 && r - b >= 6 && sat <= 46;
}

function sliceMemoryStickerFromImage(
  img: HTMLImageElement,
  def: MemorySheetStickerDef,
  bgMode: MemorySheetBgMode
): string {
  const pad = 4;
  const sx = Math.max(0, def.x - pad);
  const sy = Math.max(0, def.y - pad);
  const sw = Math.min(img.naturalWidth - sx, def.w + pad * 2);
  const sh = Math.min(img.naturalHeight - sy, def.h + pad * 2);

  if (sw <= 2 || sh <= 2) return '';

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;
  const total = sw * sh;
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgIdx = (idx: number): boolean => {
    const o = idx * 4;
    return isMemorySheetBackgroundPixel(data[o], data[o + 1], data[o + 2], bgMode);
  };

  const trySeed = (x: number, y: number) => {
    const idx = y * sw + x;
    if (!bgMask[idx] && isBgIdx(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < sw; x++) {
    trySeed(x, 0);
    trySeed(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    trySeed(0, y);
    trySeed(sw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const cx = idx % sw;
    const cy = (idx - cx) / sw;

    if (cx > 0) {
      const n = idx - 1;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx < sw - 1) {
      const n = idx + 1;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = idx - sw;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy < sh - 1) {
      const n = idx + sw;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Drop tiny disconnected neighbor fragments touching only the outer padding margin
  const vis = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  const coreX0 = Math.min(5, Math.floor(sw / 4));
  const coreY0 = Math.min(5, Math.floor(sh / 4));
  const coreX1 = Math.max(coreX0 + 1, sw - 6);
  const coreY1 = Math.max(coreY0 + 1, sh - 6);

  for (let i = 0; i < total; i++) {
    if (bgMask[i] || vis[i]) continue;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = i;
    vis[i] = 1;
    let touchesCore = false;

    while (ch < ct) {
      const cur = compQueue[ch++];
      const cx = cur % sw;
      const cy = (cur - cx) / sw;
      if (cx >= coreX0 && cx <= coreX1 && cy >= coreY0 && cy <= coreY1) {
        touchesCore = true;
      }
      if (cx > 0 && !bgMask[cur - 1] && !vis[cur - 1]) {
        vis[cur - 1] = 1;
        compQueue[ct++] = cur - 1;
      }
      if (cx < sw - 1 && !bgMask[cur + 1] && !vis[cur + 1]) {
        vis[cur + 1] = 1;
        compQueue[ct++] = cur + 1;
      }
      if (cy > 0 && !bgMask[cur - sw] && !vis[cur - sw]) {
        vis[cur - sw] = 1;
        compQueue[ct++] = cur - sw;
      }
      if (cy < sh - 1 && !bgMask[cur + sw] && !vis[cur + sw]) {
        vis[cur + sw] = 1;
        compQueue[ct++] = cur + sw;
      }
    }

    if (!touchesCore && ct < 260) {
      for (let k = 0; k < ct; k++) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  // Apply transparent alpha + clean 1px edge anti-aliasing on background transitions
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (bgMask[i]) {
      data[o + 3] = 0;
      continue;
    }
    const cx = i % sw;
    const cy = (i - cx) / sw;
    const touchesBg =
      (cx > 0 && bgMask[i - 1]) ||
      (cx < sw - 1 && bgMask[i + 1]) ||
      (cy > 0 && bgMask[i - sw]) ||
      (cy < sh - 1 && bgMask[i + sw]);
    if (touchesBg) {
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      // Keep crisp white die-cut border fully opaque; gently soften dark/colored fringe
      const isWhiteOutline = r >= 232 && g >= 230 && b >= 225 && Math.abs(r - b) <= 14;
      if (!isWhiteOutline) {
        data[o + 3] = 190;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim excess transparent border keeping a neat 2px margin
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return canvas.toDataURL('image/png');
  }

  const trimPad = 2;
  const tx = Math.max(0, minX - trimPad);
  const ty = Math.max(0, minY - trimPad);
  const tw = Math.min(sw - tx, maxX - minX + 1 + trimPad * 2);
  const th = Math.min(sh - ty, maxY - minY + 1 + trimPad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = tw;
  outCanvas.height = th;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return canvas.toDataURL('image/png');
  outCtx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
  return outCanvas.toDataURL('image/png');
}

export function getCachedMemoryStickerUrl(stickerId: string): string | undefined {
  return memoryStickerUrlCache.get(stickerId);
}

export async function extractMemoryStickerUrl(stickerId: string): Promise<string> {
  const cached = memoryStickerUrlCache.get(stickerId);
  if (cached) return cached;

  const inflight = memoryStickerInFlightCache.get(stickerId);
  if (inflight) return inflight;

  const def = getMemorySheetStickerDef(stickerId);
  if (!def) return '';

  const meta = MEMORY_STICKER_SHEETS[def.universeId];
  const promise = loadMemorySheetImage(def.universeId)
    .then((img) => {
      const url = sliceMemoryStickerFromImage(img, def, meta.bgMode);
      if (url) memoryStickerUrlCache.set(stickerId, url);
      memoryStickerInFlightCache.delete(stickerId);
      return url;
    })
    .catch(() => {
      memoryStickerInFlightCache.delete(stickerId);
      return '';
    });

  memoryStickerInFlightCache.set(stickerId, promise);
  return promise;
}

export function prewarmMemoryStickers(universeId: UniverseId, limit = 32): void {
  const list = MEMORY_STICKERS_BY_UNIVERSE[universeId] || [];
  list.slice(0, limit).forEach((s) => {
    if (!memoryStickerUrlCache.has(s.id)) {
      void extractMemoryStickerUrl(s.id);
    }
  });
}

// ============================================================================
// ULTIMATE EMOTION & LIFE MEMORY STICKER SHEETS (EXACT PIXEL-PERFECT ARTWORK)
// ============================================================================

const emotionSheetImageCache: Partial<Record<UniverseId, Promise<HTMLImageElement>>> = {};
const emotionStickerUrlCache = new Map<string, string>();
const emotionStickerInFlightCache = new Map<string, Promise<string>>();

function loadEmotionSheetImage(universeId: UniverseId): Promise<HTMLImageElement> {
  const existing = emotionSheetImageCache[universeId];
  if (existing) return existing;

  const meta = EMOTION_STICKER_SHEETS[universeId];
  if (!meta) return Promise.reject(new Error(`No emotion sticker sheet for ${universeId}`));

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = meta.src;
  });

  emotionSheetImageCache[universeId] = promise;
  return promise;
}

function isEmotionSheetBackground(
  r: number,
  g: number,
  b: number,
  mode: EmotionSheetBgMode
): boolean {
  switch (mode) {
    case 'dark-space': {
      // Deep space navy + faint coordinate grid + tiny star dust; preserve crisp white die-cut outlines
      if (r >= 220 && g >= 220 && b >= 220) return false;
      return r < 72 && g < 84 && b < 118;
    }
    case 'wood-dark': {
      // Dark walnut wood planks; preserve crisp white/cream die-cut borders
      if (r >= 210 && g >= 204 && b >= 192) return false;
      if (r < 42 && g < 32 && b < 26) return false;
      return r >= g - 6 && g >= b - 6 && r - b >= 14 && r < 185 && g < 142 && b < 102;
    }
    case 'cork': {
      // Warm kraft cardboard background; preserve crisp white die-cut borders
      if (r >= 234 && g >= 228 && b >= 214) return false;
      const dist = Math.abs(r - 210) + Math.abs(g - 166) + Math.abs(b - 118);
      return dist <= 56 && r >= g && g >= b;
    }
    case 'parchment': {
      // Warm parchment sheet (Enchanted Studio); preserve pure white die-cut edge (r>248,g>245,b>236)
      if (r >= 249 && g >= 246 && b >= 238) return false;
      return (
        r >= 218 &&
        g >= 204 &&
        b >= 175 &&
        r - b <= 48 &&
        Math.abs(r - g) <= 22 &&
        r >= g - 4
      );
    }
    case 'light-blue': {
      // Retro Arcade pale blue-grey grid; preserve pure white die-cut outline (r>248,g>248,b>248)
      if (r >= 249 && g >= 249 && b >= 249) return false;
      const dist = Math.abs(r - 234) + Math.abs(g - 240) + Math.abs(b - 244);
      return dist <= 34;
    }
    case 'cream':
    default: {
      // Warm cream paper & soft scrapbook grid; preserve crisp pure-white die-cut border
      if (r >= 252 && g >= 251 && b >= 247) return false;
      const dist = Math.abs(r - 246) + Math.abs(g - 241) + Math.abs(b - 228);
      return dist <= 42 && r >= b - 2;
    }
  }
}

function sliceEmotionStickerFromImage(
  img: HTMLImageElement,
  def: EmotionSheetStickerDef,
  bgMode: EmotionSheetBgMode
): string {
  const pad = 4;
  const sx = Math.max(0, def.x - pad);
  const sy = Math.max(0, def.y - pad);
  const sw = Math.min(img.naturalWidth - sx, def.w + pad * 2);
  const sh = Math.min(img.naturalHeight - sy, def.h + pad * 2);
  if (sw <= 2 || sh <= 2) return '';

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  const total = sw * sh;
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgIdx = (idx: number) => {
    const o = idx * 4;
    return isEmotionSheetBackground(data[o], data[o + 1], data[o + 2], bgMode);
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * sw + x;
    if (!bgMask[idx] && isBgIdx(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < sw; x++) {
    enqueue(x, 0);
    enqueue(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    enqueue(0, y);
    enqueue(sw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const cx = idx % sw;
    const cy = (idx - cx) / sw;

    if (cx > 0) {
      const n = idx - 1;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx < sw - 1) {
      const n = idx + 1;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = idx - sw;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy < sh - 1) {
      const n = idx + sw;
      if (!bgMask[n] && isBgIdx(n)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Drop tiny disconnected neighbor fragments touching only the outer padding margin
  const vis = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  const coreX0 = Math.min(6, Math.floor(sw / 4));
  const coreY0 = Math.min(6, Math.floor(sh / 4));
  const coreX1 = Math.max(coreX0 + 1, sw - 7);
  const coreY1 = Math.max(coreY0 + 1, sh - 7);

  for (let i = 0; i < total; i++) {
    if (bgMask[i] || vis[i]) continue;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = i;
    vis[i] = 1;
    let touchesCore = false;

    while (ch < ct) {
      const cur = compQueue[ch++];
      const cx = cur % sw;
      const cy = (cur - cx) / sw;
      if (cx >= coreX0 && cx <= coreX1 && cy >= coreY0 && cy <= coreY1) {
        touchesCore = true;
      }
      if (cx > 0 && !bgMask[cur - 1] && !vis[cur - 1]) {
        vis[cur - 1] = 1;
        compQueue[ct++] = cur - 1;
      }
      if (cx < sw - 1 && !bgMask[cur + 1] && !vis[cur + 1]) {
        vis[cur + 1] = 1;
        compQueue[ct++] = cur + 1;
      }
      if (cy > 0 && !bgMask[cur - sw] && !vis[cur - sw]) {
        vis[cur - sw] = 1;
        compQueue[ct++] = cur - sw;
      }
      if (cy < sh - 1 && !bgMask[cur + sw] && !vis[cur + sw]) {
        vis[cur + sw] = 1;
        compQueue[ct++] = cur + sw;
      }
    }

    if (!touchesCore && ct < 260) {
      for (let k = 0; k < ct; k++) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  // Apply transparent alpha + crisp edge anti-aliasing
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (bgMask[i]) {
      data[o + 3] = 0;
      continue;
    }
    const cx = i % sw;
    const cy = (i - cx) / sw;
    const touchesBg =
      (cx > 0 && bgMask[i - 1]) ||
      (cx < sw - 1 && bgMask[i + 1]) ||
      (cy > 0 && bgMask[i - sw]) ||
      (cy < sh - 1 && bgMask[i + sw]);
    if (touchesBg) {
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const isWhiteOutline = r >= 232 && g >= 230 && b >= 225 && Math.abs(r - b) <= 14;
      if (!isWhiteOutline) {
        data[o + 3] = 195;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return canvas.toDataURL('image/png');
  }

  const trimPad = 2;
  const tx = Math.max(0, minX - trimPad);
  const ty = Math.max(0, minY - trimPad);
  const tw = Math.min(sw - tx, maxX - minX + 1 + trimPad * 2);
  const th = Math.min(sh - ty, maxY - minY + 1 + trimPad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = tw;
  outCanvas.height = th;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return canvas.toDataURL('image/png');
  outCtx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
  return outCanvas.toDataURL('image/png');
}

export function getCachedEmotionStickerUrl(stickerId: string): string | undefined {
  return emotionStickerUrlCache.get(stickerId);
}

export async function extractEmotionStickerUrl(stickerId: string): Promise<string> {
  const cached = emotionStickerUrlCache.get(stickerId);
  if (cached) return cached;

  const inflight = emotionStickerInFlightCache.get(stickerId);
  if (inflight) return inflight;

  const def = getEmotionSheetStickerDef(stickerId);
  if (!def) return '';

  const meta = EMOTION_STICKER_SHEETS[def.universeId];
  if (!meta) return '';

  const promise = loadEmotionSheetImage(def.universeId)
    .then((img) => {
      const url = sliceEmotionStickerFromImage(img, def, meta.bgMode);
      if (url) emotionStickerUrlCache.set(stickerId, url);
      emotionStickerInFlightCache.delete(stickerId);
      return url;
    })
    .catch(() => {
      emotionStickerInFlightCache.delete(stickerId);
      return '';
    });

  emotionStickerInFlightCache.set(stickerId, promise);
  return promise;
}

export function prewarmEmotionStickers(universeId: UniverseId, limit = 40): void {
  const list = EMOTION_STICKERS_BY_UNIVERSE[universeId] || [];
  list.slice(0, limit).forEach((s) => {
    if (!emotionStickerUrlCache.has(s.id)) {
      void extractEmotionStickerUrl(s.id);
    }
  });
}


