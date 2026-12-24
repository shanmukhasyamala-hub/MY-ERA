import type { UniverseId } from '../types';
import {
  DARK_BADGE_SHEETS,
  THEME_BADGE_BOXES,
  THEME_BADGE_SHEET_SRC,
  type NormalizedBox,
} from './badgeSheetData';

export { THEME_BADGE_SHEET_SRC };

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const extractedUrlCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string>>();

function loadSheetImage(src: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imagePromiseCache.delete(src);
      reject(new Error(`Failed to load badge sheet: ${src}`));
    };
    img.src = src;
  });

  imagePromiseCache.set(src, promise);
  return promise;
}

/**
 * Crops a single badge from its 1344x756 master theme sheet using exact normalized
 * [fx, fy, fw, fh] coordinates, removes ONLY the exterior sheet background via
 * perimeter-seeded BFS flood-fill + smooth anti-aliased edge feathering (preserving
 * 100% of the inner illustration, colors, borders, and metallic details untouched),
 * trims cleanly, and outputs a crisp high-DPI transparent PNG data URL.
 */
function cropAndExtractBadge(
  img: HTMLImageElement,
  box: NormalizedBox,
  options: { isDarkSheet: boolean; outputSize?: number }
): string {
  const [fx, fy, fw, fh] = box;
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;

  const sx = Math.max(0, Math.floor(fx * nw));
  const sy = Math.max(0, Math.floor(fy * nh));
  const sw = Math.max(12, Math.min(nw - sx, Math.ceil(fw * nw)));
  const sh = Math.max(12, Math.min(nh - sy, Math.ceil(fh * nh)));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = sw;
  workCanvas.height = sh;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  // Estimate local panel backdrop from the perimeter ring of the crop (median R, G, B)
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const samplePx = (x: number, y: number) => {
    const o = (y * sw + x) * 4;
    rs.push(data[o]);
    gs.push(data[o + 1]);
    bs.push(data[o + 2]);
  };
  for (let x = 0; x < sw; x++) {
    samplePx(x, 0);
    samplePx(x, sh - 1);
  }
  for (let y = 1; y < sh - 1; y++) {
    samplePx(0, y);
    samplePx(sw - 1, y);
  }
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const bgR = rs[rs.length >> 1] ?? (options.isDarkSheet ? 24 : 250);
  const bgG = gs[gs.length >> 1] ?? (options.isDarkSheet ? 32 : 246);
  const bgB = bs[bs.length >> 1] ?? (options.isDarkSheet ? 48 : 238);

  // Conservative tolerance so interior pale/dark enamel details are NEVER touched
  const tol = options.isDarkSheet ? 44 : 38;
  const featherSpan = 22;

  const colorDist = (idx: number): number => {
    const o = idx * 4;
    return (
      Math.abs(data[o] - bgR) +
      Math.abs(data[o + 1] - bgG) +
      Math.abs(data[o + 2] - bgB)
    );
  };

  const total = sw * sh;
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const idx = y * sw + x;
    if (!bgMask[idx] && colorDist(idx) <= tol) {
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
      if (!bgMask[n] && colorDist(n) <= tol) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx < sw - 1) {
      const n = idx + 1;
      if (!bgMask[n] && colorDist(n) <= tol) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = idx - sw;
      if (!bgMask[n] && colorDist(n) <= tol) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy < sh - 1) {
      const n = idx + sw;
      if (!bgMask[n] && colorDist(n) <= tol) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Apply transparent alpha + smooth anti-aliased edge feathering strictly along exterior boundary
  let opaqueCount = 0;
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
      const d = colorDist(i);
      if (d < tol + featherSpan) {
        const t = Math.max(0, Math.min(1, (d - tol + 4) / (featherSpan + 4)));
        data[o + 3] = Math.round(t * 255);
      }
    }
    if (data[o + 3] > 30) opaqueCount++;
  }

  // Safety guard: never allow an overly aggressive flood-fill to erase artwork
  if (opaqueCount < total * 0.16) {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  } else {
    ctx.putImageData(imgData, 0, 0);
  }

  // Tight trim transparent edges while preserving 2px breathing room
  const finalData = ctx.getImageData(0, 0, sw, sh).data;
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (finalData[(y * sw + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const tx = maxX > minX ? Math.max(0, minX - 2) : 0;
  const ty = maxY > minY ? Math.max(0, minY - 2) : 0;
  const tw = maxX > minX ? Math.min(sw - tx, maxX - minX + 5) : sw;
  const th = maxY > minY ? Math.min(sh - ty, maxY - minY + 5) : sh;

  // Render onto a crisp square high-DPI canvas for sharp display and 2x PNG exports
  const outSize = options.outputSize ?? 320;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return workCanvas.toDataURL('image/png');

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  const pad = Math.round(outSize * 0.04);
  const avail = outSize - pad * 2;
  const fit = Math.min(avail / tw, avail / th);
  const dw = Math.round(tw * fit);
  const dh = Math.round(th * fit);
  const dx = Math.round((outSize - dw) / 2);
  const dy = Math.round((outSize - dh) / 2);

  outCtx.drawImage(workCanvas, tx, ty, tw, th, dx, dy, dw, dh);
  return outCanvas.toDataURL('image/png');
}

export function getCachedThemeBadgeUrl(universeId: UniverseId, slotIndex: number): string | undefined {
  const idx = Math.max(0, Math.min(23, slotIndex));
  return extractedUrlCache.get(`theme:${universeId}:${idx}`);
}

export async function extractThemeBadgeUrl(
  universeId: UniverseId,
  slotIndex: number
): Promise<string> {
  const idx = Math.max(0, Math.min(23, slotIndex));
  const key = `theme:${universeId}:${idx}`;
  const cached = extractedUrlCache.get(key);
  if (cached) return cached;

  const inflight = inFlightCache.get(key);
  if (inflight) return inflight;

  const src = THEME_BADGE_SHEET_SRC[universeId] || THEME_BADGE_SHEET_SRC['pastel-scrapbook'];
  const box = (THEME_BADGE_BOXES[universeId] || THEME_BADGE_BOXES['pastel-scrapbook'])[idx];
  const isDarkSheet = DARK_BADGE_SHEETS.has(universeId);

  const promise = loadSheetImage(src)
    .then((img) => {
      const url = cropAndExtractBadge(img, box, { isDarkSheet, outputSize: 320 });
      if (url) extractedUrlCache.set(key, url);
      inFlightCache.delete(key);
      return url;
    })
    .catch(() => {
      inFlightCache.delete(key);
      return '';
    });

  inFlightCache.set(key, promise);
  return promise;
}

export function prewarmThemeBadges(universeId: UniverseId): void {
  for (let i = 0; i < 24; i++) {
    if (!extractedUrlCache.has(`theme:${universeId}:${i}`)) {
      void extractThemeBadgeUrl(universeId, i);
    }
  }
}
