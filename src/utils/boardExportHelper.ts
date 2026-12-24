import type { UniverseId } from '../types';

export const DARK_BOARD_THEMES = new Set<UniverseId>([
  'retro-arcade',
  'space-odyssey',
  'vinyl-shop',
  'alpine-chalet',
]);

export function isDarkBoardTheme(universeId: UniverseId): boolean {
  return DARK_BOARD_THEMES.has(universeId);
}

/**
 * Wait until all custom webfonts (Caveat, Fredoka, Space Grotesk, etc.) are loaded
 * before html2canvas captures text, preventing fallback font shifts or blank glyphs.
 */
export async function waitForExportFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
      ]);
    }
  } catch {
    // proceed gracefully
  }
}

/**
 * Snapshot live <video> elements inside a board into crisp JPEG data URLs before
 * html2canvas runs so static PNG / PDF exports always show a real video frame.
 */
export function captureLiveVideoSnapshots(rootEl: HTMLElement): Map<string, string> {
  const snapshots = new Map<string, string>();
  const slots = rootEl.querySelectorAll<HTMLElement>('[data-board-video-slot="true"]');

  slots.forEach((slot) => {
    const cardId = slot.getAttribute('data-video-id');
    if (!cardId) return;

    const savedPoster = slot.getAttribute('data-video-poster') || '';
    const videoEl = slot.querySelector('video');

    if (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      try {
        const maxW = 640;
        const ratio = Math.min(1, maxW / videoEl.videoWidth);
        const cw = Math.max(160, Math.round(videoEl.videoWidth * ratio));
        const ch = Math.max(90, Math.round(videoEl.videoHeight * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(videoEl, 0, 0, cw, ch);
          snapshots.set(cardId, canvas.toDataURL('image/jpeg', 0.88));
          return;
        }
      } catch {
        // Tainted cross-origin video: fall back to saved poster URL
      }
    }

    if (savedPoster) {
      snapshots.set(cardId, savedPoster);
    }
  });

  return snapshots;
}

/**
 * Resolves modern CSS color functions (oklch, oklab, color-mix, lab, lch) into
 * solid rgb()/rgba() values that html2canvas 1.4.1 parses 100% reliably.
 */
export function sanitizeCssColorFunctions(
  value: string,
  probeCtx: CanvasRenderingContext2D | null
): string {
  if (!probeCtx || !/oklch\(|oklab\(|color-mix\(|\blab\(|\blch\(/i.test(value)) {
    return value;
  }

  let out = '';
  let i = 0;
  const regex = /(oklch|oklab|color-mix|lab|lch)\(/gi;

  while (i < value.length) {
    regex.lastIndex = i;
    const match = regex.exec(value);
    if (!match) {
      out += value.slice(i);
      break;
    }
    const start = match.index;
    out += value.slice(i, start);

    let depth = 0;
    let end = start + match[0].length - 1;
    for (let j = end; j < value.length; j++) {
      if (value[j] === '(') depth++;
      else if (value[j] === ')') {
        depth--;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }

    const token = value.slice(start, end + 1);
    try {
      probeCtx.clearRect(0, 0, 1, 1);
      probeCtx.fillStyle = 'rgba(0,0,0,0)';
      probeCtx.fillStyle = token;
      probeCtx.fillRect(0, 0, 1, 1);
      const data = probeCtx.getImageData(0, 0, 1, 1).data;
      const a = data[3] / 255;
      out +=
        a >= 0.996
          ? `rgb(${data[0]}, ${data[1]}, ${data[2]})`
          : `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a.toFixed(3)})`;
    } catch {
      out += 'rgba(128, 128, 128, 0.25)';
    }

    i = end + 1;
  }

  return out;
}

function resolveColorToRgb(
  rawColor: string,
  probeCtx: CanvasRenderingContext2D | null
): { r: number; g: number; b: number; a: number; css: string } | null {
  if (!rawColor || !probeCtx) return null;
  try {
    probeCtx.clearRect(0, 0, 1, 1);
    probeCtx.fillStyle = 'rgba(0,0,0,0)';
    probeCtx.fillStyle = rawColor;
    probeCtx.fillRect(0, 0, 1, 1);
    const data = probeCtx.getImageData(0, 0, 1, 1).data;
    const a = data[3] / 255;
    return {
      r: data[0],
      g: data[1],
      b: data[2],
      a,
      css:
        a >= 0.996
          ? `rgb(${data[0]}, ${data[1]}, ${data[2]})`
          : `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a.toFixed(3)})`,
    };
  } catch {
    return null;
  }
}

function buildStaticVideoPosterElement(
  clonedDoc: Document,
  posterUrl: string | undefined,
  title: string
): HTMLElement {
  const wrapper = clonedDoc.createElement('div');
  wrapper.style.position = 'relative';
  wrapper.style.width = '100%';
  wrapper.style.height = '100%';
  wrapper.style.backgroundColor = '#0F172A';
  wrapper.style.overflow = 'hidden';
  wrapper.style.display = 'flex';
  wrapper.style.alignItems = 'center';
  wrapper.style.justifyContent = 'center';

  if (posterUrl) {
    const img = clonedDoc.createElement('img');
    img.src = posterUrl;
    img.alt = title;
    img.crossOrigin = 'anonymous';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.display = 'block';
    wrapper.appendChild(img);
  } else {
    const fallbackBg = clonedDoc.createElement('div');
    fallbackBg.style.width = '100%';
    fallbackBg.style.height = '100%';
    fallbackBg.style.background =
      'linear-gradient(135deg, #1E293B 0%, #0F172A 55%, #312E81 100%)';
    wrapper.appendChild(fallbackBg);
  }

  // Subtle dark scrim for crisp Play button contrast
  const scrim = clonedDoc.createElement('div');
  scrim.style.position = 'absolute';
  scrim.style.inset = '0';
  scrim.style.backgroundColor = 'rgba(15, 23, 42, 0.28)';
  scrim.style.display = 'flex';
  scrim.style.flexDirection = 'column';
  scrim.style.alignItems = 'center';
  scrim.style.justifyContent = 'center';
  scrim.style.gap = '6px';

  // Crisp centered Play Circle + Triangle SVG
  const badge = clonedDoc.createElement('div');
  badge.style.width = '54px';
  badge.style.height = '54px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = 'rgba(15, 23, 42, 0.84)';
  badge.style.border = '2.5px solid #FFFFFF';
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.justifyContent = 'center';
  badge.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.45)';
  badge.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="#FFFFFF" xmlns="http://www.w3.org/2000/svg"><polygon points="8,5 20,12 8,19" /></svg>';
  scrim.appendChild(badge);

  if (title) {
    const pill = clonedDoc.createElement('span');
    pill.textContent = `VIDEO · ${title.slice(0, 32)}`;
    pill.style.backgroundColor = 'rgba(15, 23, 42, 0.85)';
    pill.style.color = '#FFFFFF';
    pill.style.fontSize = '10px';
    pill.style.fontWeight = '700';
    pill.style.padding = '3px 8px';
    pill.style.borderRadius = '9999px';
    pill.style.letterSpacing = '0.06em';
    pill.style.lineHeight = '1.4';
    scrim.appendChild(pill);
  }

  wrapper.appendChild(scrim);
  return wrapper;
}

/**
 * Shared onclone sanitizer for BOTH Memories Scrapbook Board and Vision Board exports.
 * Fixes:
 * - Invisible or washed-out text on dark themes (Retro Arcade, Space Odyssey, etc.)
 * - Clipped Polaroid titles, captions, sticky notes, and line-clamp truncation
 * - Modern CSS color functions (oklch/color-mix) and CSS custom properties
 * - Static thumbnail + Play icon overlay for Video Cards
 */
export function prepareClonedBoardForExport(params: {
  clonedDoc: Document;
  clonedEl: HTMLElement;
  universeId: UniverseId;
  videoSnapshots: Map<string, string>;
}): void {
  const { clonedDoc, clonedEl, universeId, videoSnapshots } = params;
  const view = clonedDoc.defaultView;
  const darkBoard = isDarkBoardTheme(universeId);

  // 1. Hide all interactive controls marked for export hiding
  clonedEl
    .querySelectorAll<HTMLElement>('[data-export-hide="true"], [data-pdf-hide="true"]')
    .forEach((node) => {
      node.style.display = 'none';
    });

  // 2. Replace live <video> and YouTube <iframe> cards with crisp thumbnail + play overlay
  clonedEl.querySelectorAll<HTMLElement>('[data-board-video-slot="true"]').forEach((slot) => {
    const videoId = slot.getAttribute('data-video-id') || '';
    const title = slot.getAttribute('data-video-title') || 'Video';
    const posterUrl =
      videoSnapshots.get(videoId) || slot.getAttribute('data-video-poster') || undefined;
    slot.innerHTML = '';
    slot.appendChild(buildStaticVideoPosterElement(clonedDoc, posterUrl, title));
  });

  // 3. Bake solid resolved colors, unclip line-clamp & caption overflow, enforce safe line-height
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

  const colorProps: Array<keyof CSSStyleDeclaration> = [
    'color',
    'backgroundColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor',
    'borderLeftColor',
    'outlineColor',
    'boxShadow',
    'backgroundImage',
  ];

  const nodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll<HTMLElement>('*'))];
  for (const node of nodes) {
    if (!view) continue;
    const cs = view.getComputedStyle(node);

    // Resolve oklch/oklab/color-mix and bake explicit computed colors so CSS vars never drop
    for (const prop of colorProps) {
      const rawVal = cs[prop];
      if (typeof rawVal !== 'string' || !rawVal) continue;
      if (/oklch\(|oklab\(|color-mix\(|\blab\(|\blch\(/i.test(rawVal)) {
        (node.style as unknown as Record<string, string>)[prop as string] =
          sanitizeCssColorFunctions(rawVal, probeCtx);
      } else if (prop === 'color') {
        // Explicitly bake solid resolved text color onto text-bearing nodes
        const parsed = resolveColorToRgb(rawVal, probeCtx);
        if (parsed && parsed.a > 0.05) {
          // Ensure strong solid text contrast inside white Polaroid cards & dark boards
          const insidePolaroid = Boolean(node.closest('[data-export-polaroid="true"]'));
          const luminance = 0.2126 * parsed.r + 0.7152 * parsed.g + 0.0722 * parsed.b;
          if (insidePolaroid && luminance > 205 && !node.getAttribute('data-custom-color')) {
            node.style.color = '#1A1A1A';
          } else if (
            !insidePolaroid &&
            darkBoard &&
            node.getAttribute('data-export-dark-text') === 'true' &&
            luminance < 75
          ) {
            node.style.color = '#F5F0E8';
          } else {
            node.style.color = `rgb(${parsed.r}, ${parsed.g}, ${parsed.b})`;
          }
        }
      }
    }

    // Remove backdrop-filter (html2canvas drops or blurs text behind it)
    if (cs.backdropFilter && cs.backdropFilter !== 'none') {
      node.style.backdropFilter = 'none';
    }

    // Un-clip Tailwind `line-clamp-*` which html2canvas clips or hides!
    const webkitClamp = cs.getPropertyValue('-webkit-line-clamp');
    if (
      (webkitClamp && webkitClamp !== 'none' && webkitClamp !== 'unset') ||
      node.className?.toString().includes('line-clamp-')
    ) {
      node.style.display = 'block';
      node.style.setProperty('-webkit-line-clamp', 'unset');
      node.style.setProperty('-webkit-box-orient', 'unset');
      node.style.overflow = 'visible';
      node.style.maxHeight = 'none';
    }

    // Ensure caption / sticky note / free-text containers NEVER clip text and have safe line-height + bottom padding
    const tag = node.tagName;
    const isCaptionContainer =
      node.getAttribute('data-export-caption') === 'true' ||
      node.getAttribute('data-export-text') === 'true';

    if (isCaptionContainer) {
      node.style.overflow = 'visible';
      node.style.maxHeight = 'none';
      node.style.lineHeight = '1.4';
      node.style.paddingBottom = '8px';
      node.style.opacity = '1';
    } else if (tag === 'P' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
      if (!node.closest('[data-export-photo-frame="true"]')) {
        node.style.overflow = 'visible';
        const currentLh = parseFloat(cs.lineHeight);
        const currentFs = parseFloat(cs.fontSize) || 14;
        if (!Number.isFinite(currentLh) || currentLh / currentFs < 1.32) {
          node.style.lineHeight = '1.4';
        }
        const padB = parseFloat(cs.paddingBottom) || 0;
        if (padB < 4 && (tag === 'P' || tag === 'H3' || tag === 'H4')) {
          node.style.paddingBottom = '6px';
        }
      }
    }

    // Remove opacity dimming on board headers / captions during export
    if (node.getAttribute('data-export-solid') === 'true') {
      node.style.opacity = '1';
    }
  }
}
