import type { ThemeConfig } from '../types';
import {
  extractDailyBadgeUrl,
  extractThemeBadgeUrl,
  getDailyBadgeLookup,
} from './badgeSheetSlicer';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function triggerCanvasPngDownload(canvas: HTMLCanvasElement, filename: string) {
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function slugifyBadgeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'achievement';
}

export interface SingleAchievementCardParams {
  badgeSrc: string;
  title: string;
  subtitle?: string;
  description: string;
  categoryLabel: string;
  xpReward: number;
  unlockedDate: string;
  theme: ThemeConfig;
  slug: string;
  ownerName?: string;
}

/**
 * Renders a crisp 2x Retina shareable single-achievement PNG card (1080×1350)
 * styled with the active theme's palette & typography, exact badge artwork,
 * title, unlock description, XP earned, unlock date, and MY ERA watermark footer.
 */
export async function downloadSingleAchievementPng(
  params: SingleAchievementCardParams
): Promise<string> {
  const {
    badgeSrc,
    title,
    subtitle,
    description,
    categoryLabel,
    xpReward,
    unlockedDate,
    theme,
    slug,
    ownerName,
  } = params;

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const p = theme.palette;
  const displayFont = theme.fonts.display || 'Georgia, serif';
  const bodyFont = theme.fonts.body || 'Inter, system-ui, sans-serif';
  const monoFont = theme.fonts.mono || 'monospace';

  // 1. Rich theme-adaptive canvas backdrop
  ctx.fillStyle = p.canvas;
  ctx.fillRect(0, 0, width, height);

  // Subtle radial glow behind the medallion
  const glow = ctx.createRadialGradient(width / 2, 470, 40, width / 2, 470, 430);
  glow.addColorStop(0, p.accentSoft);
  glow.addColorStop(0.55, p.isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric dot grid texture
  ctx.fillStyle = p.isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.04)';
  for (let gx = 48; gx < width; gx += 36) {
    for (let gy = 48; gy < height; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Elevated Inner Card Frame
  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  ctx.shadowColor = p.isDark ? 'rgba(0,0,0,0.52)' : 'rgba(15,23,42,0.14)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fillStyle = p.surface;
  ctx.fill();
  ctx.restore();

  // Outer card border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.lineWidth = 3;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  // Inner ornamental hairline border
  drawRoundedRect(ctx, cardX + 20, cardY + 20, cardW - 40, cardH - 40, 22);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  // Top theme accent bar
  drawRoundedRect(ctx, width / 2 - 140, cardY + 20, 280, 7, 4);
  ctx.fillStyle = p.accent;
  ctx.fill();

  // 3. Top Header Metadata
  ctx.textAlign = 'center';
  ctx.fillStyle = p.accent;
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText(
    `${theme.name.toUpperCase()}  ·  ${categoryLabel.toUpperCase()}`,
    width / 2,
    cardY + 92
  );

  ctx.fillStyle = p.textMuted;
  ctx.font = `600 18px ${monoFont}`;
  ctx.fillText('OFFICIAL COLLECTIBLE ACHIEVEMENT', width / 2, cardY + 128);

  // 4. Medallion Showcase Pedestal + Exact Cropped Badge Artwork
  const centerY = 475;
  const ringR = 204;

  // Outer soft halo ring
  ctx.beginPath();
  ctx.arc(width / 2, centerY, ringR + 18, 0, Math.PI * 2);
  ctx.fillStyle = p.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  // Accent inner ring
  ctx.beginPath();
  ctx.arc(width / 2, centerY, ringR - 6, 0, Math.PI * 2);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  const badgeImg = await loadImage(badgeSrc);
  if (badgeImg) {
    const drawSize = 338;
    ctx.save();
    ctx.shadowColor = p.isDark ? 'rgba(0,0,0,0.6)' : 'rgba(15,23,42,0.22)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(
      badgeImg,
      width / 2 - drawSize / 2,
      centerY - drawSize / 2,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  // 5. Title & Optional Motto
  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 54px ${displayFont}`;
  const titleLines = wrapTextLines(ctx, title, cardW - 140, 2);
  let cursorY = 762;
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 62;
  }

  if (subtitle) {
    ctx.fillStyle = p.accent;
    ctx.font = `italic 600 26px ${displayFont}`;
    ctx.fillText(`“${subtitle}”`, width / 2, cursorY + 4);
    cursorY += 44;
  }

  // 6. Unlock Description
  ctx.fillStyle = p.textSecondary;
  ctx.font = `500 26px ${bodyFont}`;
  const descLines = wrapTextLines(ctx, description, cardW - 170, 3);
  cursorY += 14;
  for (const line of descLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 38;
  }

  // 7. XP Earned & Unlock Date Stat Strip
  const stripY = Math.max(cursorY + 34, 985);
  const stripW = cardW - 144;
  const stripX = (width - stripW) / 2;
  const stripH = 112;

  drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 20);
  ctx.fillStyle = p.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  // Vertical divider
  ctx.beginPath();
  ctx.moveTo(width / 2, stripY + 22);
  ctx.lineTo(width / 2, stripY + stripH - 22);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  // Left: XP Earned
  ctx.textAlign = 'center';
  ctx.fillStyle = p.textMuted;
  ctx.font = `700 17px ${monoFont}`;
  ctx.fillText('XP EARNED', stripX + stripW * 0.25, stripY + 40);
  ctx.fillStyle = p.accent;
  ctx.font = `700 36px ${monoFont}`;
  ctx.fillText(`+${xpReward.toLocaleString()} XP`, stripX + stripW * 0.25, stripY + 86);

  // Right: Unlocked Date
  ctx.fillStyle = p.textMuted;
  ctx.font = `700 17px ${monoFont}`;
  ctx.fillText('UNLOCKED ON', stripX + stripW * 0.75, stripY + 40);
  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 30px ${monoFont}`;
  ctx.fillText(unlockedDate, stripX + stripW * 0.75, stripY + 84);

  // 8. Clean MY ERA Watermark Footer
  const footerY = cardY + cardH - 72;
  ctx.beginPath();
  ctx.moveTo(cardX + 72, footerY - 38);
  ctx.lineTo(cardX + cardW - 72, footerY - 38);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = p.textPrimary;
  ctx.font = `800 28px ${displayFont}`;
  ctx.fillText('MY ERA', cardX + 72, footerY + 6);

  ctx.fillStyle = p.textMuted;
  ctx.font = `500 18px ${bodyFont}`;
  ctx.fillText(
    ownerName ? `Earned by ${ownerName}` : 'Personal Life Operating System',
    cardX + 72,
    footerY + 34
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = p.accent;
  ctx.font = `700 20px ${monoFont}`;
  ctx.fillText(theme.name, cardX + cardW - 72, footerY + 6);
  ctx.fillStyle = p.textMuted;
  ctx.font = `500 17px ${bodyFont}`;
  ctx.fillText('Every Moment. Every Goal. Every Version of You.', cardX + cardW - 72, footerY + 34);

  const filename = `MY-ERA-${slug}.png`;
  triggerCanvasPngDownload(canvas, filename);
  return filename;
}

export interface AchievementSummaryPosterParams {
  theme: ThemeConfig;
  year: number;
  level: number;
  levelTitle: string;
  totalXp: number;
  ownerName?: string;
  unlockedThemeBadges: Array<{
    slotIndex: number;
    title: string;
    xpReward: number;
    unlockedDate: string;
  }>;
  totalThemeBadges: number;
  unlockedDailyDays: number[];
  hallOfErasYears: Array<{
    year: number;
    activeDays: number;
    earnedBadgeCount: number;
  }>;
}

/**
 * Renders a crisp high-resolution Full Achievement Summary poster PNG containing
 * the user's progress stats, unlocked theme badges artwork grid, recent daily badges,
 * Hall of Eras summary, and MY ERA watermark footer.
 */
export async function downloadAchievementSummaryPosterPng(
  params: AchievementSummaryPosterParams
): Promise<string> {
  const {
    theme,
    year,
    level,
    levelTitle,
    totalXp,
    ownerName,
    unlockedThemeBadges,
    totalThemeBadges,
    unlockedDailyDays,
    hallOfErasYears,
  } = params;

  const cols = 4;
  const badgeRows = Math.max(1, Math.ceil(unlockedThemeBadges.length / cols));
  const showDailyStrip = unlockedDailyDays.length > 0;
  const width = 1440;
  const headerBlockH = 380;
  const badgeTileH = 225;
  const badgeGridH = unlockedThemeBadges.length > 0 ? badgeRows * badgeTileH + 80 : 180;
  const dailyStripH = showDailyStrip ? 210 : 0;
  const footerH = 130;
  const height = Math.max(1120, headerBlockH + badgeGridH + dailyStripH + footerH + 120);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const p = theme.palette;
  const displayFont = theme.fonts.display || 'Georgia, serif';
  const bodyFont = theme.fonts.body || 'Inter, system-ui, sans-serif';
  const monoFont = theme.fonts.mono || 'monospace';

  // Backdrop
  ctx.fillStyle = p.canvas;
  ctx.fillRect(0, 0, width, height);

  // Subtle dot grid
  ctx.fillStyle = p.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.035)';
  for (let gx = 40; gx < width; gx += 40) {
    for (let gy = 40; gy < height; gy += 40) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer Poster Surface
  const pad = 56;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  ctx.shadowColor = p.isDark ? 'rgba(0,0,0,0.48)' : 'rgba(15,23,42,0.12)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = p.surface;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.lineWidth = 3;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  // Accent bar
  drawRoundedRect(ctx, cardX + 64, cardY + 28, 220, 7, 4);
  ctx.fillStyle = p.accent;
  ctx.fill();

  // Header text
  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent;
  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillText(
    `${theme.name.toUpperCase()}  ·  ${year} ACHIEVEMENT SHOWCASE`,
    cardX + 64,
    cardY + 86
  );

  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 54px ${displayFont}`;
  ctx.fillText(
    ownerName ? `${ownerName}’s Hall of Eras` : 'MY ERA · Hall of Eras',
    cardX + 64,
    cardY + 148
  );

  ctx.fillStyle = p.textSecondary;
  ctx.font = `500 23px ${bodyFont}`;
  ctx.fillText(
    `Level ${level} — ${levelTitle}  ·  ${totalXp.toLocaleString()} Permanent Life XP`,
    cardX + 64,
    cardY + 188
  );

  // 4 Stat Cards
  const stats = [
    {
      label: 'THEME BADGES',
      value: `${unlockedThemeBadges.length} / ${totalThemeBadges}`,
    },
    {
      label: `${year} DAILY BADGES`,
      value: `${unlockedDailyDays.length} / 366`,
    },
    {
      label: 'TOTAL LIFE XP',
      value: `${totalXp.toLocaleString()} XP`,
    },
    {
      label: 'ERAS ARCHIVED',
      value: `${Math.max(1, hallOfErasYears.length)} ${hallOfErasYears.length === 1 ? 'Year' : 'Years'}`,
    },
  ];

  const statGap = 22;
  const statW = (cardW - 128 - statGap * 3) / 4;
  const statY = cardY + 226;
  const statH = 104;

  stats.forEach((st, idx) => {
    const sx = cardX + 64 + idx * (statW + statGap);
    drawRoundedRect(ctx, sx, statY, statW, statH, 18);
    ctx.fillStyle = p.surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.border;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = p.textMuted;
    ctx.font = `700 15px ${monoFont}`;
    ctx.fillText(st.label, sx + 22, statY + 38);

    ctx.fillStyle = idx === 2 ? p.accent : p.textPrimary;
    ctx.font = `700 30px ${monoFont}`;
    ctx.fillText(st.value, sx + 22, statY + 80);
  });

  // Section 1: Unlocked Theme Achievement Badges
  let yCursor = statY + statH + 54;
  ctx.textAlign = 'left';
  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 28px ${displayFont}`;
  ctx.fillText(
    `Unlocked ${theme.name} Badges (${unlockedThemeBadges.length})`,
    cardX + 64,
    yCursor
  );
  yCursor += 26;

  if (unlockedThemeBadges.length === 0) {
    drawRoundedRect(ctx, cardX + 64, yCursor, cardW - 128, 120, 20);
    ctx.fillStyle = p.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = p.textSecondary;
    ctx.font = `600 22px ${bodyFont}`;
    ctx.fillText(
      'Your trophy shelf is ready — complete quests, habits, or pin dreams to earn your first badge!',
      width / 2,
      yCursor + 68
    );
    yCursor += 150;
  } else {
    // Load all unlocked badge images concurrently
    const loadedImgs = await Promise.all(
      unlockedThemeBadges.map(async (b) => {
        const url = await extractThemeBadgeUrl(theme.id, b.slotIndex);
        return loadImage(url);
      })
    );

    const tileGap = 20;
    const tileW = (cardW - 128 - tileGap * (cols - 1)) / cols;
    const tileH = badgeTileH - 18;

    unlockedThemeBadges.forEach((b, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const tx = cardX + 64 + col * (tileW + tileGap);
      const ty = yCursor + row * badgeTileH;

      drawRoundedRect(ctx, tx, ty, tileW, tileH, 20);
      ctx.fillStyle = p.surfaceAlt;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.borderStrong;
      ctx.stroke();

      const img = loadedImgs[i];
      if (img) {
        const iconSize = 104;
        ctx.drawImage(img, tx + (tileW - iconSize) / 2, ty + 16, iconSize, iconSize);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = p.textPrimary;
      ctx.font = `700 19px ${bodyFont}`;
      const shortTitle = b.title.length > 23 ? `${b.title.slice(0, 21)}…` : b.title;
      ctx.fillText(shortTitle, tx + tileW / 2, ty + 148);

      ctx.fillStyle = p.accent;
      ctx.font = `700 16px ${monoFont}`;
      ctx.fillText(`+${b.xpReward.toLocaleString()} XP`, tx + tileW / 2, ty + 176);

      ctx.fillStyle = p.textMuted;
      ctx.font = `500 13px ${monoFont}`;
      ctx.fillText(b.unlockedDate, tx + tileW / 2, ty + 196);
    });

    yCursor += badgeRows * badgeTileH + 22;
  }

  // Section 2: Recent Daily Calendar Badges Strip
  if (showDailyStrip) {
    ctx.textAlign = 'left';
    ctx.fillStyle = p.textPrimary;
    ctx.font = `700 24px ${displayFont}`;
    ctx.fillText(
      `366-Day Calendar Highlights (${unlockedDailyDays.length} days unlocked in ${year})`,
      cardX + 64,
      yCursor + 12
    );

    const recentDays = unlockedDailyDays.slice(-12);
    const dailyImgs = await Promise.all(
      recentDays.map(async (doy) => {
        const url = await extractDailyBadgeUrl(doy);
        return loadImage(url);
      })
    );

    const stripTop = yCursor + 34;
    const itemW = Math.floor((cardW - 128 - 11 * 12) / 12);
    recentDays.forEach((doy, i) => {
      const ix = cardX + 64 + i * (itemW + 12);
      drawRoundedRect(ctx, ix, stripTop, itemW, 118, 14);
      ctx.fillStyle = p.surfaceAlt;
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.stroke();

      const img = dailyImgs[i];
      if (img) {
        const sz = Math.min(68, itemW - 14);
        ctx.drawImage(img, ix + (itemW - sz) / 2, stripTop + 10, sz, sz);
      }

      const lookup = getDailyBadgeLookup(doy);
      ctx.textAlign = 'center';
      ctx.fillStyle = p.textPrimary;
      ctx.font = `700 13px ${monoFont}`;
      ctx.fillText(`Day ${doy}`, ix + itemW / 2, stripTop + 94);
      ctx.fillStyle = p.textMuted;
      ctx.font = `500 11px ${bodyFont}`;
      ctx.fillText(`${lookup.monthName.slice(0, 3)} ${lookup.dayOfMonth}`, ix + itemW / 2, stripTop + 110);
    });
  }

  // Footer Watermark
  const footerY = cardY + cardH - 58;
  ctx.beginPath();
  ctx.moveTo(cardX + 64, footerY - 38);
  ctx.lineTo(cardX + cardW - 64, footerY - 38);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = p.textPrimary;
  ctx.font = `800 28px ${displayFont}`;
  ctx.fillText('MY ERA', cardX + 64, footerY + 4);

  ctx.fillStyle = p.textMuted;
  ctx.font = `500 17px ${bodyFont}`;
  ctx.fillText('Every Moment. Every Goal. Every Version of You.', cardX + 64, footerY + 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = p.accent;
  ctx.font = `700 19px ${monoFont}`;
  ctx.fillText(
    `${theme.name} · Generated ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`,
    cardX + cardW - 64,
    footerY + 4
  );

  const filename = `MY-ERA-Achievement-Summary-${year}.png`;
  triggerCanvasPngDownload(canvas, filename);
  return filename;
}
