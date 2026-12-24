import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Loader2,
  Scissors,
  Smile,
  Sparkles,
  Sticker,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UniverseId } from '../types';
import type {
  CustomStickerAsset,
  DieCutShape,
  StickerCutoutMode,
} from '../services/visionBoardStorage';
import {
  MEMORY_STICKERS_BY_UNIVERSE,
  MEMORY_STICKER_SHEETS,
  prewarmMemoryStickers,
  type MemorySheetStickerDef,
  type MemoryStickerCategory,
} from '../utils/stickerSheetSlicer';
import { MemoryStickerImage } from './MemoryStickerImage';
import {
  renderPhotoToDieCutDataUrl,
  renderSubjectCutoutSticker,
} from '../utils/customStickerCutout';

type DrawerTab = 'theme' | 'emoji' | 'photo';

const CATEGORY_TABS: Array<{ id: MemoryStickerCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'moods', label: 'Moods' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'banners', label: 'Banners & Labels' },
];

const DIE_CUT_SHAPES: Array<{ id: DieCutShape; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'scalloped', label: 'Scalloped' },
];

const QUICK_EMOJIS = [
  '✨', '💖', '🌸', '☀️', '🌙', '⭐', '🦋', '🍀', '📸', '🎞️',
  '☕', '🥐', '🍰', '🍓', '🍕', '🎵', '🎧', '🎨', '📚', '✈️',
  '🏔️', '🌊', '🌻', '🎀', '💌', '🏆', '🎉', '🔥', '🐾', '🌈',
  '💫', '🧸', '🕯️', '🚲', '🧃', '💌',
];

const UNIVERSE_ORDER: UniverseId[] = [
  'pastel-scrapbook',
  'retro-arcade',
  'space-odyssey',
  'enchanted-studio',
  'comic-heroes',
  'storybook-treehouse',
  'vinyl-shop',
  'parisian-bakery',
  'alpine-chalet',
  'cat-mouse-chase',
];

export interface MemoryStickerDrawerProps {
  open: boolean;
  activeUniverseId: UniverseId;
  customStickers: CustomStickerAsset[];
  onClose: () => void;
  onAddMemorySticker: (def: MemorySheetStickerDef) => void;
  onAddEmojiSticker: (emoji: string, withBacking: boolean) => void;
  onCreateCustomSticker: (asset: CustomStickerAsset) => void;
  onReuseCustomSticker: (asset: CustomStickerAsset) => void;
  onDeleteCustomSticker: (assetId: string) => void;
}

export const MemoryStickerDrawer: React.FC<MemoryStickerDrawerProps> = ({
  open,
  activeUniverseId,
  customStickers,
  onClose,
  onAddMemorySticker,
  onAddEmojiSticker,
  onCreateCustomSticker,
  onReuseCustomSticker,
  onDeleteCustomSticker,
}) => {
  const [tab, setTab] = useState<DrawerTab>('theme');
  const [browseUniverse, setBrowseUniverse] = useState<UniverseId>(activeUniverseId);
  const [category, setCategory] = useState<MemoryStickerCategory | 'all'>('all');

  // Emoji creator state
  const [emojiInput, setEmojiInput] = useState('');
  const [emojiBacking, setEmojiBacking] = useState(true);

  // Photo -> Die-Cut Sticker creator state
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [cutoutMode, setCutoutMode] = useState<StickerCutoutMode>('keep-bg');
  const [customShape, setCustomShape] = useState<DieCutShape>('rounded');
  const [customLabel, setCustomLabel] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [processingCutout, setProcessingCutout] = useState(false);
  const [cutoutStatus, setCutoutStatus] = useState('');
  const [cutoutNote, setCutoutNote] = useState('');
  const [customError, setCustomError] = useState('');
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const subjectCacheRef = useRef<{
    img: HTMLImageElement;
    dataUrl: string;
    usedFallback: boolean;
  } | null>(null);

  useEffect(() => {
    setBrowseUniverse(activeUniverseId);
  }, [activeUniverseId]);

  useEffect(() => {
    if (!open || tab !== 'theme') return;
    prewarmMemoryStickers(browseUniverse, 80);
  }, [open, tab, browseUniverse]);

  // Escape key closes drawer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Generate Photo -> Sticker preview live
  useEffect(() => {
    let cancelled = false;
    if (!sourceImg) {
      setPreviewDataUrl('');
      setProcessingCutout(false);
      setCutoutStatus('');
      setCutoutNote('');
      return;
    }

    setCustomError('');
    setCutoutNote('');

    if (cutoutMode === 'keep-bg') {
      setProcessingCutout(false);
      setCutoutStatus('');
      void renderPhotoToDieCutDataUrl(sourceImg, customShape)
        .then((url) => {
          if (!cancelled) setPreviewDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setCustomError('Could not process that photo. Try another image.');
        });
      return () => {
        cancelled = true;
      };
    }

    if (subjectCacheRef.current && subjectCacheRef.current.img === sourceImg) {
      setPreviewDataUrl(subjectCacheRef.current.dataUrl);
      setProcessingCutout(false);
      setCutoutStatus('');
      if (subjectCacheRef.current.usedFallback) {
        setCutoutNote('Subject cutout fell back to clean shaped die-cut for this photo.');
      }
      return;
    }

    setProcessingCutout(true);
    setCutoutStatus('Cutting out subject...');
    void renderSubjectCutoutSticker(sourceImg, customShape, (msg) => {
      if (!cancelled) setCutoutStatus(msg);
    })
      .then((res) => {
        if (cancelled) return;
        subjectCacheRef.current = {
          img: sourceImg,
          dataUrl: res.dataUrl,
          usedFallback: res.usedFallback,
        };
        setPreviewDataUrl(res.dataUrl);
        setProcessingCutout(false);
        setCutoutStatus('');
        if (res.usedFallback) {
          setCutoutNote('Subject cutout fell back to clean shaped die-cut for this photo.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProcessingCutout(false);
          setCutoutStatus('');
          setCustomError('Could not remove background. Try Keep Background mode.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceImg, cutoutMode, customShape]);

  const sheetStickers = useMemo(() => {
    const all = MEMORY_STICKERS_BY_UNIVERSE[browseUniverse] || [];
    if (category === 'all') return all;
    return all.filter((s) => s.category === category);
  }, [browseUniverse, category]);

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCustomError('');
    subjectCacheRef.current = null;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        if (!customLabel.trim()) {
          setCustomLabel(file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Photo Sticker');
        }
      };
      img.onerror = () => setCustomError('Could not decode that image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomSticker = () => {
    if (!previewDataUrl || creatingCustom || processingCutout) return;
    setCreatingCustom(true);
    try {
      const asset: CustomStickerAsset = {
        id: `mem_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        label: customLabel.trim() || 'Photo Sticker',
        shape: customShape,
        cutoutMode,
        dataUrl: previewDataUrl,
        createdAt: Date.now(),
      };
      onCreateCustomSticker(asset);
      setSourceImg(null);
      setPreviewDataUrl('');
      setCustomLabel('');
      subjectCacheRef.current = null;
    } finally {
      setCreatingCustom(false);
    }
  };

  if (!open) return null;

  const activeSheetMeta = MEMORY_STICKER_SHEETS[browseUniverse];

  return (
    <div
      className="fixed inset-0 z-[65] flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Add Memory Scrapbook Sticker"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] h-full flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--era-surface)',
          color: 'var(--era-text-primary)',
          borderLeft: '2px solid var(--era-border-strong)',
          boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            borderColor: 'var(--era-border)',
          }}
        >
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold era-display flex items-center gap-1.5">
              <Sticker className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
              Memory Sticker Studio
            </h2>
            <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
              Click any sticker to place it on your scrapbook board
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sticker studio"
            className="p-1.5 rounded-lg hover:opacity-80"
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border)',
              color: 'var(--era-text-secondary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Studio Tabs */}
        <div
          className="px-4 py-2.5 border-b grid grid-cols-3 gap-1.5 shrink-0"
          style={{ borderColor: 'var(--era-border)' }}
        >
          {(
            [
              { id: 'theme', label: 'Theme Stickers', icon: Sparkles },
              { id: 'emoji', label: 'Emoji Stickers', icon: Smile },
              { id: 'photo', label: 'Photo → Sticker', icon: Scissors },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-bold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                  color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'theme' && (
            <>
              {/* Theme Sheet Selector (defaults to Active Theme!) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    {activeSheetMeta.title} Sheet ({sheetStickers.length})
                  </span>
                  <select
                    value={browseUniverse}
                    onChange={(e) => {
                      setBrowseUniverse(e.target.value as UniverseId);
                      setCategory('all');
                    }}
                    aria-label="Choose theme sticker sheet"
                    className="px-2 py-1 text-[11px] font-semibold outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    {UNIVERSE_ORDER.map((uid) => (
                      <option key={uid} value={uid}>
                        {MEMORY_STICKER_SHEETS[uid].title}
                        {uid === activeUniverseId ? ' (Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_TABS.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exact Cropped Sticker Grid */}
              <div className="grid grid-cols-4 gap-2.5">
                {sheetStickers.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => onAddMemorySticker(def)}
                    title={`Place ${def.label}`}
                    className="group p-2 flex items-center justify-center aspect-square transition-transform hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <MemoryStickerImage
                      stickerId={def.id}
                      className="w-full h-full max-w-[74px] max-h-[74px]"
                    />
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'emoji' && (
            <div className="space-y-4">
              <div
                className="p-3.5 space-y-3"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Custom Emoji Sticker</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emojiBacking}
                      onChange={(e) => setEmojiBacking(e.target.checked)}
                      style={{ accentColor: 'var(--era-accent)' }}
                    />
                    Die-cut white backing
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={emojiInput}
                    onChange={(e) => setEmojiInput(e.target.value)}
                    placeholder="Type or paste any emoji (e.g. 🧸)"
                    className="flex-1 px-3 py-2 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={!emojiInput.trim()}
                    onClick={() => {
                      if (!emojiInput.trim()) return;
                      onAddEmojiSticker(emojiInput.trim(), emojiBacking);
                      setEmojiInput('');
                    }}
                    className="px-3.5 py-2 text-xs font-bold disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Place
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {QUICK_EMOJIS.map((em, i) => (
                  <button
                    key={`${em}-${i}`}
                    type="button"
                    onClick={() => onAddEmojiSticker(em, emojiBacking)}
                    className="aspect-square flex items-center justify-center text-2xl transition-transform hover:scale-110 active:scale-95"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                    title={`Place ${em} sticker`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'photo' && (
            <div className="space-y-4">
              <div
                className="p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold">Photo → Die-Cut Sticker</p>
                    <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                      Convert any photo into a white-bordered scrapbook cutout
                    </p>
                  </div>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Photo
                  </button>
                </div>

                {sourceImg && (
                  <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
                    {/* Cutout Mode Toggle */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'keep-bg', label: 'Shaped Die-Cut' },
                          { id: 'remove-bg', label: 'Cut Out Subject' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setCutoutMode(m.id)}
                          className="px-2.5 py-1.5 text-[11px] font-bold"
                          style={{
                            backgroundColor:
                              cutoutMode === m.id ? 'var(--era-accent)' : 'var(--era-surface)',
                            color:
                              cutoutMode === m.id
                                ? 'var(--era-accent-text)'
                                : 'var(--era-text-secondary)',
                            border: '1px solid var(--era-border)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {/* Shape Selector */}
                    {cutoutMode === 'keep-bg' && (
                      <div className="flex flex-wrap gap-1.5">
                        {DIE_CUT_SHAPES.map((sh) => (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() => setCustomShape(sh.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold"
                            style={{
                              backgroundColor:
                                customShape === sh.id
                                  ? 'var(--era-accent-soft)'
                                  : 'var(--era-surface)',
                              color:
                                customShape === sh.id
                                  ? 'var(--era-accent)'
                                  : 'var(--era-text-secondary)',
                              border: '1px solid var(--era-border)',
                              borderRadius: 'var(--era-radius-button)',
                            }}
                          >
                            {sh.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Live Preview */}
                    <div
                      className="h-44 flex flex-col items-center justify-center p-3"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        border: '1px dashed var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      {processingCutout ? (
                        <div className="flex flex-col items-center gap-2 text-xs">
                          <Loader2
                            className="w-5 h-5 animate-spin"
                            style={{ color: 'var(--era-accent)' }}
                          />
                          <span style={{ color: 'var(--era-text-muted)' }}>
                            {cutoutStatus || 'Processing sticker...'}
                          </span>
                        </div>
                      ) : previewDataUrl ? (
                        <img
                          src={previewDataUrl}
                          alt="Die-cut sticker preview"
                          className="max-h-36 max-w-full object-contain"
                          style={{
                            filter: 'drop-shadow(0 4px 10px rgba(15, 23, 42, 0.25))',
                          }}
                        />
                      ) : null}
                    </div>

                    {cutoutNote && (
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {cutoutNote}
                      </p>
                    )}
                    {customError && (
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--era-danger)' }}>
                        {customError}
                      </p>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        placeholder="Sticker label..."
                        className="flex-1 px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      />
                      <button
                        type="button"
                        disabled={!previewDataUrl || processingCutout || creatingCustom}
                        onClick={handleSaveCustomSticker}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save &amp; Place
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Saved Custom Stickers Tray */}
              <div className="space-y-2">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  Your Photo Stickers ({customStickers.length})
                </p>
                {customStickers.length === 0 ? (
                  <div
                    className="p-6 text-center space-y-1"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px dashed var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <ImagePlus className="w-5 h-5 mx-auto opacity-55" />
                    <p className="text-xs font-semibold">No custom photo stickers yet</p>
                    <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                      Upload any photo above to cut it into a die-cut sticker!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5">
                    {customStickers.map((asset) => (
                      <div
                        key={asset.id}
                        className="relative group p-2 flex flex-col items-center gap-1"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onReuseCustomSticker(asset)}
                          className="w-full aspect-square flex items-center justify-center transition-transform hover:scale-105"
                          title={`Place ${asset.label}`}
                        >
                          <img
                            src={asset.dataUrl}
                            alt={asset.label}
                            className="max-w-full max-h-full object-contain"
                          />
                        </button>
                        <span className="text-[10px] truncate w-full text-center">
                          {asset.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDeleteId === asset.id) {
                              onDeleteCustomSticker(asset.id);
                              setConfirmDeleteId(null);
                            } else {
                              setConfirmDeleteId(asset.id);
                            }
                          }}
                          aria-label={`Delete ${asset.label}`}
                          className="absolute top-1 right-1 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{
                            backgroundColor:
                              confirmDeleteId === asset.id
                                ? 'var(--era-danger)'
                                : 'var(--era-surface)',
                            color:
                              confirmDeleteId === asset.id ? '#ffffff' : 'var(--era-danger)',
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
