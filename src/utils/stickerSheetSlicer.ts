import {
  ALL_SHEET_STICKERS,
  SHEET_STICKERS_BY_UNIVERSE,
  getSheetStickerDef,
  type SheetStickerDef,
  type StickerSheetId,
} from './stickerSheetData';

export {
  ALL_SHEET_STICKERS,
  SHEET_STICKERS_BY_UNIVERSE,
  getSheetStickerDef,
  type SheetStickerDef,
  type StickerSheetId,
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
