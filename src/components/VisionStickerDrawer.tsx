import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  ImagePlus,
  Search,
  Smile,
  Sparkles,
  Sticker,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UniverseId } from '../types';
import type { CustomStickerAsset, DieCutShape } from '../services/visionBoardStorage';
import { OFFICIAL_ENAMEL_BADGES, PremiumBadge } from './PremiumBadge';
import {
  ALL_THEME_STICKERS,
  DieCutSticker,
  THEME_STICKERS_BY_UNIVERSE,
  UNIVERSE_DISPLAY_ORDER,
} from './visionBoardStickers';

type DrawerTab = 'stickers' | 'badges' | 'emoji' | 'custom';

const DIE_CUT_SHAPES: Array<{ id: DieCutShape; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'scalloped', label: 'Scalloped' },
];

const QUICK_EMOJIS = [
  '✨', '🌟', '💖', '🔥', '🎯', '🚀', '🌸', '🦋', '☕', '🥐',
  '🎸', '🎧', '🏔️', '🧭', '📚', '🎓', '✈️', '🏝️', '🏆', '👑',
  '💪', '🧘', '🎨', '📸', '🌙', '🌈', '🍀', '🎀', '🧀', '🐾',
];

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
    ctx.bezierCurveTo(cx - r * 1.12, cy + r * 0.22, cx - r * 1.05, topY - r * 0.56, cx, topY + r * 0.1);
    ctx.bezierCurveTo(cx + r * 1.05, topY - r * 0.56, cx + r * 1.12, cy + r * 0.22, cx, cy + r * 0.88);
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

/**
 * Renders a user photo into a crisp white-bordered die-cut sticker using HTML5 Canvas
 * and compresses it under ~150 KB (WebP with PNG fallback) for safe Firestore storage.
 */
async function renderPhotoToDieCutDataUrl(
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

  // Compress safely under ~150 KB (~200,000 base64 chars)
  const qualities = [0.86, 0.74, 0.62, 0.5];
  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.startsWith('data:image/webp') && webp.length <= 190000) {
      return webp;
    }
  }

  // Fallback for browsers without WebP canvas encoding: scale down slightly as PNG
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

export interface VisionStickerDrawerProps {
  open: boolean;
  activeUniverseId: UniverseId;
  customStickers: CustomStickerAsset[];
  cardClass: string;
  onClose: () => void;
  onAddThemeSticker: (stickerId: string, themeId: UniverseId) => void;
  onAddBadge: (badgeUniverseId: UniverseId) => void;
  onAddEmojiSticker: (emoji: string, withBacking: boolean) => void;
  onCreateCustomSticker: (asset: CustomStickerAsset) => void;
  onReuseCustomSticker: (asset: CustomStickerAsset) => void;
  onDeleteCustomSticker: (assetId: string) => void;
}

export const VisionStickerDrawer: React.FC<VisionStickerDrawerProps> = ({
  open,
  activeUniverseId,
  customStickers,
  cardClass,
  onClose,
  onAddThemeSticker,
  onAddBadge,
  onAddEmojiSticker,
  onCreateCustomSticker,
  onReuseCustomSticker,
  onDeleteCustomSticker,
}) => {
  const [tab, setTab] = useState<DrawerTab>('stickers');
  const [browseUniverse, setBrowseUniverse] = useState<UniverseId | 'all'>(activeUniverseId);
  const [searchQuery, setSearchQuery] = useState('');

  // Emoji creator state
  const [emojiInput, setEmojiInput] = useState('');
  const [emojiBacking, setEmojiBacking] = useState(true);

  // Photo -> Custom Sticker Studio state
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [customShape, setCustomShape] = useState<DieCutShape>('circle');
  const [customLabel, setCustomLabel] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customError, setCustomError] = useState<string>('');
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Keep browseUniverse synced when active theme changes
  useEffect(() => {
    setBrowseUniverse(activeUniverseId);
  }, [activeUniverseId]);

  // Regenerate live die-cut preview whenever image or shape changes
  useEffect(() => {
    let cancelled = false;
    if (!sourceImg) {
      setPreviewDataUrl('');
      return;
    }
    void renderPhotoToDieCutDataUrl(sourceImg, customShape)
      .then((url) => {
        if (!cancelled) setPreviewDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCustomError('Could not process that image. Please try another photo.');
      });
    return () => {
      cancelled = true;
    };
  }, [sourceImg, customShape]);

  const filteredStickers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool =
      q.length > 0
        ? ALL_THEME_STICKERS
        : browseUniverse === 'all'
          ? ALL_THEME_STICKERS
          : THEME_STICKERS_BY_UNIVERSE[browseUniverse] || [];

    if (!q) return pool;
    return pool.filter(
      (s) => s.label.toLowerCase().includes(q) || s.keywords.includes(q)
    );
  }, [browseUniverse, searchQuery]);

  const orderedBadges = useMemo(() => {
    return [...OFFICIAL_ENAMEL_BADGES].sort((a, b) => {
      if (a.universeId === activeUniverseId) return -1;
      if (b.universeId === activeUniverseId) return 1;
      return 0;
    });
  }, [activeUniverseId]);

  if (!open) return null;

  const handlePhotoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCustomError('');
    setTab('custom');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        if (!customLabel.trim()) {
          setCustomLabel(file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'My Sticker');
        }
      };
      img.onerror = () => setCustomError('Could not load that image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmCreateSticker = async () => {
    if (!sourceImg || creatingCustom) return;
    setCreatingCustom(true);
    setCustomError('');
    try {
      const dataUrl = previewDataUrl || (await renderPhotoToDieCutDataUrl(sourceImg, customShape));
      const asset: CustomStickerAsset = {
        id: `cstk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: customLabel.trim() || 'My Sticker',
        shape: customShape,
        dataUrl,
        createdAt: Date.now(),
      };
      onCreateCustomSticker(asset);
      setSourceImg(null);
      setPreviewDataUrl('');
      setCustomLabel('');
    } catch {
      setCustomError('Could not create sticker. Please try a smaller photo.');
    } finally {
      setCreatingCustom(false);
    }
  };

  const handleSubmitEmoji = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emojiInput.trim();
    if (!cleaned) return;
    onAddEmojiSticker(cleaned.slice(0, 12), emojiBacking);
    setEmojiInput('');
  };

  return (
    <div
      className={`p-4 sm:p-5 space-y-4 ${cardClass}`}
      style={{
        backgroundColor: 'var(--era-surface)',
        border: '1.5px solid var(--era-border-strong)',
        borderRadius: 'var(--era-radius-card)',
        boxShadow: 'var(--era-card-shadow)',
      }}
    >
      {/* Hidden shared upload input so the prominent button works from anywhere in the drawer */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileSelected}
        className="hidden"
      />

      {/* Drawer Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sticker className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
          <div>
            <h2 className="text-sm sm:text-base font-bold era-display">
              Stickers & Enamel Badges Studio
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
              Click any sticker or badge to drop it onto your freeform Vision Board.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('custom');
              uploadInputRef.current?.click();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Photo → Create Sticker
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Stickers & Badges drawer"
            className="p-1.5 rounded-lg"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-muted)',
              border: '1px solid var(--era-border)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b pb-3" style={{ borderColor: 'var(--era-border)' }}>
        {(
          [
            { id: 'stickers', label: `Theme Stickers (${ALL_THEME_STICKERS.length})`, icon: Sparkles },
            { id: 'badges', label: 'Enamel Badges (10)', icon: Award },
            { id: 'emoji', label: 'Emoji Sticker', icon: Smile },
            { id: 'custom', label: `My Stickers (${customStickers.length})`, icon: ImagePlus },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: THEME STICKER LIBRARY (350+ STICKERS) */}
      {tab === 'stickers' && (
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
            {/* Search Box */}
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 350+ stickers (daisy, rocket, pow, vinyl...)"
                className="w-full pl-8 pr-8 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Universe Switcher */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setBrowseUniverse(activeUniverseId);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor:
                    browseUniverse === activeUniverseId && !searchQuery
                      ? 'var(--era-accent-soft)'
                      : 'var(--era-surface-alt)',
                  color:
                    browseUniverse === activeUniverseId && !searchQuery
                      ? 'var(--era-accent)'
                      : 'var(--era-text-secondary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Active Theme
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setBrowseUniverse('all');
                }}
                className="px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor:
                    browseUniverse === 'all' && !searchQuery
                      ? 'var(--era-accent-soft)'
                      : 'var(--era-surface-alt)',
                  color:
                    browseUniverse === 'all' && !searchQuery
                      ? 'var(--era-accent)'
                      : 'var(--era-text-secondary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                All 10
              </button>
              {UNIVERSE_DISPLAY_ORDER.map((u) => {
                if (u.id === activeUniverseId) return null;
                const selected = browseUniverse === u.id && !searchQuery;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setBrowseUniverse(u.id);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: selected ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                      color: selected ? 'var(--era-accent)' : 'var(--era-text-secondary)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {u.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Sticker Grid */}
          <div
            className="max-h-72 overflow-y-auto pr-1 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2.5 p-2 rounded-xl"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            {filteredStickers.map((stk) => (
              <button
                key={stk.id}
                type="button"
                onClick={() => onAddThemeSticker(stk.id, stk.universeId)}
                title={`Drop "${stk.label}" onto board`}
                className="group flex flex-col items-center justify-center p-2 rounded-lg transition-transform hover:-translate-y-0.5 hover:scale-105"
                style={{
                  backgroundColor: stk.featured ? 'var(--era-surface)' : 'transparent',
                  border: stk.featured ? '1px solid var(--era-border-strong)' : '1px solid transparent',
                }}
              >
                <DieCutSticker stickerId={stk.id} size={58} />
                <span
                  className="mt-1 text-[10px] font-semibold text-center leading-tight line-clamp-1 w-full"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  {stk.label}
                </span>
              </button>
            ))}

            {filteredStickers.length === 0 && (
              <div className="col-span-full py-8 text-center text-xs" style={{ color: 'var(--era-text-muted)' }}>
                No stickers match “{searchQuery}”. Try another keyword or switch to Emoji Sticker!
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OFFICIAL ENAMEL ACHIEVEMENT BADGES */}
      {tab === 'badges' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 max-h-80 overflow-y-auto p-1">
          {orderedBadges.map((b) => {
            const isCurrent = b.universeId === activeUniverseId;
            return (
              <button
                key={b.universeId}
                type="button"
                onClick={() => onAddBadge(b.universeId)}
                className="group flex flex-col items-center p-3 rounded-xl text-center transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: isCurrent ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                  border: isCurrent ? '1.5px solid var(--era-accent)' : '1px solid var(--era-border)',
                }}
              >
                <PremiumBadge universeId={b.universeId} size={86} className="group-hover:scale-105 transition-transform" />
                <p className="mt-2 text-[11px] font-bold leading-tight">{b.title}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                  {b.universeLabel}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 3: EMOJI / KEYBOARD STICKER INPUT */}
      {tab === 'emoji' && (
        <div className="space-y-3">
          <form onSubmit={handleSubmitEmoji} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <input
              type="text"
              value={emojiInput}
              onChange={(e) => setEmojiInput(e.target.value)}
              placeholder="Type or paste ANY emoji from your keyboard (e.g. 🦋, 🥂, 🏔️)..."
              className="flex-1 px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <label
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-2"
              style={{ color: 'var(--era-text-secondary)' }}
            >
              <input
                type="checkbox"
                checked={emojiBacking}
                onChange={(e) => setEmojiBacking(e.target.checked)}
              />
              White die-cut border
            </label>
            <button
              type="submit"
              disabled={!emojiInput.trim()}
              className="px-4 py-2 text-xs font-bold disabled:opacity-45 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Drop on Board
            </button>
          </form>

          <div
            className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 p-2.5 rounded-xl"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => onAddEmojiSticker(em, emojiBacking)}
                className="h-10 rounded-lg text-2xl flex items-center justify-center transition-transform hover:scale-115"
                style={{ backgroundColor: 'var(--era-surface)' }}
                title={`Drop ${em} sticker`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: UPLOAD PHOTO -> CREATE CUSTOM STICKER + MY STICKERS LIBRARY */}
      {tab === 'custom' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Custom Photo Die-Cut Creator */}
          <div
            className="p-4 rounded-xl space-y-3"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-secondary)' }}>
                Photo → Die-Cut Sticker Maker
              </p>
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-accent)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Upload className="w-3 h-3" />
                {sourceImg ? 'Choose Another Photo' : 'Select Photo'}
              </button>
            </div>

            {customError && (
              <p className="text-xs font-semibold" style={{ color: 'var(--era-danger)' }}>
                {customError}
              </p>
            )}

            {sourceImg && previewDataUrl ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div
                    className="w-32 h-32 rounded-xl flex items-center justify-center shrink-0 p-2"
                    style={{
                      backgroundImage:
                        'repeating-conic-gradient(rgba(128,128,128,0.14) 0% 25%, transparent 0% 50%)',
                      backgroundSize: '14px 14px',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    <img
                      src={previewDataUrl}
                      alt="Die-cut sticker preview"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--era-text-muted)' }}>
                        Die-Cut Shape
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {DIE_CUT_SHAPES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setCustomShape(s.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold"
                            style={{
                              backgroundColor:
                                customShape === s.id ? 'var(--era-accent)' : 'var(--era-surface)',
                              color:
                                customShape === s.id
                                  ? 'var(--era-accent-text)'
                                  : 'var(--era-text-secondary)',
                              border: '1px solid var(--era-border-strong)',
                              borderRadius: 'var(--era-radius-button)',
                            }}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={32}
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      placeholder="Sticker name (optional)..."
                      className="w-full px-2.5 py-1.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />

                    <button
                      type="button"
                      disabled={creatingCustom}
                      onClick={() => void handleConfirmCreateSticker()}
                      className="w-full py-2 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      {creatingCustom ? 'Creating...' : 'Create & Drop on Board'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="w-full py-7 px-4 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 text-center transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--era-border-strong)',
                  backgroundColor: 'var(--era-surface)',
                }}
              >
                <ImagePlus className="w-7 h-7" style={{ color: 'var(--era-accent)' }} />
                <p className="text-xs font-bold">Upload any photo to turn it into a die-cut sticker</p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  Choose Circle, Heart, Star, Rounded, or Scalloped with a white sticker border.
                </p>
              </button>
            )}
          </div>

          {/* Right: Saved Personal "My Stickers" Collection */}
          <div
            className="p-4 rounded-xl space-y-2.5"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-secondary)' }}>
              My Saved Stickers ({customStickers.length})
            </p>
            {customStickers.length === 0 ? (
              <div className="py-10 text-center text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Your custom photo stickers will be saved here so you can reuse them anytime.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                {customStickers.map((asset) => (
                  <div
                    key={asset.id}
                    className="group relative flex flex-col items-center p-2 rounded-lg"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onReuseCustomSticker(asset)}
                      title={`Drop "${asset.label}" onto board`}
                      className="w-16 h-16 flex items-center justify-center hover:scale-105 transition-transform"
                    >
                      <img
                        src={asset.dataUrl}
                        alt={asset.label}
                        className="w-full h-full object-contain"
                      />
                    </button>
                    <span
                      className="text-[10px] font-semibold truncate w-full text-center mt-1"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      {asset.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomSticker(asset.id)}
                      aria-label={`Delete ${asset.label}`}
                      className="absolute top-1 right-1 p-1 rounded-full opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                      style={{ backgroundColor: 'rgba(220,38,38,0.9)', color: '#FFFFFF' }}
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
