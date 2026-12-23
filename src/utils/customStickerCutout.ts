import type { DieCutShape } from '../services/visionBoardStorage';

function drawDieCutPath(
  ctx: CanvasRenderingContext2D,
  shape: DieCutShape,
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  if (shape === 'rounded') {
    const x = cx - r;
    const y = cy - r;
    const size = r * 2;
    const cr = r * 0.28;
    ctx.moveTo(x + cr, y);
    ctx.lineTo(x + size - cr, y);
    ctx.quadraticCurveTo(x + size, y, x + size, y + cr);
    ctx.lineTo(x + size, y + size - cr);
    ctx.quadraticCurveTo(x + size, y + size, x + size - cr, y + size);
    ctx.lineTo(x + cr, y + size);
    ctx.quadraticCurveTo(x, y + size, x, y + size - cr);
    ctx.lineTo(x, y + cr);
    ctx.quadraticCurveTo(x, y, x + cr, y);
    ctx.closePath();
    return;
  }

  if (shape === 'heart') {
    const topY = cy - r * 0.36;
    ctx.moveTo(cx, cy + r * 0.88);
    ctx.bezierCurveTo(
      cx - r * 1.12,
      cy + r * 0.22,
      cx - r * 1.05,
      topY - r * 0.56,
      cx,
      topY + r * 0.1
    );
    ctx.bezierCurveTo(
      cx + r * 1.05,
      topY - r * 0.56,
      cx + r * 1.12,
      cy + r * 0.22,
      cx,
      cy + r * 0.88
    );
    ctx.closePath();
    return;
  }

  if (shape === 'star') {
    const spikes = 5;
    const outerR = r * 1.02;
    const innerR = r * 0.48;
    let rot = -Math.PI / 2;
    const step = Math.PI / spikes;
    ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    return;
  }

  // Scalloped badge silhouette
  const bumps = 14;
  const baseR = r * 0.9;
  const amp = r * 0.1;
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rad = baseR + Math.sin(t * bumps) * amp;
    const px = cx + Math.cos(t) * rad;
    const py = cy + Math.sin(t) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function compressStickerCanvas(canvas: HTMLCanvasElement): string {
  // Keep well under ~150 KB (~190,000 base64 chars) for safe Firestore persistence
  const qualities = [0.86, 0.74, 0.62, 0.5, 0.4];
  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.startsWith('data:image/webp') && webp.length <= 185000) {
      return webp;
    }
  }

  // Fallback for browsers without WebP canvas encoding: scale down cleanly as PNG
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = 240;
  smallCanvas.height = 240;
  const sCtx = smallCanvas.getContext('2d');
  if (sCtx) {
    sCtx.drawImage(canvas, 0, 0, 240, 240);
    return smallCanvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/png');
}

/**
 * Mode 1: Keep Background — crops user photo into a crisp white-bordered die-cut shape.
 */
export async function renderPhotoToDieCutDataUrl(
  img: HTMLImageElement,
  shape: DieCutShape
): Promise<string> {
  const size = 340;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.42;
  const innerR = size * 0.36;

  ctx.clearRect(0, 0, size, size);

  // 1. Soft die-cut drop shadow + thick white sticker contour
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  drawDieCutPath(ctx, shape, cx, cy, outerR);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 2. Crisp white rim reinforcement
  ctx.save();
  drawDieCutPath(ctx, shape, cx, cy, outerR);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 3. Clipped center-cropped photo
  ctx.save();
  drawDieCutPath(ctx, shape, cx, cy, innerR);
  ctx.clip();

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const cropSide = Math.min(srcW, srcH);
  const sx = (srcW - cropSide) / 2;
  const sy = (srcH - cropSide) / 2;
  const drawSize = innerR * 2.08;
  ctx.drawImage(
    img,
    sx,
    sy,
    cropSide,
    cropSide,
    cx - drawSize / 2,
    cy - drawSize / 2,
    drawSize,
    drawSize
  );
  ctx.restore();

  // 4. Subtle inner highlight stroke
  ctx.save();
  drawDieCutPath(ctx, shape, cx, cy, innerR);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  return compressStickerCanvas(canvas);
}

/**
 * Downscales large phone photos to max 640px before running background removal so it's fast & memory-safe.
 */
async function imageToResizedBlob(img: HTMLImageElement, maxDim = 640): Promise<Blob> {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0, w, h);

  return new Promise<Blob>((resolve, reject) => {
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Blob conversion failed'))),
      'image/png'
    );
  });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode cutout image'));
    };
    img.src = url;
  });
}

/**
 * Wraps an already background-removed subject image in a thick crisp white die-cut silhouette
 * border + soft drop shadow, trimmed and centered into a 340×340 sticker canvas.
 */
function wrapTransparentSubjectWithDieCutBorder(subjectImg: HTMLImageElement): string {
  const size = 340;
  const borderRadius = 11;
  const shadowMargin = 22;

  // Step 1: Trim transparent bounds of subject so it fills the sticker nicely
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = subjectImg.naturalWidth || subjectImg.width;
  srcCanvas.height = subjectImg.naturalHeight || subjectImg.height;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Canvas unavailable');
  srcCtx.drawImage(subjectImg, 0, 0);

  const imgData = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
  const d = imgData.data;
  let minX = srcCanvas.width;
  let minY = srcCanvas.height;
  let maxX = 0;
  let maxY = 0;
  let opaquePixels = 0;

  for (let y = 0; y < srcCanvas.height; y++) {
    for (let x = 0; x < srcCanvas.width; x++) {
      if (d[(y * srcCanvas.width + x) * 4 + 3] > 35) {
        opaquePixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (opaquePixels < 150 || maxX <= minX || maxY <= minY) {
    throw new Error('No clear subject isolated');
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const innerBox = size - (borderRadius + shadowMargin) * 2;
  const fitScale = Math.min(innerBox / cropW, innerBox / cropH);
  const drawW = Math.round(cropW * fitScale);
  const drawH = Math.round(cropH * fitScale);
  const drawX = Math.round((size - drawW) / 2);
  const drawY = Math.round((size - drawH) / 2);

  // Step 2: Create pure-white silhouette stamp of the scaled subject
  const silCanvas = document.createElement('canvas');
  silCanvas.width = size;
  silCanvas.height = size;
  const silCtx = silCanvas.getContext('2d');
  if (!silCtx) throw new Error('Canvas unavailable');
  silCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, drawX, drawY, drawW, drawH);
  silCtx.globalCompositeOperation = 'source-in';
  silCtx.fillStyle = '#FFFFFF';
  silCtx.fillRect(0, 0, size, size);

  // Step 3: Build smooth dilated white sticker backing by stamping silhouette radially
  const backingCanvas = document.createElement('canvas');
  backingCanvas.width = size;
  backingCanvas.height = size;
  const backCtx = backingCanvas.getContext('2d');
  if (!backCtx) throw new Error('Canvas unavailable');

  const steps = 28;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    backCtx.drawImage(
      silCanvas,
      Math.cos(angle) * borderRadius,
      Math.sin(angle) * borderRadius
    );
  }
  // Fill intermediate ring so thin areas (like hair/fingers) stay solid white
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    backCtx.drawImage(
      silCanvas,
      Math.cos(angle) * (borderRadius * 0.5),
      Math.sin(angle) * (borderRadius * 0.5)
    );
  }
  backCtx.drawImage(silCanvas, 0, 0);

  // Harden semi-transparent rim alpha into a crisp vinyl die-cut sticker edge
  const bData = backCtx.getImageData(0, 0, size, size);
  const bd = bData.data;
  for (let i = 0; i < bd.length; i += 4) {
    const a = bd[i + 3];
    if (a > 24) {
      bd[i] = 255;
      bd[i + 1] = 255;
      bd[i + 2] = 255;
      bd[i + 3] = a > 95 ? 255 : Math.min(255, a * 2.4);
    } else {
      bd[i + 3] = 0;
    }
  }
  backCtx.putImageData(bData, 0, 0);

  // Step 4: Composite drop shadow + white die-cut silhouette + crisp foreground subject
  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Canvas unavailable');

  outCtx.save();
  outCtx.shadowColor = 'rgba(15, 23, 42, 0.3)';
  outCtx.shadowBlur = 13;
  outCtx.shadowOffsetX = 0;
  outCtx.shadowOffsetY = 6;
  outCtx.drawImage(backingCanvas, 0, 0);
  outCtx.restore();

  // Crisp foreground subject centered on top
  outCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, drawX, drawY, drawW, drawH);

  return compressStickerCanvas(outCanvas);
}

/**
 * Mode 2: Subject / Human Only (Remove Background).
 * Runs client-side neural background removal via @imgly/background-removal,
 * adds a thick white die-cut contour + drop shadow, and gracefully falls back
 * to the shaped die-cut crop if background removal fails or times out.
 */
export async function renderSubjectCutoutSticker(
  img: HTMLImageElement,
  fallbackShape: DieCutShape,
  onStatus?: (msg: string) => void
): Promise<{ dataUrl: string; usedFallback: boolean }> {
  try {
    onStatus?.('Loading cutout model...');
    const inputBlob = await imageToResizedBlob(img, 640);

    const { removeBackground } = await import('@imgly/background-removal');

    onStatus?.('Isolating subject...');
    const cutoutBlob = await Promise.race<Blob>([
      removeBackground(inputBlob, {
        model: 'isnet_fp16',
        output: { format: 'image/png', quality: 0.9 },
        progress: (key: string, current: number, total: number) => {
          if (total > 0) {
            const pct = Math.min(99, Math.round((current / total) * 100));
            if (key.includes('fetch')) {
              onStatus?.(`Downloading cutout model (${pct}%)...`);
            } else {
              onStatus?.(`Cutting out subject (${pct}%)...`);
            }
          }
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Cutout timed out')), 32000)
      ),
    ]);

    onStatus?.('Adding white die-cut border...');
    const subjectImg = await loadImageFromBlob(cutoutBlob);
    const dataUrl = wrapTransparentSubjectWithDieCutBorder(subjectImg);
    return { dataUrl, usedFallback: false };
  } catch {
    // Graceful fallback to clean shaped die-cut crop so the user is never blocked
    const dataUrl = await renderPhotoToDieCutDataUrl(img, fallbackShape);
    return { dataUrl, usedFallback: true };
  }
}
