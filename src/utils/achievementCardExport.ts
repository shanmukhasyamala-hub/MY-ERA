import type { ThemeConfig } from '../types';
import { extractThemeBadgeUrl } from './badgeSheetSlicer';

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

export function slugifyPart(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'badge'
  );
}

export interface SingleAchievementCardParams {
  badgeSrc: string;
  title: string;
  subtitle?: string;
  requirement: string;
  description: string;
  categoryLabel: string;
  xpReward: number;
  unlockedDate: string;
  theme: ThemeConfig;
  badgeSlug: string;
  ownerName?: string;
}

/**
 * Renders a crisp 2x high-resolution single-image PNG card (1080×1350) using the
 * exact cropped active-theme badge image plus the active theme's background color,
 * borders, and typography. Saves as MY-ERA-<badge-slug>-<theme-slug>.png.
 */
export async function downloadSingleAchievementPng(
  params: SingleAchievementCardParams
): Promise<string> {
  const {
    badgeSrc,
    title,
    subtitle,
    requirement,
    description,
    categoryLabel,
    xpReward,
    unlockedDate,
    theme,
    badgeSlug,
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

  // 1. Active theme canvas backdrop
  ctx.fillStyle = p.canvas;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient halo behind the badge
  const glow = ctx.createRadialGradient(width / 2, 465, 40, width / 2, 465, 430);
  glow.addColorStop(0, p.accentSoft);
  glow.addColorStop(0.55, p.isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric dot pattern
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
  ctx.fillText(categoryLabel.toUpperCase(), width / 2, cardY + 90);

  ctx.fillStyle = p.textMuted;
  ctx.font = `600 18px ${monoFont}`;
  ctx.fillText(`${theme.name.toUpperCase()}  ·  COLLECTIBLE ACHIEVEMENT`, width / 2, cardY + 126);

  // 4. Medallion Showcase Pedestal + Exact Cropped Badge Artwork (Unchanged)
  const centerY = 465;
  const ringR = 204;

  ctx.beginPath();
  ctx.arc(width / 2, centerY, ringR + 18, 0, Math.PI * 2);
  ctx.fillStyle = p.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, centerY, ringR - 6, 0, Math.PI * 2);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  const badgeImg = await loadImage(badgeSrc);
  if (badgeImg) {
    const drawSize = 350;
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
  let cursorY = 746;
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 60;
  }

  if (subtitle) {
    ctx.fillStyle = p.accent;
    ctx.font = `italic 600 26px ${displayFont}`;
    ctx.fillText(`“${subtitle}”`, width / 2, cursorY + 2);
    cursorY += 40;
  }

  // 6. Unlock Requirement Pill + Description
  ctx.fillStyle = p.accent;
  ctx.font = `700 21px ${monoFont}`;
  ctx.fillText(`UNLOCKED: ${requirement}`, width / 2, cursorY + 12);
  cursorY += 50;

  ctx.fillStyle = p.textSecondary;
  ctx.font = `500 24px ${bodyFont}`;
  const descLines = wrapTextLines(ctx, description, cardW - 180, 2);
  for (const line of descLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 36;
  }

  // 7. XP Earned & Unlock Date Stat Strip
  const stripY = Math.max(cursorY + 24, 990);
  const stripW = cardW - 144;
  const stripX = (width - stripW) / 2;
  const stripH = 110;

  drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 20);
  ctx.fillStyle = p.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.borderStrong;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width / 2, stripY + 22);
  ctx.lineTo(width / 2, stripY + stripH - 22);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = p.textMuted;
  ctx.font = `700 17px ${monoFont}`;
  ctx.fillText('XP EARNED', stripX + stripW * 0.25, stripY + 40);
  ctx.fillStyle = p.accent;
  ctx.font = `700 36px ${monoFont}`;
  ctx.fillText(`+${xpReward.toLocaleString()} XP`, stripX + stripW * 0.25, stripY + 85);

  ctx.fillStyle = p.textMuted;
  ctx.font = `700 17px ${monoFont}`;
  ctx.fillText('UNLOCKED ON', stripX + stripW * 0.75, stripY + 40);
  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 30px ${monoFont}`;
  ctx.fillText(unlockedDate, stripX + stripW * 0.75, stripY + 83);

  // 8. Clean MY ERA · <Active Theme Name> Footer
  const footerY = cardY + cardH - 68;
  ctx.beginPath();
  ctx.moveTo(cardX + 72, footerY - 38);
  ctx.lineTo(cardX + cardW - 72, footerY - 38);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = p.border;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = p.textPrimary;
  ctx.font = `800 26px ${displayFont}`;
  ctx.fillText(`MY ERA · ${theme.name}`, cardX + 72, footerY + 6);

  ctx.fillStyle = p.textMuted;
  ctx.font = `500 18px ${bodyFont}`;
  ctx.fillText(
    ownerName ? `Earned by ${ownerName}` : 'Every Moment. Every Goal. Every Version of You.',
    cardX + 72,
    footerY + 34
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = p.accent;
  ctx.font = `700 19px ${monoFont}`;
  ctx.fillText(unlockedDate, cardX + cardW - 72, footerY + 6);

  const themeSlug = slugifyPart(theme.name);
  const filename = `MY-ERA-${slugifyPart(badgeSlug)}-${themeSlug}.png`;
  triggerCanvasPngDownload(canvas, filename);
  return filename;
}

export interface AllEarnedBadgesPosterParams {
  theme: ThemeConfig;
  year: number;
  level: number;
  levelTitle: string;
  totalXp: number;
  ownerName?: string;
  unlockedThemeBadges: Array<{
    slotIndex: number;
    title: string;
    criteria: string;
    xpReward: number;
    unlockedDate: string;
  }>;
  totalThemeBadges: number;
  hallOfErasCount: number;
}

/**
 * Exports a crisp single-page high-resolution PNG poster of all unlocked badges
 * in the active theme using their exact cropped artwork.
 */
export async function downloadAllEarnedBadgesPosterPng(
  params: AllEarnedBadgesPosterParams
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
    hallOfErasCount,
  } = params;

  const cols = 4;
  const badgeRows = Math.max(1, Math.ceil(unlockedThemeBadges.length / cols));
  const width = 1440;
  const headerBlockH = 380;
  const badgeTileH = 240;
  const badgeGridH = unlockedThemeBadges.length > 0 ? badgeRows * badgeTileH + 80 : 190;
  const footerH = 130;
  const height = Math.max(960, headerBlockH + badgeGridH + footerH + 110);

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
    `${theme.name.toUpperCase()}  ·  ${year} EARNED ACHIEVEMENTS`,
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
  const earnedBadgeXp = unlockedThemeBadges.reduce((s, b) => s + b.xpReward, 0);
  const stats = [
    {
      label: 'EARNED BADGES',
      value: `${unlockedThemeBadges.length} / ${totalThemeBadges}`,
    },
    {
      label: 'BADGE XP VALUE',
      value: `${earnedBadgeXp.toLocaleString()} XP`,
    },
    {
      label: 'TOTAL LIFE XP',
      value: `${totalXp.toLocaleString()} XP`,
    },
    {
      label: 'HALL OF ERAS',
      value: `${Math.max(1, hallOfErasCount)} ${hallOfErasCount === 1 ? 'Year' : 'Years'}`,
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

    ctx.fillStyle = idx === 1 || idx === 2 ? p.accent : p.textPrimary;
    ctx.font = `700 30px ${monoFont}`;
    ctx.fillText(st.value, sx + 22, statY + 80);
  });

  // Earned Theme Badges Grid
  let yCursor = statY + statH + 54;
  ctx.textAlign = 'left';
  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 28px ${displayFont}`;
  ctx.fillText(
    `${theme.name} Collectible Badges (${unlockedThemeBadges.length} Earned)`,
    cardX + 64,
    yCursor
  );
  yCursor += 28;

  if (unlockedThemeBadges.length === 0) {
    drawRoundedRect(ctx, cardX + 64, yCursor, cardW - 128, 124, 20);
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
      yCursor + 70
    );
  } else {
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
        const iconSize = 114;
        ctx.drawImage(img, tx + (tileW - iconSize) / 2, ty + 14, iconSize, iconSize);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = p.textPrimary;
      ctx.font = `700 19px ${bodyFont}`;
      const shortTitle = b.title.length > 24 ? `${b.title.slice(0, 22)}…` : b.title;
      ctx.fillText(shortTitle, tx + tileW / 2, ty + 154);

      ctx.fillStyle = p.accent;
      ctx.font = `700 16px ${monoFont}`;
      ctx.fillText(`+${b.xpReward.toLocaleString()} XP`, tx + tileW / 2, ty + 180);

      ctx.fillStyle = p.textMuted;
      ctx.font = `500 13px ${monoFont}`;
      ctx.fillText(b.unlockedDate, tx + tileW / 2, ty + 202);
    });
  }

  // Footer Watermark: MY ERA · <Active Theme Name>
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
  ctx.fillText(`MY ERA · ${theme.name}`, cardX + 64, footerY + 4);

  ctx.fillStyle = p.textMuted;
  ctx.font = `500 17px ${bodyFont}`;
  ctx.fillText('Every Moment. Every Goal. Every Version of You.', cardX + 64, footerY + 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = p.accent;
  ctx.font = `700 19px ${monoFont}`;
  ctx.fillText(
    `Generated ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`,
    cardX + cardW - 64,
    footerY + 4
  );

  const themeSlug = slugifyPart(theme.name);
  const filename = `MY-ERA-all-earned-${themeSlug}-${year}.png`;
  triggerCanvasPngDownload(canvas, filename);
  return filename;
}
