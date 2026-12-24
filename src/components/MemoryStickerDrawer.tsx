import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Heart,
  ImagePlus,
  Loader2,
  Palette,
  Pencil,
  Scissors,
  Search,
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
import { OFFICIAL_ENAMEL_BADGES, PremiumBadge } from './PremiumBadge';
import {
  ALL_THEME_STICKERS,
  DieCutSticker,
  THEME_STICKERS_BY_UNIVERSE,
  UNIVERSE_DISPLAY_ORDER,
} from './visionBoardStickers';
import {
  ALL_EMOTION_STICKERS,
  ALL_SHEET_STICKERS,
  EMOTION_STICKERS_BY_UNIVERSE,
  MEMORY_STICKERS_BY_UNIVERSE,
  SHEET_STICKERS_BY_UNIVERSE,
  prewarmEmotionStickers,
  prewarmMemoryStickers,
  prewarmSheetStickers,
  type EmotionSheetStickerDef,
  type EmotionStickerCategory,
  type MemorySheetStickerDef,
  type MemoryStickerCategory,
  type SheetStickerDef,
} from '../utils/stickerSheetSlicer';
import { SheetStickerImage } from './SheetStickerImage';
import { MemoryStickerImage } from './MemoryStickerImage';
import { EmotionStickerImage } from './EmotionStickerImage';
import { CustomStickerCreatorModal } from './CustomStickerCreatorModal';
import {
  renderPhotoToDieCutDataUrl,
  renderSubjectCutoutSticker,
} from '../utils/customStickerCutout';

type DrawerTab = 'stickers' | 'emotions' | 'badges' | 'emoji' | 'custom';

const EMOTION_CATEGORY_TABS: Array<{ id: EmotionStickerCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'emotions', label: 'Emotions & Moods' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'life', label: 'Life & Activities' },
  { id: 'banners', label: 'Banners & Accents' },
];

const MEMORY_CATEGORY_TABS: Array<{ id: MemoryStickerCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'moods', label: 'Moods' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'banners', label: 'Banners' },
];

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

const ALL_MEMORY_STICKERS: MemorySheetStickerDef[] = Object.values(
  MEMORY_STICKERS_BY_UNIVERSE
).flat();

export interface MemoryStickerDrawerProps {
  open: boolean;
  activeUniverseId: UniverseId;
  customStickers: CustomStickerAsset[];
  cardClass?: string;
  onClose: () => void;
  onAddMemorySticker: (def: MemorySheetStickerDef) => void;
  onAddEmotionSticker: (def: EmotionSheetStickerDef) => void;
  onAddVisionSheetSticker: (def: SheetStickerDef) => void;
  onAddClassicThemeSticker: (stickerId: string, themeId: UniverseId) => void;
  onAddBadge: (badgeUniverseId: UniverseId) => void;
  onAddEmojiSticker: (emoji: string, withBacking: boolean) => void;
  onCreateCustomSticker: (asset: CustomStickerAsset, dropImmediately?: boolean) => void;
  onReuseCustomSticker: (asset: CustomStickerAsset) => void;
  onDeleteCustomSticker: (assetId: string) => void;
}

export const MemoryStickerDrawer: React.FC<MemoryStickerDrawerProps> = ({
  open,
  activeUniverseId,
  customStickers,
  cardClass = '',
  onClose,
  onAddMemorySticker,
  onAddEmotionSticker,
  onAddVisionSheetSticker,
  onAddClassicThemeSticker,
  onAddBadge,
  onAddEmojiSticker,
  onCreateCustomSticker,
  onReuseCustomSticker,
  onDeleteCustomSticker,
}) => {
  const [tab, setTab] = useState<DrawerTab>('stickers');
  const [browseUniverse, setBrowseUniverse] = useState<UniverseId | 'all'>(activeUniverseId);
  const [memoryCategory, setMemoryCategory] = useState<MemoryStickerCategory | 'all'>('all');
  const [emotionCategory, setEmotionCategory] = useState<EmotionStickerCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [creatorOpen, setCreatorOpen] = useState(false);

  // Emoji creator state
  const [emojiInput, setEmojiInput] = useState('');
  const [emojiBacking, setEmojiBacking] = useState(true);

  // Photo -> Custom Sticker Studio state
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [cutoutMode, setCutoutMode] = useState<StickerCutoutMode>('keep-bg');
  const [customShape, setCustomShape] = useState<DieCutShape>('circle');
  const [customLabel, setCustomLabel] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [processingCutout, setProcessingCutout] = useState(false);
  const [cutoutStatus, setCutoutStatus] = useState('');
  const [cutoutNote, setCutoutNote] = useState('');
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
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

  // Prewarm visible exact illustrated + memory + emotion sheet stickers whenever panel opens or universe changes
  useEffect(() => {
    if (!open) return;
    if (tab === 'stickers') {
      const targetUniverse = browseUniverse === 'all' ? activeUniverseId : browseUniverse;
      const visionIds = (SHEET_STICKERS_BY_UNIVERSE[targetUniverse] || []).map((s) => s.id);
      prewarmSheetStickers(visionIds);
      prewarmMemoryStickers(targetUniverse, 80);
    } else if (tab === 'emotions') {
      const target =
        browseUniverse === 'all'
          ? EMOTION_STICKERS_BY_UNIVERSE[activeUniverseId]
            ? activeUniverseId
            : 'pastel-scrapbook'
          : EMOTION_STICKERS_BY_UNIVERSE[browseUniverse]
            ? browseUniverse
            : 'pastel-scrapbook';
      prewarmEmotionStickers(target, 90);
    }
  }, [open, tab, browseUniverse, activeUniverseId]);

  // Generate Photo -> Sticker live preview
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
          if (!cancelled) setCustomError('Could not process that image. Please try another photo.');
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
        setCutoutNote('Background removal unavailable offline — using clean shaped die-cut instead.');
      }
      return;
    }

    setProcessingCutout(true);
    setCutoutStatus('Preparing subject cutout...');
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
          setCustomError('Could not process that image. Try Keep Background mode.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceImg, cutoutMode, customShape]);

  // 1. Filtered Vision Board Illustrated Die-Cut Stickers (sheet-1 & sheet-2)
  const filteredVisionSheetStickers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool =
      q.length > 0
        ? ALL_SHEET_STICKERS
        : browseUniverse === 'all'
          ? ALL_SHEET_STICKERS
          : SHEET_STICKERS_BY_UNIVERSE[browseUniverse] || [];

    if (!q) return pool;
    return pool.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.universeId.replace(/-/g, ' ').includes(q) ||
        (s.writable && 'writable note polaroid caption write'.includes(q))
    );
  }, [browseUniverse, searchQuery]);

  // 2. Filtered EXISTING Memory Scrapbook Stickers (all 665+ preserved!)
  const filteredMemoryStickers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let pool =
      q.length > 0
        ? ALL_MEMORY_STICKERS
        : browseUniverse === 'all'
          ? ALL_MEMORY_STICKERS
          : MEMORY_STICKERS_BY_UNIVERSE[browseUniverse] || [];

    if (memoryCategory !== 'all') {
      pool = pool.filter((s) => s.category === memoryCategory);
    }

    if (!q) return pool;
    return pool.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.universeId.replace(/-/g, ' ').includes(q)
    );
  }, [browseUniverse, memoryCategory, searchQuery]);

  // 3. Filtered Classic Theme Label Stickers (all 350+ preserved!)
  const filteredClassicStickers = useMemo(() => {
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

  // 4. Filtered Ultimate Emotion & Life Memory Stickers (exact pixel-perfect art!)
  const filteredEmotionStickers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let pool: EmotionSheetStickerDef[];
    if (q.length > 0 || browseUniverse === 'all') {
      pool = ALL_EMOTION_STICKERS;
    } else {
      const byTheme = EMOTION_STICKERS_BY_UNIVERSE[browseUniverse];
      pool = byTheme && byTheme.length > 0 ? byTheme : ALL_EMOTION_STICKERS;
    }

    if (emotionCategory !== 'all') {
      pool = pool.filter((s) => s.category === emotionCategory);
    }

    if (!q) return pool;
    return pool.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.universeId.replace(/-/g, ' ').includes(q)
    );
  }, [browseUniverse, emotionCategory, searchQuery]);

  const orderedBadges = useMemo(() => {
    return [...OFFICIAL_ENAMEL_BADGES].sort((a, b) => {
      if (a.universeId === activeUniverseId) return -1;
      if (b.universeId === activeUniverseId) return 1;
      return 0;
    });
  }, [activeUniverseId]);

  if (!open) return null;

  const totalStickerCount =
    ALL_SHEET_STICKERS.length + ALL_MEMORY_STICKERS.length + ALL_THEME_STICKERS.length;

  const handlePhotoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCustomError('');
    setCutoutNote('');
    subjectCacheRef.current = null;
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
    if (!sourceImg || creatingCustom || processingCutout) return;
    setCreatingCustom(true);
    setCustomError('');
    try {
      const dataUrl =
        previewDataUrl || (await renderPhotoToDieCutDataUrl(sourceImg, customShape));
      const asset: CustomStickerAsset = {
        id: `mem_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        label: customLabel.trim() || 'My Sticker',
        shape: customShape,
        cutoutMode,
        dataUrl,
        createdAt: Date.now(),
      };
      onCreateCustomSticker(asset);
      setSourceImg(null);
      subjectCacheRef.current = null;
      setPreviewDataUrl('');
      setCustomLabel('');
      setCutoutNote('');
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
        color: 'var(--era-text-primary)',
        border: '1.5px solid var(--era-border-strong)',
        borderRadius: 'var(--era-radius-card)',
        boxShadow: 'var(--era-card-shadow)',
      }}
    >
      {/* Hidden shared photo upload input */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileSelected}
        className="hidden"
      />

      {/* Top Studio Header — Exact Match to Reference Image 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sticker className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
          <div>
            <h2 className="text-sm sm:text-base font-bold era-display">
              Stickers &amp; Enamel Badges Studio
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
              Click any sticker or badge to drop it onto your Memories Board. Writable Polaroids &amp; notes support custom text!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-accent)',
              border: '1.5px solid var(--era-accent)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Palette className="w-3.5 h-3.5" />
            Create Your Own Sticker
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('custom');
              uploadInputRef.current?.click();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90"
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
            aria-label="Close Stickers & Enamel Badges Studio"
            className="p-1.5 rounded-lg transition-opacity hover:opacity-80"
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
      <div
        className="flex flex-wrap items-center gap-1.5 border-b pb-3"
        style={{ borderColor: 'var(--era-border)' }}
      >
        {(
          [
            { id: 'stickers', label: `Theme Stickers (${totalStickerCount})`, icon: Sparkles },
            { id: 'emotions', label: `Emotions & Life (${ALL_EMOTION_STICKERS.length})`, icon: Heart },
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

      {/* TAB 1: MERGED THEME STICKERS (VISION ILLUSTRATED + EXISTING MEMORY SCRAPBOOK + CLASSIC) */}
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
                placeholder="Search stickers (polaroid, pow, croissant, cat, memories...)"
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

            {/* Horizontal Scrollable Theme Filter Pills */}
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
                      backgroundColor: selected
                        ? 'var(--era-accent-soft)'
                        : 'var(--era-surface-alt)',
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

          {/* Scrollable Merged Sticker Vault */}
          <div
            className="max-h-96 overflow-y-auto pr-1.5 space-y-5 p-2.5 rounded-xl"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            {/* Section 1: Illustrated Die-Cut Stickers (Vision Board Official Sheet Art) */}
            {filteredVisionSheetStickers.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    Illustrated Die-Cut Stickers ({filteredVisionSheetStickers.length})
                  </p>
                  <span
                    className="inline-flex items-center gap-1 text-[10px]"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    <Pencil className="w-2.5 h-2.5" /> = writable caption
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2">
                  {filteredVisionSheetStickers.map((stk) => (
                    <button
                      key={stk.id}
                      type="button"
                      onClick={() => onAddVisionSheetSticker(stk)}
                      title={
                        stk.writable
                          ? `Drop "${stk.label}" (double-click on board to write a custom note!)`
                          : `Drop "${stk.label}" onto board`
                      }
                      className="group relative flex flex-col items-center justify-center p-2 rounded-lg transition-transform hover:-translate-y-0.5 hover:scale-105"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      {stk.writable && (
                        <span
                          className="absolute top-1 right-1 p-0.5 rounded"
                          title="Writable sticker — add custom text on board"
                          style={{
                            backgroundColor: 'var(--era-accent-soft)',
                            color: 'var(--era-accent)',
                          }}
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <div className="h-14 flex items-center justify-center">
                        <SheetStickerImage stickerId={stk.id} size={52} />
                      </div>
                      <span
                        className="mt-1 text-[10px] font-semibold text-center leading-tight line-clamp-1 w-full"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {stk.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Section 2: Existing Memory Scrapbook Stickers (100% Preserved — All 665+ Across 10 Themes!) */}
            {(filteredMemoryStickers.length > 0 || memoryCategory !== 'all') && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    Memory Scrapbook Stickers ({filteredMemoryStickers.length})
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    {MEMORY_CATEGORY_TABS.map((cat) => {
                      const active = memoryCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setMemoryCategory(cat.id)}
                          className="px-2 py-0.5 text-[10px] font-semibold transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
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
                {filteredMemoryStickers.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2">
                    {filteredMemoryStickers.map((def) => (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => onAddMemorySticker(def)}
                        title={`Drop "${def.label}" onto Memories board`}
                        className="group flex flex-col items-center justify-center p-2 rounded-lg transition-transform hover:-translate-y-0.5 hover:scale-105"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        <div className="h-14 w-full flex items-center justify-center">
                          <MemoryStickerImage
                            stickerId={def.id}
                            className="w-13 h-13 max-w-[54px] max-h-[54px]"
                          />
                        </div>
                        <span
                          className="mt-1 text-[10px] font-semibold text-center leading-tight line-clamp-1 w-full"
                          style={{ color: 'var(--era-text-secondary)' }}
                        >
                          {def.label}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] px-1 py-2" style={{ color: 'var(--era-text-muted)' }}>
                    No Memory Scrapbook stickers in this category filter. Try switching to All.
                  </p>
                )}
              </div>
            )}

            {/* Section 3: Classic Theme Label Stickers (100% Preserved!) */}
            {filteredClassicStickers.length > 0 && (
              <div className="space-y-2">
                <p
                  className="text-[10px] font-bold uppercase tracking-wider px-1"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  Classic Theme Collection ({filteredClassicStickers.length})
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2">
                  {filteredClassicStickers.map((stk) => (
                    <button
                      key={stk.id}
                      type="button"
                      onClick={() => onAddClassicThemeSticker(stk.id, stk.universeId)}
                      title={`Drop "${stk.label}" onto board`}
                      className="group flex flex-col items-center justify-center p-2 rounded-lg transition-transform hover:-translate-y-0.5 hover:scale-105"
                      style={{
                        backgroundColor: stk.featured ? 'var(--era-surface)' : 'transparent',
                        border: stk.featured
                          ? '1px solid var(--era-border-strong)'
                          : '1px solid transparent',
                      }}
                    >
                      <DieCutSticker stickerId={stk.id} size={54} />
                      <span
                        className="mt-1 text-[10px] font-semibold text-center leading-tight line-clamp-1 w-full"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {stk.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredVisionSheetStickers.length === 0 &&
              filteredMemoryStickers.length === 0 &&
              filteredClassicStickers.length === 0 && (
                <div
                  className="py-8 text-center text-xs"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  No stickers match “{searchQuery}”. Try another keyword or switch to Emoji Sticker!
                </div>
              )}
          </div>
        </div>
      )}

      {/* TAB 1B: ULTIMATE EMOTION & LIFE MEMORY STICKERS (EXACT PIXEL-PERFECT SHEETS) */}
      {tab === 'emotions' && (
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search moods, milestones, life (joy, study, grateful, banner...)"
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

            {/* Theme Switcher */}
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
                All Themes
              </button>
              {UNIVERSE_DISPLAY_ORDER.filter(
                (u) => u.id !== activeUniverseId && Boolean(EMOTION_STICKERS_BY_UNIVERSE[u.id]?.length)
              ).map((u) => {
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
                      backgroundColor: selected
                        ? 'var(--era-accent-soft)'
                        : 'var(--era-surface-alt)',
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

          {/* 4 Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EMOTION_CATEGORY_TABS.map((cat) => {
              const active = emotionCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEmotionCategory(cat.id)}
                  className="px-2.5 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                    color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
            <span className="ml-auto text-[11px] font-semibold" style={{ color: 'var(--era-text-muted)' }}>
              {filteredEmotionStickers.length} stickers
            </span>
          </div>

          {/* Sticker Grid */}
          <div
            className="max-h-96 overflow-y-auto pr-1.5 p-2.5 rounded-xl"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            {filteredEmotionStickers.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2">
                {filteredEmotionStickers.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => onAddEmotionSticker(def)}
                    title={`Drop "${def.label}" onto Memories board`}
                    className="group flex flex-col items-center justify-center p-2 rounded-lg transition-transform hover:-translate-y-0.5 hover:scale-105"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    <div className="h-14 w-full flex items-center justify-center">
                      <EmotionStickerImage
                        stickerId={def.id}
                        className="w-14 h-14 max-w-[56px] max-h-[56px]"
                      />
                    </div>
                    <span
                      className="mt-1 text-[10px] font-semibold text-center leading-tight line-clamp-1 w-full"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      {def.label}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--era-text-muted)' }}>
                No emotion or life stickers match “{searchQuery}”.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OFFICIAL ENAMEL BADGES (10) */}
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
                  border: isCurrent
                    ? '1.5px solid var(--era-accent)'
                    : '1px solid var(--era-border)',
                }}
              >
                <PremiumBadge
                  universeId={b.universeId}
                  size={86}
                  className="group-hover:scale-105 transition-transform"
                />
                <p className="mt-2 text-[11px] font-bold leading-tight">{b.title}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                  {b.universeLabel}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 3: EMOJI STICKER */}
      {tab === 'emoji' && (
        <div className="space-y-3">
          <form
            onSubmit={handleSubmitEmoji}
            className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
          >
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

      {/* TAB 4: MY STICKERS (UPLOAD PHOTO -> CREATE STICKER + SAVED TRAY) */}
      {tab === 'custom' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="p-4 rounded-xl space-y-3"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--era-text-secondary)' }}
              >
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

            {sourceImg ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Cutout Mode
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCutoutMode('keep-bg')}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-bold transition-colors"
                      style={{
                        backgroundColor:
                          cutoutMode === 'keep-bg' ? 'var(--era-accent)' : 'var(--era-surface)',
                        color:
                          cutoutMode === 'keep-bg'
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Keep Background
                    </button>
                    <button
                      type="button"
                      onClick={() => setCutoutMode('remove-bg')}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-bold transition-colors"
                      style={{
                        backgroundColor:
                          cutoutMode === 'remove-bg' ? 'var(--era-accent)' : 'var(--era-surface)',
                        color:
                          cutoutMode === 'remove-bg'
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      Subject / Human Only
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div
                    className="w-36 h-36 rounded-xl flex items-center justify-center shrink-0 p-2 relative overflow-hidden"
                    style={{
                      backgroundImage:
                        'repeating-conic-gradient(rgba(128,128,128,0.14) 0% 25%, transparent 0% 50%)',
                      backgroundSize: '14px 14px',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    {processingCutout ? (
                      <div
                        className="flex flex-col items-center justify-center gap-1.5 text-center p-2"
                        style={{ color: 'var(--era-text-primary)' }}
                      >
                        <Loader2
                          className="w-6 h-6 animate-spin"
                          style={{ color: 'var(--era-accent)' }}
                        />
                        <span className="text-[10px] font-semibold leading-tight">
                          {cutoutStatus || 'Removing background...'}
                        </span>
                      </div>
                    ) : previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt="Die-cut sticker preview"
                        className="w-full h-full object-contain"
                      />
                    ) : null}
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    {cutoutMode === 'keep-bg' ? (
                      <div>
                        <p
                          className="text-[10px] font-bold uppercase tracking-wider mb-1"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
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
                    ) : (
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--era-text-secondary)' }}>
                        Removes the background around the person or main subject and adds a crisp
                        white vinyl die-cut border.
                      </p>
                    )}

                    {cutoutNote && (
                      <p className="text-[10px] font-medium" style={{ color: 'var(--era-text-muted)' }}>
                        {cutoutNote}
                      </p>
                    )}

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
                      disabled={creatingCustom || processingCutout || !previewDataUrl}
                      onClick={() => void handleConfirmCreateSticker()}
                      className="w-full py-2 text-xs font-bold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      {processingCutout
                        ? 'Processing Cutout...'
                        : creatingCustom
                          ? 'Creating...'
                          : 'Create & Drop on Board'}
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
                <p className="text-xs font-bold">
                  Upload any photo to turn it into a die-cut sticker
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  Keep Background (5 shapes) OR cut out Subject / Human Only with a white sticker border.
                </p>
              </button>
            )}
          </div>

          <div
            className="p-4 rounded-xl space-y-2.5"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--era-text-secondary)' }}
            >
              My Saved Stickers ({customStickers.length})
            </p>
            {customStickers.length === 0 ? (
              <div
                className="py-10 text-center text-xs"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Your custom photo stickers will be saved here so you can reuse them anytime.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
                {customStickers.map((asset) => {
                  const isConfirming = confirmDeleteId === asset.id;
                  return (
                    <div
                      key={asset.id}
                      className="group relative flex flex-col items-center p-2 rounded-lg"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        border: isConfirming
                          ? '1.5px solid var(--era-danger)'
                          : '1px solid var(--era-border)',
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

                      {isConfirming ? (
                        <div
                          className="absolute inset-0 rounded-lg flex flex-col items-center justify-center gap-1.5 p-1.5 text-center"
                          style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.92)',
                            color: '#F8FAFC',
                          }}
                        >
                          <span className="text-[10px] font-bold">Delete?</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDeleteCustomSticker(asset.id);
                              }}
                              aria-label={`Confirm delete ${asset.label}`}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold"
                              style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                            >
                              <Check className="w-2.5 h-2.5" />
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancel delete"
                              className="px-2 py-0.5 rounded text-[10px] font-semibold"
                              style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#F8FAFC' }}
                            >
                              No
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(asset.id)}
                          aria-label={`Delete ${asset.label}`}
                          title="Delete custom sticker"
                          className="absolute top-1 right-1 p-1 rounded-full opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                          style={{ backgroundColor: 'rgba(220, 38, 38, 0.9)', color: '#FFFFFF' }}
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Sticker Creator Modal (Shapes, Symbols, Colors & Captions) */}
      <CustomStickerCreatorModal
        open={creatorOpen}
        onClose={() => setCreatorOpen(false)}
        onSaveSticker={(asset, dropImmediately) => {
          onCreateCustomSticker(asset, dropImmediately);
          setTab('custom');
        }}
      />
    </div>
  );
};
