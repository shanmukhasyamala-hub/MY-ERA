import type { UniverseId } from '../types';
import { markPdfTimeCapsuleExported } from '../services/gamificationCatalog';
import type { MemoryBoardPeriod } from '../services/memoryBoardStorage';
import {
  captureLiveVideoSnapshots,
  prepareClonedBoardForExport,
  waitForExportFonts,
} from './boardExportHelper';

function getThemeFramePalette(universeId: UniverseId): {
  outerBg: string;
  innerBorder: string;
  accent: string;
  titleColor: string;
  subtitleColor: string;
} {
  switch (universeId) {
    case 'retro-arcade':
      return {
        outerBg: '#0D1528',
        innerBorder: '#56D4FF',
        accent: '#FACC15',
        titleColor: '#FFFFFF',
        subtitleColor: '#E2E8F0',
      };
    case 'space-odyssey':
      return {
        outerBg: '#0B1426',
        innerBorder: '#60A5FA',
        accent: '#A78BFA',
        titleColor: '#FFFFFF',
        subtitleColor: '#E2E8F0',
      };
    case 'comic-heroes':
      return {
        outerBg: '#FEF08A',
        innerBorder: '#0F172A',
        accent: '#DC2626',
        titleColor: '#0F172A',
        subtitleColor: '#334155',
      };
    case 'enchanted-studio':
      return {
        outerBg: '#EFE7D8',
        innerBorder: '#5B7A5E',
        accent: '#3E6B48',
        titleColor: '#243528',
        subtitleColor: '#566A5A',
      };
    case 'storybook-treehouse':
      return {
        outerBg: '#E6D6BC',
        innerBorder: '#7C4D27',
        accent: '#9A5B25',
        titleColor: '#3B2311',
        subtitleColor: '#6D4B30',
      };
    case 'vinyl-shop':
      return {
        outerBg: '#271A13',
        innerBorder: '#D9A066',
        accent: '#E07A3F',
        titleColor: '#F8EFE2',
        subtitleColor: '#EAD7C2',
      };
    case 'parisian-bakery':
      return {
        outerBg: '#F9F2E7',
        innerBorder: '#D98E9A',
        accent: '#B55B6E',
        titleColor: '#4A2C2A',
        subtitleColor: '#7D5B58',
      };
    case 'alpine-chalet':
      return {
        outerBg: '#2C1E16',
        innerBorder: '#D6A156',
        accent: '#E39A46',
        titleColor: '#F6EFE4',
        subtitleColor: '#E4D5C3',
      };
    case 'cat-mouse-chase':
      return {
        outerBg: '#FAF0D7',
        innerBorder: '#B45309',
        accent: '#D97706',
        titleColor: '#451A03',
        subtitleColor: '#78350F',
      };
    default:
      // Pastel Scrapbook
      return {
        outerBg: '#FDF6F0',
        innerBorder: '#D98FA4',
        accent: '#B54569',
        titleColor: '#4A2535',
        subtitleColor: '#8B6574',
      };
  }
}

export interface ExportMemoryBoardOptions {
  boardEl: HTMLElement;
  format: 'png' | 'pdf';
  period: MemoryBoardPeriod;
  periodLabel: string;
  universeId: UniverseId;
  universeName: string;
  displayName?: string;
  uid?: string;
}

/**
 * Captures the continuous Memory Scrapbook Board at 2x scale after fonts load,
 * bakes solid high-contrast colors, unclips all captions/notes, replaces video
 * cards with crisp thumbnails + play icon overlay, and downloads strictly as a
 * SINGLE-PAGE PNG or SINGLE-PAGE PDF (never splits across pages).
 */
export async function exportMemoryScrapbookBoard(
  options: ExportMemoryBoardOptions
): Promise<void> {
  const { boardEl, format, period, periodLabel, universeId, universeName, displayName, uid } =
    options;

  await waitForExportFonts();
  const videoSnapshots = captureLiveVideoSnapshots(boardEl);

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const palette = getThemeFramePalette(universeId);

  const capturedCanvas = await html2canvas(boardEl, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: palette.outerBg,
    logging: false,
    ignoreElements: (el) =>
      el.getAttribute?.('data-export-hide') === 'true' ||
      el.getAttribute?.('data-pdf-hide') === 'true',
    onclone: (clonedDoc, clonedEl) => {
      prepareClonedBoardForExport({
        clonedDoc,
        clonedEl,
        universeId,
        videoSnapshots,
      });
    },
  });

  // Compose decorative themed scrapbook poster canvas (at 2x Retina pixels)
  const padX = 88;
  const headerH = 196;
  const footerH = 112;
  const boardW = capturedCanvas.width;
  const boardH = capturedCanvas.height;

  const outW = boardW + padX * 2;
  const outH = boardH + headerH + footerH;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create export canvas.');
  }

  // Outer themed backdrop
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(0, 0, outW, outH);

  // Decorative double inner border
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, outW - 48, outH - 48);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, outW - 72, outH - 72);
  ctx.globalAlpha = 1;

  // Title Banner
  const periodUpper = period.toUpperCase();
  const titleText = `MY ERA · ${periodUpper} MEMORY SCRAPBOOK`;
  const ownerPrefix = displayName ? `${displayName}'s Era · ` : '';
  const subtitleText = `${ownerPrefix}${periodLabel} · ${universeName}`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.accent;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('✦  TACTILE MEMORY CAPSULE  ✦', outW / 2, 74);

  ctx.fillStyle = palette.titleColor;
  ctx.font = '800 42px Georgia, "Times New Roman", serif';
  ctx.fillText(titleText, outW / 2, 120);

  ctx.fillStyle = palette.subtitleColor;
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitleText, outW / 2, 162);

  // Subtle shadow behind the captured board
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(padX, headerH, boardW, boardH);
  ctx.restore();

  // Draw the full captured board cleanly
  ctx.drawImage(capturedCanvas, padX, headerH, boardW, boardH);

  // Crisp inner outline around the board
  ctx.strokeStyle = palette.innerBorder;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3;
  ctx.strokeRect(padX, headerH, boardW, boardH);
  ctx.globalAlpha = 1;

  // Watermark Footer
  ctx.fillStyle = palette.subtitleColor;
  ctx.font = '600 22px Georgia, "Times New Roman", serif';
  ctx.fillText(
    'MY ERA — Every Moment. Every Goal. Every Version of You.',
    outW / 2,
    headerH + boardH + footerH / 2 + 4
  );

  const safeDateSlug = periodLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const fileBase = `my-era-${period}-scrapbook-${safeDateSlug || 'board'}`;

  if (format === 'png') {
    const pngUrl = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${fileBase}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    markPdfTimeCapsuleExported(uid);
    return;
  }

  // STRICT SINGLE-PAGE PDF: custom page dimensions matching exact board aspect ratio.
  // NEVER calls pdf.addPage() — entire board fits full-bleed on Page 1.
  const pageW = Math.round(outW / 2);
  const pageH = Math.round(outH / 2);
  const pdf = new jsPDF({
    orientation: pageW >= pageH ? 'landscape' : 'portrait',
    unit: 'px',
    format: [pageW, pageH],
    hotfixes: ['px_scaling'],
    compress: true,
  });

  const imgData = outCanvas.toDataURL('image/png');
  pdf.addImage(imgData, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
  pdf.save(`${fileBase}.pdf`);
  markPdfTimeCapsuleExported(uid);
}
