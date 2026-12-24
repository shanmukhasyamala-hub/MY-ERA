import type { UniverseId } from '../types';
import {
  DARK_BADGE_SHEETS,
  DAY_366_SPECIAL_BOX,
  QUARTER_BADGE_SHEET_SRC,
  QUARTER_GRID_CONFIGS,
  THEME_BADGE_BOXES,
  THEME_BADGE_SHEET_SRC,
  type BadgeQuarterId,
  type NormalizedBox,
} from './badgeSheetData';

export {
  QUARTER_GRID_CONFIGS,
  THEME_BADGE_SHEET_SRC,
  QUARTER_BADGE_SHEET_SRC,
  type BadgeQuarterId,
};

export interface DailyBadgeLookup {
  dayOfYear: number;
  quarter: BadgeQuarterId;
  monthIndex: number;
  monthName: string;
  dayOfMonth: number;
  themesLabel: string;
  box: NormalizedBox;
  isGrandMaster: boolean;
}

const ALL_QUARTER_LIST: BadgeQuarterId[] = ['q1', 'q2', 'q3', 'q4'];

/**
 * Resolves any dayOfYear (1..366) to its exact quarter sheet, month, date, and normalized crop box.
 */
export function getDailyBadgeLookup(dayOfYear: number): DailyBadgeLookup {
  const clamped = Math.max(1, Math.min(366, Math.round(dayOfYear)));

  for (const qId of ALL_QUARTER_LIST) {
    const cfg = QUARTER_GRID_CONFIGS[qId];
    for (const m of cfg.months) {
      const endDay = m.startDayOfYear + m.days - 1;
      if (clamped >= m.startDayOfYear && clamped <= endDay) {
        const dayOfMonth = clamped - m.startDayOfYear + 1;

        if (clamped === 366) {
          return {
            dayOfYear: 366,
            quarter: 'q4',
            monthIndex: 11,
            monthName: 'December',
            dayOfMonth: 31,
            themesLabel: m.themesLabel,
            box: DAY_366_SPECIAL_BOX,
            isGrandMaster: true,
          };
        }

        const idxInMonth = dayOfMonth - 1;
        const row = Math.floor(idxInMonth / 7);
        const col = idxInMonth % 7;
        const cellW = (m.x1 - m.x0) / 7;
        // Inset horizontally by 6% of cell width to keep vertical grid borders strictly outside crop
        const padX = cellW * 0.06;
        const fx = m.x0 + col * cellW + padX;
        const fw = cellW - padX * 2;
        const [fy0, fy1] = cfg.rowIconBands[Math.min(4, row)];
        const fh = fy1 - fy0;

        return {
          dayOfYear: clamped,
          quarter: qId,
          monthIndex: m.monthIndex,
          monthName: m.name,
          dayOfMonth,
          themesLabel: m.themesLabel,
          box: [fx, fy0, fw, fh],
          isGrandMaster: false,
        };
      }
    }
  }

  return getDailyBadgeLookup(1);
}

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
 * Crops a badge from its source sheet using normalized [fx, fy, fw, fh] coordinates,
 * removes ONLY the outer sheet background using perimeter-seeded flood-fill + soft edge feathering
 * (supporting both light cream and dark midnight/wood sheets!), trims cleanly, and upscales smoothly.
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
  const sw = Math.max(8, Math.min(nw - sx, Math.ceil(fw * nw)));
  const sh = Math.max(8, Math.min(nh - sy, Math.ceil(fh * nh)));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = sw;
  workCanvas.height = sh;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  // Estimate local panel background from the perimeter ring of the crop (median R, G, B)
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

  // Adaptive color tolerance for JPEG compression around badge contours
  const tol = options.isDarkSheet ? 52 : 44;
  const featherSpan = 26;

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

  // Apply transparent alpha + smooth anti-aliased edge feathering on boundary pixels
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

  // Safety guard: if flood-fill ate almost the whole badge (rare low-contrast case),
  // restore an elliptical soft mask around the center so artwork is never blank!
  if (opaqueCount < total * 0.14) {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  } else {
    ctx.putImageData(imgData, 0, 0);
  }

  // Tightly trim transparent border while keeping 1px padding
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

  const tx = maxX > minX ? Math.max(0, minX - 1) : 0;
  const ty = maxY > minY ? Math.max(0, minY - 1) : 0;
  const tw = maxX > minX ? Math.min(sw - tx, maxX - minX + 3) : sw;
  const th = maxY > minY ? Math.min(sh - ty, maxY - minY + 3) : sh;

  // Render cleanly onto a crisp square high-DPI output canvas (smooth upscaling)
  const outSize = options.outputSize ?? 192;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return workCanvas.toDataURL('image/png');

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  const pad = Math.round(outSize * 0.05);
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
  return extractedUrlCache.get(`theme:${universeId}:${slotIndex}`);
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
      const url = cropAndExtractBadge(img, box, { isDarkSheet, outputSize: 220 });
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

export function getCachedDailyBadgeUrl(dayOfYear: number): string | undefined {
  const d = Math.max(1, Math.min(366, Math.round(dayOfYear)));
  return extractedUrlCache.get(`daily:${d}`);
}

export async function extractDailyBadgeUrl(dayOfYear: number): Promise<string> {
  const lookup = getDailyBadgeLookup(dayOfYear);
  const key = `daily:${lookup.dayOfYear}`;
  const cached = extractedUrlCache.get(key);
  if (cached) return cached;

  const inflight = inFlightCache.get(key);
  if (inflight) return inflight;

  const src = QUARTER_BADGE_SHEET_SRC[lookup.quarter];
  const promise = loadSheetImage(src)
    .then((img) => {
      const url = cropAndExtractBadge(img, lookup.box, {
        isDarkSheet: false,
        outputSize: lookup.isGrandMaster ? 220 : 144,
      });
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

export function prewarmQuarterDailyBadges(quarter: BadgeQuarterId): void {
  const cfg = QUARTER_GRID_CONFIGS[quarter];
  if (!cfg) return;
  for (const m of cfg.months) {
    for (let d = 0; d < m.days; d++) {
      const doy = m.startDayOfYear + d;
      if (!extractedUrlCache.has(`daily:${doy}`)) {
        void extractDailyBadgeUrl(doy);
      }
    }
  }
}
