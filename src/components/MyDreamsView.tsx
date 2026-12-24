import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Calendar,
  ChevronDown,
  Download,
  Eraser,
  FileText,
  Film,
  ImageDown,
  ImageOff,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Maximize2,
  Pencil,
  Plus,
  RotateCw,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { uploadUserImage } from '../services/phase4Service';
import {
  computeDefaultDreamLayout,
  deleteCanvasItemFromFirestore,
  deleteCustomStickerFromFirestore,
  deleteDreamLayoutFromFirestore,
  fetchVisionBoardFromFirestore,
  loadVisionBoardLocal,
  saveCanvasItemToFirestore,
  saveCustomStickerToFirestore,
  saveDreamLayoutToFirestore,
  saveVisionBoardLocal,
  type CanvasStickerItem,
  type CaptionFontStyle,
  type CustomStickerAsset,
  type DreamCanvasLayout,
  type VisionBoardCanvasState,
} from '../services/visionBoardStorage';
import type { CheckItem, DreamCategory, UniverseId, UserGoal } from '../types';
import { OFFICIAL_ENAMEL_BADGES, PremiumBadge } from './PremiumBadge';
import {
  TactileVisionCard,
  VISION_CARD_STYLE_OPTIONS,
  VisionBoardSurface,
  type VisionCardStyle,
} from './visionBoardThemes';
import { DieCutSticker, getStickerDef } from './visionBoardStickers';
import { VisionStickerDrawer } from './VisionStickerDrawer';
import { SheetStickerImage } from './SheetStickerImage';
import { EmotionStickerImage } from './EmotionStickerImage';
import {
  getEmotionSheetStickerDef,
  getSheetStickerDef,
  type EmotionSheetStickerDef,
  type SheetStickerDef,
} from '../utils/stickerSheetSlicer';
import {
  deleteSharedCustomStickerFromFirestore,
  fetchSharedCustomStickersFromFirestore,
  loadSharedCustomStickersLocal,
  mergeCustomStickerLists,
  saveSharedCustomStickerToFirestore,
  saveSharedCustomStickersLocal,
} from '../services/customStickersStorage';
import { markPdfTimeCapsuleExported } from '../services/gamificationCatalog';
import {
  BoardFormatToolbar,
  clampUnlimitedScale,
  getBoardFontStyleCss,
  normalizeAngle360,
  type BoardFontStyle,
  type BoardTextFormatProps,
} from './BoardFormatToolbar';
import { BoardVideoCard } from './BoardVideoCard';
import { AddBoardVideoModal } from './AddBoardVideoModal';
import {
  deleteLocalBoardVideoIfIdb,
  type ProcessedBoardVideo,
} from '../services/boardMediaService';
import {
  captureLiveVideoSnapshots,
  isDarkBoardTheme,
  prepareClonedBoardForExport,
  waitForExportFonts,
} from '../utils/boardExportHelper';

interface MyDreamsViewProps {
  cardClass: string;
  buttonClass: string;
}

type PdfPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all';
type VisionExportFormat = 'png' | 'pdf';

type SelectedEntity =
  | { type: 'dream'; id: string }
  | { type: 'item'; id: string }
  | null;

type PendingDeleteTarget =
  | { type: 'dream'; goal: UserGoal }
  | { type: 'item'; item: CanvasStickerItem }
  | null;

const PDF_PERIOD_OPTIONS: Array<{ id: PdfPeriod; label: string; desc: string }> = [
  { id: 'daily', label: 'Daily', desc: 'Today’s focus snapshot' },
  { id: 'weekly', label: 'Weekly', desc: 'This week’s targets' },
  { id: 'monthly', label: 'Monthly', desc: 'This month’s vision' },
  { id: 'yearly', label: 'Yearly', desc: 'Full-year roadmap' },
  { id: 'all', label: 'All Dreams', desc: 'Entire vision board' },
];

const DREAM_CATEGORIES: Array<{ id: DreamCategory | 'all'; label: string; gradient: string }> = [
  { id: 'all', label: 'All Dreams', gradient: 'linear-gradient(135deg, #6366F1, #EC4899)' },
  { id: 'short-term', label: 'Short-Term', gradient: 'linear-gradient(135deg, #06B6D4, #3B82F6)' },
  { id: 'long-term', label: 'Long-Term', gradient: 'linear-gradient(135deg, #8B5CF6, #6366F1)' },
  { id: 'career', label: 'Career', gradient: 'linear-gradient(135deg, #0F172A, #334155)' },
  { id: 'financial', label: 'Financial', gradient: 'linear-gradient(135deg, #059669, #10B981)' },
  {
    id: 'personal-development',
    label: 'Personal Growth',
    gradient: 'linear-gradient(135deg, #F59E0B, #EF4444)',
  },
  { id: 'education', label: 'Education', gradient: 'linear-gradient(135deg, #2563EB, #7C3AED)' },
  { id: 'fitness', label: 'Fitness', gradient: 'linear-gradient(135deg, #EC4899, #F97316)' },
  { id: 'travel', label: 'Travel Bucket List', gradient: 'linear-gradient(135deg, #14B8A6, #0EA5E9)' },
];

const CAPTION_FONTS: Array<{ id: CaptionFontStyle; label: string; family: string; weight?: number }> = [
  { id: 'handwritten', label: 'Handwritten', family: '"Caveat", "Segoe Script", "Comic Sans MS", cursive', weight: 600 },
  { id: 'sans', label: 'Clean Sans', family: 'system-ui, -apple-system, sans-serif', weight: 500 },
  { id: 'bold', label: 'Bold', family: 'system-ui, -apple-system, sans-serif', weight: 800 },
  { id: 'serif', label: 'Serif', family: 'Georgia, "Times New Roman", serif', weight: 600 },
  { id: 'mono', label: 'Typewriter', family: '"Courier New", ui-monospace, monospace', weight: 600 },
];

function getCaptionFontMeta(font?: CaptionFontStyle): { family: string; weight: number } {
  const found = CAPTION_FONTS.find((f) => f.id === font) || CAPTION_FONTS[0];
  return { family: found.family, weight: found.weight ?? 600 };
}

function toBoardFontStyle(font?: CaptionFontStyle): BoardFontStyle {
  if (font === 'sans') return 'sans';
  if (font === 'bold') return 'bold';
  return 'handwritten';
}

function isWritableLabel(label?: string): boolean {
  if (!label) return false;
  return /(polaroid|note|ticket|clipboard|scroll|bubble|cloud|menu|postcard|stamp|tag|journal|sketchbook|storybook|book|envelope|map|doily|letter|pass|frame|card)/i.test(
    label
  );
}

function categoryMeta(cat?: DreamCategory) {
  return (
    DREAM_CATEGORIES.find((c) => c.id === cat) ||
    DREAM_CATEGORIES.find((c) => c.id === 'short-term')!
  );
}

function getIsoWeekInfo(date: Date): { year: number; week: number; start: Date; end: Date } {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diffToMon = (day + 6) % 7;
  const start = new Date(d);
  start.setDate(d.getDate() - diffToMon);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const thursday = new Date(start);
  thursday.setDate(start.getDate() + 3);
  const yearStart = new Date(thursday.getFullYear(), 0, 1);
  const week = Math.ceil((((thursday.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { year: thursday.getFullYear(), week, start, end };
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getThemePdfBgHex(universeId: UniverseId, fallbackHex: string): string {
  switch (universeId) {
    case 'comic-heroes':
      return '#FACC15';
    case 'enchanted-studio':
      return '#BA8B59';
    case 'space-odyssey':
      return '#0D192E';
    case 'retro-arcade':
      return '#0D1528';
    case 'pastel-scrapbook':
      return '#C59A6C';
    case 'cat-mouse-chase':
      return '#F2E2BD';
    case 'alpine-chalet':
      return '#5B3822';
    case 'parisian-bakery':
      return '#EAE3D3';
    case 'vinyl-shop':
      return '#B88450';
    case 'storybook-treehouse':
      return '#D6CEB8';
    default:
      return fallbackHex || '#1E293B';
  }
}

function buildPdfMeta(
  period: PdfPeriod,
  allGoals: UserGoal[],
  categoryLabel: string | null
): {
  goals: UserGoal[];
  title: string;
  subtitle: string;
  filename: string;
} {
  const now = new Date();
  const todayStr = formatYmd(now);
  const monthPrefix = todayStr.slice(0, 7);
  const yearPrefix = todayStr.slice(0, 4);
  const weekInfo = getIsoWeekInfo(now);
  const weekStartStr = formatYmd(weekInfo.start);
  const weekEndStr = formatYmd(weekInfo.end);
  const catSuffix = categoryLabel ? ` · ${categoryLabel}` : '';

  if (period === 'all') {
    return {
      goals: allGoals,
      title: `Vision Board · All Dreams${catSuffix}`,
      subtitle: `${allGoals.length} ${allGoals.length === 1 ? 'dream' : 'dreams'} · Captured ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
      filename: `MY-ERA-Vision-Board-All-Dreams-${todayStr}.pdf`,
    };
  }

  let matched: UserGoal[] = [];
  let label = '';
  let dateRange = '';
  let fileStamp = todayStr;

  if (period === 'daily') {
    label = 'Daily';
    dateRange = now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    fileStamp = todayStr;
    matched = allGoals.filter((g) => g.targetDate === todayStr);
  } else if (period === 'weekly') {
    label = 'Weekly';
    dateRange = `${weekInfo.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekInfo.end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    fileStamp = `${weekInfo.year}-W${String(weekInfo.week).padStart(2, '0')}`;
    matched = allGoals.filter(
      (g) => Boolean(g.targetDate) && g.targetDate >= weekStartStr && g.targetDate <= weekEndStr
    );
  } else if (period === 'monthly') {
    label = 'Monthly';
    dateRange = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    fileStamp = monthPrefix;
    matched = allGoals.filter((g) => Boolean(g.targetDate) && g.targetDate.startsWith(monthPrefix));
  } else {
    label = 'Yearly';
    dateRange = yearPrefix;
    fileStamp = yearPrefix;
    matched = allGoals.filter((g) => Boolean(g.targetDate) && g.targetDate.startsWith(yearPrefix));
  }

  const usedFallback = matched.length === 0 && allGoals.length > 0;
  const finalGoals = usedFallback ? allGoals : matched;

  return {
    goals: finalGoals,
    title: `${label} Vision Board${catSuffix}`,
    subtitle: usedFallback
      ? `${dateRange} · ${finalGoals.length} active ${finalGoals.length === 1 ? 'dream' : 'dreams'} on board`
      : `${dateRange} · ${finalGoals.length} ${finalGoals.length === 1 ? 'dream' : 'dreams'} scheduled`,
    filename: `MY-ERA-Vision-Board-${label}-${fileStamp}.pdf`,
  };
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      'button, input, textarea, select, label, a, form, video, iframe, [data-no-drag="true"]'
    )
  );
}

export const MyDreamsView: React.FC<MyDreamsViewProps> = ({ cardClass, buttonClass }) => {
  const { user, goals, addGoal, editGoal, setGoalProgress, removeGoal } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const darkBoard = isDarkBoardTheme(theme.id);

  const [categoryFilter, setCategoryFilter] = useState<DreamCategory | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [stickerDrawerOpen, setStickerDrawerOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Freeform Canvas State (synced with Firestore users/{uid}/vision/{id} + instant localStorage cache)
  const [canvasState, setCanvasState] = useState<VisionBoardCanvasState>({
    dreamLayouts: {},
    items: [],
    customStickers: [],
  });
  const canvasStateRef = useRef(canvasState);
  canvasStateRef.current = canvasState;

  const [selected, setSelected] = useState<SelectedEntity>(null);
  const [editingCaptionItemId, setEditingCaptionItemId] = useState<string | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(1040);
  const canvasAreaRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DreamCategory>('short-term');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Edit Dream Modal state
  const [editingGoal, setEditingGoal] = useState<UserGoal | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<DreamCategory>('short-term');
  const [editTargetDate, setEditTargetDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editProgress, setEditProgress] = useState(0);
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editCardStyle, setEditCardStyle] = useState<VisionCardStyle>('auto');
  const [editUploading, setEditUploading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete Confirmation Modal state (for dreams, stickers, and badges!)
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);

  // Export dropdown & state (strictly single-page PNG default or single-page custom aspect-ratio PDF)
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<VisionExportFormat>('png');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfRenderState, setPdfRenderState] = useState<{
    goals: UserGoal[];
    title: string;
    subtitle: string;
  } | null>(null);
  const pdfMenuRef = useRef<HTMLDivElement | null>(null);

  // Milestone draft inside expanded card
  const [milestoneDraft, setMilestoneDraft] = useState('');

  // Load freeform board state instantly from localStorage, then merge Firestore users/{uid}/vision
  useEffect(() => {
    if (!user) return;
    const local = loadVisionBoardLocal(user.uid);
    // Migrate legacy v1 card styles seamlessly if present
    try {
      const legacyRaw = window.localStorage.getItem(`my_era_vision_card_styles_v1_${user.uid}`);
      if (legacyRaw) {
        const legacyStyles = JSON.parse(legacyRaw) as Record<string, VisionCardStyle>;
        Object.entries(legacyStyles).forEach(([gId, style], idx) => {
          if (!local.dreamLayouts[gId]) {
            local.dreamLayouts[gId] = { ...computeDefaultDreamLayout(idx, 1020), cardStyle: style };
          } else if (!local.dreamLayouts[gId].cardStyle) {
            local.dreamLayouts[gId].cardStyle = style;
          }
        });
      }
    } catch {
      // ignore
    }
    const sharedLocal = loadSharedCustomStickersLocal(user.uid);
    local.customStickers = mergeCustomStickerLists(local.customStickers, sharedLocal);
    setCanvasState(local);

    let cancelled = false;
    void Promise.all([
      fetchVisionBoardFromFirestore(user.uid),
      fetchSharedCustomStickersFromFirestore(user.uid),
    ]).then(([remote, sharedRemote]) => {
      if (cancelled) return;
      if (!remote && sharedRemote.length === 0) return;
      setCanvasState((prev) => {
        const mergedCustom = mergeCustomStickerLists(
          sharedRemote,
          remote?.customStickers,
          prev.customStickers
        );
        const merged: VisionBoardCanvasState = {
          dreamLayouts: remote ? { ...prev.dreamLayouts, ...remote.dreamLayouts } : prev.dreamLayouts,
          items: remote && remote.items.length > 0 ? remote.items : prev.items,
          customStickers: mergedCustom,
        };
        saveVisionBoardLocal(user.uid, merged);
        saveSharedCustomStickersLocal(user.uid, mergedCustom);
        return merged;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Measure freeform canvas width responsively
  useEffect(() => {
    const el = canvasAreaRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setCanvasWidth(el.clientWidth);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Close dropdown/modals on Escape & outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPdfMenuOpen(false);
        setSelected(null);
        setEditingCaptionItemId(null);
        if (!editSaving) setEditingGoal(null);
        if (!deleting) setPendingDelete(null);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target as Node)) {
        setPdfMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [editSaving, deleting]);

  const updateCanvasAndCache = useCallback(
    (updater: (prev: VisionBoardCanvasState) => VisionBoardCanvasState) => {
      setCanvasState((prev) => {
        const next = updater(prev);
        if (user) saveVisionBoardLocal(user.uid, next);
        return next;
      });
    },
    [user]
  );

  const boardGoals = useMemo(() => {
    return goals
      .filter((g) => (showArchived ? g.status === 'archived' : g.status !== 'archived'))
      .filter((g) => categoryFilter === 'all' || (g.category || 'short-term') === categoryFilter)
      .sort((a, b) => {
        const orderA = a.boardOrder ?? 9999;
        const orderB = b.boardOrder ?? 9999;
        if (orderA !== orderB) return orderA - orderB;
        return 0;
      });
  }, [goals, showArchived, categoryFilter]);

  const displayedGoals = pdfRenderState ? pdfRenderState.goals : boardGoals;

  const getDreamLayout = useCallback(
    (goalId: string, idx: number): DreamCanvasLayout => {
      const existing = canvasState.dreamLayouts[goalId];
      if (existing) return existing;
      return computeDefaultDreamLayout(idx, canvasWidth);
    },
    [canvasState.dreamLayouts, canvasWidth]
  );

  const getMaxZIndex = useCallback((): number => {
    let maxZ = 20;
    Object.values(canvasStateRef.current.dreamLayouts).forEach((l) => {
      if (l.zIndex > maxZ) maxZ = l.zIndex;
    });
    canvasStateRef.current.items.forEach((it) => {
      if (it.zIndex > maxZ) maxZ = it.zIndex;
    });
    return maxZ;
  }, []);

  // Compute dynamic freeform canvas height (uncapped so large scaled cards/videos/text boxes never clip)
  const canvasHeight = useMemo(() => {
    let maxBottom = 660;
    displayedGoals.forEach((g, idx) => {
      const l = getDreamLayout(g.id, idx);
      const scale = l.scale ?? 1;
      const cardEstH = (expandedId === g.id ? 540 : 420) * scale;
      if (l.y + cardEstH > maxBottom) maxBottom = l.y + cardEstH;
    });
    canvasState.items.forEach((it) => {
      const baseH =
        it.kind === 'video'
          ? (it.height || 190) + 56
          : it.kind === 'text-box'
            ? 150
            : 135;
      const itemBottom = it.y + Math.round(baseH * it.scale) + 70;
      if (itemBottom > maxBottom) maxBottom = itemBottom;
    });
    return Math.max(660, Math.ceil(maxBottom + 80));
  }, [displayedGoals, getDreamLayout, expandedId, canvasState.items]);

  /* ==========================================================================
     FREEFORM POINTER DRAG + SMOOTH ROTATE ENGINE
     ========================================================================== */

  const startDragDream = (goalId: string, idx: number, e: React.PointerEvent) => {
    if (exportingPdf || isInteractiveTarget(e.target)) return;
    e.stopPropagation();
    setSelected({ type: 'dream', id: goalId });

    const initialLayout = { ...getDreamLayout(goalId, idx) };
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let latestLayout = initialLayout;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;

      const maxX = Math.max(20, canvasWidth - 110);
      const nextX = Math.max(8, Math.min(maxX, initialLayout.x + dx));
      const nextY = Math.max(10, initialLayout.y + dy);

      latestLayout = { ...latestLayout, x: nextX, y: nextY };
      updateCanvasAndCache((prev) => ({
        ...prev,
        dreamLayouts: {
          ...prev.dreamLayouts,
          [goalId]: latestLayout,
        },
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved && user) {
        void saveDreamLayoutToFirestore(user.uid, goalId, latestLayout);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotateDream = (
    goalId: string,
    idx: number,
    el: HTMLElement | null,
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const initialLayout = { ...getDreamLayout(goalId, idx) };
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    let latestLayout = initialLayout;

    const onMove = (ev: PointerEvent) => {
      const curAngle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * (180 / Math.PI);
      const nextRot = normalizeAngle360(initialLayout.rotation + (curAngle - startAngle));
      latestLayout = { ...latestLayout, rotation: nextRot };
      updateCanvasAndCache((prev) => ({
        ...prev,
        dreamLayouts: { ...prev.dreamLayouts, [goalId]: latestLayout },
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (user) void saveDreamLayoutToFirestore(user.uid, goalId, latestLayout);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startScaleDream = (goalId: string, idx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const initialLayout = { ...getDreamLayout(goalId, idx) };
    const originScale = initialLayout.scale ?? 1;
    const startX = e.clientX;
    const startY = e.clientY;
    let latestLayout = initialLayout;

    const onMove = (ev: PointerEvent) => {
      const delta = (ev.clientX - startX + (ev.clientY - startY)) * 0.55;
      const nextScale = clampUnlimitedScale(originScale + delta / 180);
      latestLayout = { ...latestLayout, scale: nextScale };
      updateCanvasAndCache((prev) => ({
        ...prev,
        dreamLayouts: { ...prev.dreamLayouts, [goalId]: latestLayout },
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (user) void saveDreamLayoutToFirestore(user.uid, goalId, latestLayout);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startDragStickerItem = (item: CanvasStickerItem, e: React.PointerEvent) => {
    if (exportingPdf || isInteractiveTarget(e.target)) return;
    e.stopPropagation();
    setSelected({ type: 'item', id: item.id });

    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let latestItem = { ...item };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;

      const maxX = Math.max(20, canvasWidth - 60);
      const nextX = Math.max(4, Math.min(maxX, item.x + dx));
      const nextY = Math.max(4, item.y + dy);

      latestItem = { ...latestItem, x: nextX, y: nextY };
      updateCanvasAndCache((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === item.id ? latestItem : it)),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved && user) {
        void saveCanvasItemToFirestore(user.uid, latestItem);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotateStickerItem = (
    item: CanvasStickerItem,
    el: HTMLElement | null,
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    let latestItem = { ...item };

    const onMove = (ev: PointerEvent) => {
      const curAngle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * (180 / Math.PI);
      const nextRot = normalizeAngle360(item.rotation + (curAngle - startAngle));
      latestItem = { ...latestItem, rotation: nextRot };
      updateCanvasAndCache((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === item.id ? latestItem : it)),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (user) void saveCanvasItemToFirestore(user.uid, latestItem);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startScaleStickerItem = (item: CanvasStickerItem, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const originScale = item.scale;
    let latestItem = { ...item };

    const onMove = (ev: PointerEvent) => {
      const delta = (ev.clientX - startX + (ev.clientY - startY)) * 0.55;
      const nextScale = clampUnlimitedScale(originScale + delta / 180);
      latestItem = { ...latestItem, scale: nextScale };
      updateCanvasAndCache((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === item.id ? latestItem : it)),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (user) void saveCanvasItemToFirestore(user.uid, latestItem);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  /* ==========================================================================
     TOOLBAR CONTROLS: TILT, LAYER, SCALE, TIDY BOARD
     ========================================================================== */

  const mutateDreamLayout = (
    goalId: string,
    idx: number,
    patch: Partial<DreamCanvasLayout>,
    commitRemote = true
  ) => {
    if (commitRemote) playThemeTapSound();
    const current = getDreamLayout(goalId, idx);
    const updated: DreamCanvasLayout = { ...current, ...patch };
    updateCanvasAndCache((prev) => ({
      ...prev,
      dreamLayouts: { ...prev.dreamLayouts, [goalId]: updated },
    }));
    if (commitRemote && user) void saveDreamLayoutToFirestore(user.uid, goalId, updated);
  };

  const mutateStickerItem = (
    item: CanvasStickerItem,
    patch: Partial<CanvasStickerItem>,
    commitRemote = true
  ) => {
    if (commitRemote) playThemeTapSound();
    const updated: CanvasStickerItem = { ...item, ...patch };
    updateCanvasAndCache((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === item.id ? updated : it)),
    }));
    if (commitRemote && user) void saveCanvasItemToFirestore(user.uid, updated);
  };

  const handleTidyBoard = () => {
    playThemeTapSound();
    const updatedLayouts: Record<string, DreamCanvasLayout> = { ...canvasState.dreamLayouts };
    displayedGoals.forEach((g, idx) => {
      const existingStyle = updatedLayouts[g.id]?.cardStyle;
      const fresh = computeDefaultDreamLayout(idx, canvasWidth);
      updatedLayouts[g.id] = existingStyle ? { ...fresh, cardStyle: existingStyle } : fresh;
      if (user) void saveDreamLayoutToFirestore(user.uid, g.id, updatedLayouts[g.id]);
    });
    updateCanvasAndCache((prev) => ({ ...prev, dreamLayouts: updatedLayouts }));
    notify('Board neatly arranged', 'Drag, rotate (0°–360°), or resize freely.', 'info');
  };

  /* ==========================================================================
     STICKER, BADGE, EMOJI, FREE TEXT, VIDEO & CUSTOM PHOTO STICKER ACTIONS
     ========================================================================== */

  const dropCanvasItem = (
    partial: Omit<CanvasStickerItem, 'id' | 'x' | 'y' | 'rotation' | 'zIndex' | 'scale'> & {
      scale?: number;
    }
  ): CanvasStickerItem => {
    playThemeTapSound();
    const offset = (canvasStateRef.current.items.length % 7) * 26;
    const centerX = Math.max(
      36,
      Math.min(canvasWidth - 180, Math.round(canvasWidth * 0.38) + offset - 70)
    );
    const dropY = 54 + (canvasStateRef.current.items.length % 5) * 34;
    const newItem: CanvasStickerItem = {
      id: `vitem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: centerX,
      y: dropY,
      rotation: 0,
      zIndex: getMaxZIndex() + 1,
      scale: partial.scale ?? 1,
      ...partial,
    };

    updateCanvasAndCache((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setSelected({ type: 'item', id: newItem.id });
    if (user) void saveCanvasItemToFirestore(user.uid, newItem);
    return newItem;
  };

  const handleAddTextBox = () => {
    const created = dropCanvasItem({
      kind: 'text-box',
      width: 240,
      text: 'Type your dream affirmation...',
      color: darkBoard ? '#F5F0E8' : '#1A1A1A',
      fontSize: 24,
      fontFamily: 'handwritten',
      bgColor: 'transparent',
      scale: 1,
    });
    setEditingCaptionItemId(created.id);
    notify('Text box added', 'Type directly or pick any color & font above!', 'success');
  };

  const handleVideoReady = (video: ProcessedBoardVideo) => {
    dropCanvasItem({
      kind: 'video',
      width: 320,
      height: 190,
      src: video.src,
      videoSourceType: video.videoSourceType,
      posterUrl: video.posterUrl,
      youtubeId: video.youtubeId,
      title: video.title,
      scale: 1,
    });
    notify('Video pinned to Vision Board!', video.title, 'success');
  };

  const handleAddSheetSticker = (def: SheetStickerDef) => {
    const isWritable = Boolean(def.writable);
    dropCanvasItem({
      kind: 'sheet-sticker',
      sheetId: def.sheetId,
      sheetStickerId: def.id,
      themeId: def.universeId,
      label: def.label,
      writable: isWritable,
      captionFont: isWritable ? 'handwritten' : undefined,
      captionColor: isWritable ? '#1E293B' : undefined,
      scale: isWritable ? 1.25 : 1.05,
    });
    notify(
      'Sticker pinned to board',
      isWritable
        ? `${def.label} — click it to write a custom caption!`
        : def.label,
      'success'
    );
  };

  const handleAddEmotionSticker = (def: EmotionSheetStickerDef) => {
    dropCanvasItem({
      kind: 'emotion-sticker',
      emotionStickerId: def.id,
      themeId: def.universeId,
      label: def.label,
      scale: 1.05,
    });
    notify('Sticker pinned to board', def.label, 'success');
  };

  const handleAddThemeSticker = (stickerId: string, themeId: UniverseId) => {
    const def = getStickerDef(stickerId);
    const isWritable = isWritableLabel(def?.label);
    dropCanvasItem({
      kind: 'theme-sticker',
      stickerId,
      themeId,
      label: def?.label,
      writable: isWritable,
      captionFont: isWritable ? 'handwritten' : undefined,
      captionColor: isWritable ? '#1E293B' : undefined,
      scale: 1,
    });
    notify(
      'Sticker pinned to board',
      isWritable
        ? `${def?.label || 'Sticker'} — click Edit Text to write on it!`
        : def?.label || 'Drag or rotate it anywhere!',
      'success'
    );
  };

  const handleAddBadge = (badgeUniverseId: UniverseId) => {
    dropCanvasItem({ kind: 'badge', badgeUniverseId, scale: 1 });
    const meta = OFFICIAL_ENAMEL_BADGES.find((b) => b.universeId === badgeUniverseId);
    notify('Enamel badge pinned', meta?.title || 'Achievement Badge', 'success');
  };

  const handleAddEmojiSticker = (emoji: string, withBacking: boolean) => {
    dropCanvasItem({ kind: 'emoji', emoji, withBacking, scale: 1 });
    notify('Emoji sticker added', emoji, 'success');
  };

  const handleCreateCustomSticker = (asset: CustomStickerAsset, dropImmediately = true) => {
    updateCanvasAndCache((prev) => {
      const nextCustom = mergeCustomStickerLists([asset], prev.customStickers).slice(0, 60);
      if (user) saveSharedCustomStickersLocal(user.uid, nextCustom);
      return {
        ...prev,
        customStickers: nextCustom,
      };
    });
    if (user) {
      void saveCustomStickerToFirestore(user.uid, asset);
      void saveSharedCustomStickerToFirestore(user.uid, asset);
    }
    if (dropImmediately) {
      dropCanvasItem({
        kind: 'custom-photo',
        customStickerId: asset.id,
        dataUrl: asset.dataUrl,
        label: asset.label,
        scale: 1.05,
      });
    }
    notify(
      'Custom sticker saved',
      dropImmediately
        ? 'Pinned on your board & saved to My Stickers (available on both boards)!'
        : 'Saved to My Stickers (available on both Memories & Vision Board)!',
      'success'
    );
  };

  const handleReuseCustomSticker = (asset: CustomStickerAsset) => {
    dropCanvasItem({
      kind: 'custom-photo',
      customStickerId: asset.id,
      dataUrl: asset.dataUrl,
      label: asset.label,
      scale: 1.05,
    });
    notify('Custom sticker dropped', asset.label, 'success');
  };

  const handleDeleteCustomSticker = (assetId: string) => {
    playThemeTapSound();
    updateCanvasAndCache((prev) => {
      const nextCustom = prev.customStickers.filter((c) => c.id !== assetId);
      if (user) saveSharedCustomStickersLocal(user.uid, nextCustom);
      return {
        ...prev,
        customStickers: nextCustom,
      };
    });
    if (user) {
      void deleteCustomStickerFromFirestore(user.uid, assetId);
      void deleteSharedCustomStickerFromFirestore(user.uid, assetId);
    }
    notify('Removed from My Stickers', undefined, 'info');
  };

  /* ==========================================================================
     DREAM CRUD & EDIT / DELETE HANDLERS
     ========================================================================== */

  const openEditModal = (goal: UserGoal) => {
    playThemeTapSound();
    setEditingGoal(goal);
    setEditTitle(goal.title);
    setEditCategory((goal.category as DreamCategory) || 'short-term');
    setEditTargetDate(goal.targetDate || '');
    setEditNotes(goal.notes || '');
    setEditProgress(goal.progress ?? 0);
    setEditImageUrl(goal.imageUrl || '');
    setEditCardStyle(canvasState.dreamLayouts[goal.id]?.cardStyle || 'auto');
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingImage(true);
    try {
      const url = await uploadUserImage(user.uid, 'dreams', file);
      setImageUrl(url);
      notify('Vision image attached', undefined, 'success');
    } catch (err) {
      notify(
        'Image upload failed',
        err instanceof Error ? err.message : 'Please try a smaller image.',
        'danger'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleEditImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setEditUploading(true);
    try {
      const url = await uploadUserImage(user.uid, 'dreams', file);
      setEditImageUrl(url);
      if (editingGoal) {
        setBrokenImages((prev) => ({ ...prev, [editingGoal.id]: false }));
      }
      notify('New photo ready — click Save Changes', undefined, 'success');
    } catch (err) {
      notify(
        'Image upload failed',
        err instanceof Error ? err.message : 'Please try a smaller image.',
        'danger'
      );
    } finally {
      setEditUploading(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal || !editTitle.trim() || editSaving) return;
    playThemeTapSound();
    setEditSaving(true);
    try {
      const catInfo = categoryMeta(editCategory);
      const clampedProgress = Math.max(0, Math.min(100, Math.round(editProgress)));
      const nextStatus =
        editingGoal.status === 'archived'
          ? 'archived'
          : clampedProgress >= 100
            ? 'completed'
            : 'active';

      await editGoal(editingGoal.id, {
        title: editTitle.trim(),
        category: editCategory,
        lifeArea: catInfo.label,
        targetDate: editTargetDate,
        notes: editNotes.trim(),
        progress: clampedProgress,
        status: nextStatus,
        imageUrl: editImageUrl,
      });

      const dreamIdx = Math.max(
        0,
        displayedGoals.findIndex((g) => g.id === editingGoal.id)
      );
      mutateDreamLayout(editingGoal.id, dreamIdx, { cardStyle: editCardStyle });
      if (editImageUrl) {
        setBrokenImages((prev) => ({ ...prev, [editingGoal.id]: false }));
      }
      notify('Dream updated', editTitle.trim(), 'success');
      setEditingGoal(null);
    } catch (err) {
      notify(
        'Could not save changes',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    playThemeTapSound();
    setDeleting(true);
    try {
      if (pendingDelete.type === 'dream') {
        const deletedId = pendingDelete.goal.id;
        const deletedTitle = pendingDelete.goal.title;
        await removeGoal(deletedId);
        updateCanvasAndCache((prev) => {
          const nextLayouts = { ...prev.dreamLayouts };
          delete nextLayouts[deletedId];
          return { ...prev, dreamLayouts: nextLayouts };
        });
        if (user) void deleteDreamLayoutFromFirestore(user.uid, deletedId);
        if (expandedId === deletedId) setExpandedId(null);
        if (selected?.type === 'dream' && selected.id === deletedId) setSelected(null);
        notify('Removed from vision board', deletedTitle, 'info');
      } else {
        const itemId = pendingDelete.item.id;
        if (pendingDelete.item.kind === 'video' && pendingDelete.item.src) {
          void deleteLocalBoardVideoIfIdb(pendingDelete.item.src);
        }
        updateCanvasAndCache((prev) => ({
          ...prev,
          items: prev.items.filter((it) => it.id !== itemId),
        }));
        if (user) void deleteCanvasItemFromFirestore(user.uid, itemId);
        if (selected?.type === 'item' && selected.id === itemId) setSelected(null);
        notify('Item removed from board', undefined, 'info');
      }
      setPendingDelete(null);
    } catch (err) {
      notify(
        'Could not delete item',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCardImageReplace = async (goal: UserGoal, file: File) => {
    if (!user || goal.status === 'archived') return;
    try {
      const url = await uploadUserImage(user.uid, 'dreams', file);
      await editGoal(goal.id, { imageUrl: url });
      setBrokenImages((prev) => ({ ...prev, [goal.id]: false }));
      notify('Vision board image updated', goal.title, 'success');
    } catch {
      notify('Could not attach image', undefined, 'danger');
    }
  };

  const handleCreateDream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      const catInfo = categoryMeta(category);
      await addGoal({
        title: title.trim(),
        lifeArea: catInfo.label,
        targetDate,
        category,
        notes: notes.trim(),
        imageUrl,
        boardOrder: goals.length,
        milestones: [],
      });
      setTitle('');
      setTargetDate('');
      setNotes('');
      setImageUrl('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMilestone = async (goal: UserGoal, e: React.FormEvent) => {
    e.preventDefault();
    if (!milestoneDraft.trim() || goal.status === 'archived') return;
    playThemeTapSound();
    const existing = goal.milestones || [];
    const nextMilestones: CheckItem[] = [
      ...existing,
      { id: `gm-${Date.now()}`, title: milestoneDraft.trim().slice(0, 120), done: false },
    ].slice(0, 20);
    const pct = Math.round(
      (nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100
    );
    setMilestoneDraft('');
    await editGoal(goal.id, { milestones: nextMilestones, progress: pct });
  };

  const handleToggleMilestone = async (goal: UserGoal, mId: string) => {
    if (goal.status === 'archived') return;
    playThemeTapSound();
    const nextMilestones = (goal.milestones || []).map((m) =>
      m.id === mId ? { ...m, done: !m.done } : m
    );
    const pct =
      nextMilestones.length > 0
        ? Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100)
        : goal.progress;
    await editGoal(goal.id, {
      milestones: nextMilestones,
      progress: pct,
      status: pct >= 100 ? 'completed' : 'active',
    });
  };

  const handleRemoveMilestone = async (goal: UserGoal, mId: string) => {
    if (goal.status === 'archived') return;
    const nextMilestones = (goal.milestones || []).filter((m) => m.id !== mId);
    await editGoal(goal.id, { milestones: nextMilestones });
  };

  /* ==========================================================================
     STRICTLY SINGLE-PAGE EXPORT (2x RETINA PNG OR CUSTOM ASPECT-RATIO 1-PAGE PDF)
     ========================================================================== */

  const handleExportBoard = async (period: PdfPeriod, format: VisionExportFormat = exportFormat) => {
    if (exportingPdf) return;
    setPdfMenuOpen(false);

    if (boardGoals.length === 0 && canvasState.items.length === 0) {
      notify('Add a dream or sticker first', 'Pin something onto your board before exporting.', 'info');
      return;
    }

    playThemeTapSound();
    setSelected(null);
    setEditingCaptionItemId(null);
    setExportingPdf(true);
    const activeCatLabel =
      categoryFilter === 'all' ? null : categoryMeta(categoryFilter).label;
    const meta = buildPdfMeta(period, boardGoals, activeCatLabel);
    setPdfRenderState({
      goals: meta.goals,
      title: meta.title,
      subtitle: meta.subtitle,
    });

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      await waitForExportFonts();
      await new Promise((r) => setTimeout(r, 140));

      const targetEl = boardRef.current;
      if (!targetEl) throw new Error('Vision board canvas is not ready.');

      const videoSnapshots = captureLiveVideoSnapshots(targetEl);
      const { default: html2canvas } = await import('html2canvas');

      const bgHex = getThemePdfBgHex(theme.id, theme.palette.surfaceAlt);
      const captureW = Math.max(targetEl.scrollWidth, targetEl.offsetWidth, 1080);
      const captureH = Math.max(targetEl.scrollHeight, targetEl.offsetHeight);

      const canvas = await html2canvas(targetEl, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: bgHex,
        logging: false,
        width: captureW,
        height: captureH,
        windowWidth: Math.max(window.innerWidth, captureW + 60),
        windowHeight: Math.max(window.innerHeight, captureH + 60),
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc, clonedEl) => {
          clonedEl.style.width = `${captureW}px`;
          clonedEl.style.maxWidth = `${captureW}px`;
          clonedEl.style.minHeight = `${captureH}px`;
          clonedEl.style.overflow = 'visible';

          prepareClonedBoardForExport({
            clonedDoc,
            clonedEl,
            universeId: theme.id,
            videoSnapshots,
          });
        },
      });

      const imgData = canvas.toDataURL('image/png', 1.0);

      if (format === 'png') {
        const pngFilename = meta.filename.replace(/\.pdf$/i, '.png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = pngFilename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        markPdfTimeCapsuleExported(user?.uid);
        notify('Single-page Vision Board PNG downloaded', pngFilename, 'success');
      } else {
        const { jsPDF } = await import('jspdf');
        // Exact single-page PDF dimensions matching the rendered board aspect ratio (ZERO page splits!)
        const pageW = Math.max(320, Math.round(canvas.width / 2));
        const pageH = Math.max(240, Math.round(canvas.height / 2));
        const orientation = pageW >= pageH ? 'landscape' : 'portrait';

        const pdf = new jsPDF({
          orientation,
          unit: 'px',
          format: [pageW, pageH],
          hotfixes: ['px_scaling'],
        });

        pdf.setFillColor(bgHex);
        pdf.rect(0, 0, pageW, pageH, 'F');
        pdf.addImage(imgData, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
        pdf.save(meta.filename);
        markPdfTimeCapsuleExported(user?.uid);
        notify('Single-page Vision Board PDF downloaded', meta.filename, 'success');
      }
    } catch (err) {
      notify(
        'Vision Board export failed',
        err instanceof Error ? err.message : 'Please try again in a moment.',
        'danger'
      );
    } finally {
      setPdfRenderState(null);
      setExportingPdf(false);
    }
  };

  /* ==========================================================================
     FLOATING SELECTION CONTEXT TOOLBAR (ROTATE, LAYER, SCALE, EDIT, DELETE)
     ========================================================================== */

  const renderFloatingToolbar = () => {
    if (!selected || exportingPdf) return null;

    if (selected.type === 'dream') {
      const idx = displayedGoals.findIndex((g) => g.id === selected.id);
      const goal = idx >= 0 ? displayedGoals[idx] : null;
      if (!goal) return null;
      const layout = getDreamLayout(goal.id, idx);

      return (
        <BoardFormatToolbar
          title={goal.title}
          rotation={layout.rotation}
          scale={layout.scale ?? 1}
          onChangeRotation={(deg, commit) =>
            mutateDreamLayout(goal.id, idx, { rotation: normalizeAngle360(deg) }, commit)
          }
          onChangeScale={(sc, commit) =>
            mutateDreamLayout(goal.id, idx, { scale: clampUnlimitedScale(sc) }, commit)
          }
          onBringFront={() =>
            mutateDreamLayout(goal.id, idx, { zIndex: getMaxZIndex() + 1 }, true)
          }
          onSendBack={() =>
            mutateDreamLayout(goal.id, idx, { zIndex: Math.max(1, layout.zIndex - 3) }, true)
          }
          onDelete={() => setPendingDelete({ type: 'dream', goal })}
          extraActions={
            <>
              <span className="w-px h-4 bg-white/20" />
              <button
                type="button"
                onClick={() => openEditModal(goal)}
                title="Edit dream"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </>
          }
        />
      );
    }

    const item = canvasState.items.find((it) => it.id === selected.id);
    if (!item) return null;

    const itemName =
      item.kind === 'text-box'
        ? 'Text Box'
        : item.kind === 'video'
          ? item.title || 'Video'
          : item.kind === 'badge'
            ? OFFICIAL_ENAMEL_BADGES.find((b) => b.universeId === item.badgeUniverseId)?.title ||
              'Badge'
            : item.kind === 'sheet-sticker'
              ? getSheetStickerDef(item.sheetStickerId)?.label || item.label || 'Sticker'
              : item.kind === 'emotion-sticker'
                ? (item.emotionStickerId && getEmotionSheetStickerDef(item.emotionStickerId)?.label) ||
                  item.label ||
                  'Emotion Sticker'
                : item.kind === 'theme-sticker'
                  ? getStickerDef(item.stickerId)?.label || 'Sticker'
                  : item.kind === 'emoji'
                    ? `${item.emoji} Sticker`
                    : item.label || 'Photo Sticker';

    const captionOpen = editingCaptionItemId === item.id;
    const isTextBox = item.kind === 'text-box';
    const isVideo = item.kind === 'video';
    const showStickerTextFormat =
      !isTextBox && !isVideo && (captionOpen || Boolean(item.caption) || Boolean(item.writable));

    const textFormat: BoardTextFormatProps | undefined = isTextBox
      ? {
          color: item.color || (darkBoard ? '#F5F0E8' : '#1A1A1A'),
          fontSize: item.fontSize ?? 24,
          fontFamily: item.fontFamily || 'handwritten',
          bgColor: item.bgColor || 'transparent',
          showBgToggle: true,
          onChangeColor: (c) => mutateStickerItem(item, { color: c }, true),
          onChangeFontSize: (fs) => mutateStickerItem(item, { fontSize: fs }, true),
          onChangeFontFamily: (ff) => mutateStickerItem(item, { fontFamily: ff }, true),
          onChangeBgColor: (bg) => mutateStickerItem(item, { bgColor: bg }, true),
        }
      : showStickerTextFormat
        ? {
            color: item.captionColor || '#1A1A1A',
            fontSize: item.fontSize ?? 15,
            fontFamily: toBoardFontStyle(item.captionFont),
            onChangeColor: (c) => mutateStickerItem(item, { captionColor: c }, true),
            onChangeFontSize: (fs) => mutateStickerItem(item, { fontSize: fs }, true),
            onChangeFontFamily: (ff) =>
              mutateStickerItem(item, { captionFont: ff, fontFamily: ff }, true),
          }
        : undefined;

    return (
      <div className="sticky top-2 z-50 mx-auto mb-3 w-fit max-w-full flex flex-col items-center gap-1.5">
        <BoardFormatToolbar
          title={itemName}
          rotation={item.rotation}
          scale={item.scale}
          onChangeRotation={(deg, commit) =>
            mutateStickerItem(item, { rotation: normalizeAngle360(deg) }, commit)
          }
          onChangeScale={(sc, commit) =>
            mutateStickerItem(item, { scale: clampUnlimitedScale(sc) }, commit)
          }
          onBringFront={() =>
            mutateStickerItem(item, { zIndex: getMaxZIndex() + 1 }, true)
          }
          onSendBack={() =>
            mutateStickerItem(item, { zIndex: Math.max(1, item.zIndex - 3) }, true)
          }
          onDelete={() => setPendingDelete({ type: 'item', item })}
          extraActions={
            !isVideo ? (
              <>
                <span className="w-px h-4 bg-white/20" />
                <button
                  type="button"
                  onClick={() => setEditingCaptionItemId(captionOpen ? null : item.id)}
                  title={isTextBox ? 'Edit text box' : 'Write or edit caption on this sticker'}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: captionOpen ? 'rgba(56, 189, 248, 0.28)' : 'transparent',
                    color: captionOpen || item.caption || isTextBox ? '#7DD3FC' : '#F8FAFC',
                  }}
                >
                  <Type className="w-3.5 h-3.5" />
                  {isTextBox ? (captionOpen ? 'Done' : 'Edit Text') : item.caption ? 'Edit Text' : 'Add Text'}
                </button>
              </>
            ) : undefined
          }
          textFormat={textFormat}
        />

        {/* Inline Writable Sticker Caption Input Popover (for stickers only; text-box edits directly inline!) */}
        {captionOpen && !isTextBox && !isVideo && (
          <div
            data-pdf-hide="true"
            data-no-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full max-w-md p-2.5 rounded-xl shadow-2xl flex items-center gap-1.5"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.96)',
              color: '#F8FAFC',
              border: '1px solid rgba(56, 189, 248, 0.45)',
            }}
          >
            <input
              type="text"
              maxLength={80}
              autoFocus
              value={item.caption || ''}
              onChange={(e) => mutateStickerItem(item, { caption: e.target.value }, false)}
              onBlur={() => mutateStickerItem(item, {}, true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  mutateStickerItem(item, {}, true);
                  setEditingCaptionItemId(null);
                }
              }}
              placeholder="Write a caption, goal date, or note on this sticker..."
              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg outline-none"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                color: '#FFFFFF',
                border: '1px solid rgba(255, 255, 255, 0.2)',
              }}
            />
            {item.caption && (
              <button
                type="button"
                onClick={() => mutateStickerItem(item, { caption: '' }, true)}
                title="Clear text"
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[#FCA5A5] hover:bg-white/10"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                mutateStickerItem(item, {}, true);
                setEditingCaptionItemId(null);
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold"
              style={{ backgroundColor: '#38BDF8', color: '#0F172A' }}
            >
              Done
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            MY DREAMS · Vision Board
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Drag, rotate (0°–360°), resize freely, add custom text or videos, and drop theme stickers &amp;
            enamel badges onto your {theme.vocabulary.goals.toLowerCase()} board.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Free Text Tool */}
          <button
            type="button"
            onClick={handleAddTextBox}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Type className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
            + Add Text
          </button>

          {/* Add Video Tool */}
          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setVideoModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Film className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
            + Add Video
          </button>

          {/* Collapsible Stickers & Badges Drawer Toggle */}
          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setStickerDrawerOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold whitespace-nowrap"
            style={{
              backgroundColor: stickerDrawerOpen ? 'var(--era-accent-soft)' : 'var(--era-surface)',
              color: stickerDrawerOpen ? 'var(--era-accent)' : 'var(--era-text-primary)',
              border: stickerDrawerOpen
                ? '1.5px solid var(--era-accent)'
                : '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Sticker className="w-3.5 h-3.5" />
            Stickers &amp; Badges
          </button>

          {/* Tidy Board Utility */}
          {displayedGoals.length > 0 && (
            <button
              type="button"
              onClick={handleTidyBoard}
              title="Arrange cards neatly into a staggered layout"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-secondary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Tidy
            </button>
          )}

          {/* Single-Page Export Dropdown (PNG Recommended + 1-Page PDF) */}
          <div ref={pdfMenuRef} className="relative">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => {
                playThemeTapSound();
                setPdfMenuOpen((v) => !v);
              }}
              aria-haspopup="menu"
              aria-expanded={pdfMenuOpen}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {exportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exportingPdf ? 'Exporting 1-Page...' : 'Download Board'}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${pdfMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {pdfMenuOpen && !exportingPdf && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-72 py-2 z-50 shadow-xl"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                {/* Quick Single-Page One-Click Exports */}
                <div
                  className="px-3 pb-2 space-y-1.5 border-b"
                  style={{ borderColor: 'var(--era-border)' }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Single-Page Export (Never Splits)
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportBoard('all', 'png')}
                    className="w-full px-2.5 py-2 text-left rounded-lg flex items-center justify-between gap-2 transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ImageDown className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight">
                          Single-Page Image (PNG)
                        </p>
                        <p className="text-[10px] opacity-85">
                          Recommended · 2× Retina full board
                        </p>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportBoard('all', 'pdf')}
                    className="w-full px-2.5 py-2 text-left rounded-lg flex items-center justify-between gap-2 transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight">Single-Page PDF</p>
                        <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                          Exact board ratio · strictly 1 page
                        </p>
                      </div>
                    </div>
                  </button>
                </div>

                {/* Format Switcher for Period Exports */}
                <div className="px-3 pt-2 pb-1 flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    By Time Period
                  </span>
                  <div
                    className="inline-flex p-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    {(['png', 'pdf'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setExportFormat(fmt)}
                        className="px-2 py-0.5 text-[10px] font-bold uppercase rounded"
                        style={{
                          backgroundColor:
                            exportFormat === fmt ? 'var(--era-accent)' : 'transparent',
                          color:
                            exportFormat === fmt
                              ? 'var(--era-accent-text)'
                              : 'var(--era-text-muted)',
                        }}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {PDF_PERIOD_OPTIONS.filter((opt) => opt.id !== 'all').map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportBoard(opt.id, exportFormat)}
                    className="w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors hover:opacity-90"
                    style={{ color: 'var(--era-text-primary)' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--era-surface-alt)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div>
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                        {opt.desc} · 1-page {exportFormat.toUpperCase()}
                      </p>
                    </div>
                    <Download className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: showArchived ? 'var(--era-accent-soft)' : 'var(--era-surface)',
              color: showArchived ? 'var(--era-accent)' : 'var(--era-text-secondary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Archive className="w-3.5 h-3.5" />
            {showArchived ? 'Viewing Archived' : 'Archived'}
          </button>

          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setComposerOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-4 h-4" />
            Add Dream
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-1.5">
        {DREAM_CATEGORIES.map((c) => {
          const active = categoryFilter === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setCategoryFilter(c.id);
              }}
              className="px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Collapsible Stickers & Badges Drawer */}
      <VisionStickerDrawer
        open={stickerDrawerOpen}
        activeUniverseId={theme.id}
        customStickers={canvasState.customStickers}
        cardClass={cardClass}
        onClose={() => setStickerDrawerOpen(false)}
        onAddSheetSticker={handleAddSheetSticker}
        onAddEmotionSticker={handleAddEmotionSticker}
        onAddThemeSticker={handleAddThemeSticker}
        onAddBadge={handleAddBadge}
        onAddEmojiSticker={handleAddEmojiSticker}
        onCreateCustomSticker={handleCreateCustomSticker}
        onReuseCustomSticker={handleReuseCustomSticker}
        onDeleteCustomSticker={handleDeleteCustomSticker}
      />

      {/* Create Dream Form */}
      {composerOpen && (
        <form
          onSubmit={handleCreateDream}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Pin New Dream to Vision Board</h2>
            <button type="button" onClick={() => setComposerOpen(false)} aria-label="Close form">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Dream title (e.g. Solo trip to Kyoto, Launch SaaS)"
              className="sm:col-span-2 px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DreamCategory)}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              {DREAM_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="px-3 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            <textarea
              rows={2}
              maxLength={1500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why does this dream matter? What does success feel like?"
              className="flex-1 w-full p-3 text-xs outline-none resize-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleImagePick(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {uploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                {imageUrl ? 'Image Ready' : 'Attach Photo'}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-4 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {saving ? 'Pinning...' : 'Pin Dream'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ====================================================================
          FREEFORM INTERACTIVE PINBOARD CANVAS (ALL 10 THEMES)
          ==================================================================== */}
      <VisionBoardSurface
        universeId={theme.id}
        boardRef={boardRef}
        isExportingPdf={Boolean(pdfRenderState)}
        pdfHeader={
          pdfRenderState
            ? {
                title: pdfRenderState.title,
                subtitle: pdfRenderState.subtitle,
                themeName: theme.name,
                motto: theme.tagline || 'Every Moment. Every Goal. Every Version of You.',
              }
            : undefined
        }
      >
        {renderFloatingToolbar()}

        <div
          ref={canvasAreaRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelected(null);
              setEditingCaptionItemId(null);
            }
          }}
          className="relative w-full"
          style={{
            minHeight: `${canvasHeight}px`,
            height: `${canvasHeight}px`,
          }}
        >
          {/* Empty Prompt (still allows dropping stickers/badges onto the canvas!) */}
          {displayedGoals.length === 0 && canvasState.items.length === 0 && (
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 p-8 text-center space-y-3 w-[90%] max-w-md ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <Sparkles className="w-6 h-6 mx-auto opacity-65" />
              <p className="text-base font-bold era-display">
                {showArchived ? 'No archived dreams' : theme.vocabulary.emptyGoalsTitle}
              </p>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                {showArchived
                  ? 'Dreams you archive will rest quietly here.'
                  : 'Pin a dream card or open Stickers & Badges to start crafting your freeform vision board.'}
              </p>
              {!showArchived && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    className="px-3.5 py-1.5 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    + Pin Dream
                  </button>
                  <button
                    type="button"
                    onClick={() => setStickerDrawerOpen(true)}
                    className="px-3.5 py-1.5 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Open Stickers &amp; Badges
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Freeform Dream Cards */}
          {displayedGoals.map((goal, idx) => {
            const cat = categoryMeta(goal.category);
            const isExpanded = expandedId === goal.id;
            const hasValidImage = Boolean(goal.imageUrl) && !brokenImages[goal.id];
            const layout = getDreamLayout(goal.id, idx);
            const isSelected = !exportingPdf && selected?.type === 'dream' && selected.id === goal.id;
            const cardWidthPx = canvasWidth < 520 ? Math.min(290, canvasWidth - 36) : 292;

            return (
              <div
                key={goal.id}
                onPointerDown={(e) => startDragDream(goal.id, idx, e)}
                className="absolute cursor-grab active:cursor-grabbing"
                style={{
                  left: `${layout.x}px`,
                  top: `${layout.y}px`,
                  width: `${cardWidthPx}px`,
                  zIndex: isSelected ? Math.max(layout.zIndex, 45) : layout.zIndex,
                  transform: `rotate(${layout.rotation}deg) scale(${layout.scale ?? 1})`,
                  transformOrigin: 'center center',
                  touchAction: 'none',
                }}
              >
                {/* Selection Frame, Full 360° Drag Rotate Knob & Unlimited Corner Resize Handle */}
                {isSelected && (
                  <>
                    <div
                      data-pdf-hide="true"
                      className="pointer-events-none absolute -inset-1.5 rounded-xl border-2 border-dashed border-[#38BDF8]"
                    />
                    <div
                      data-pdf-hide="true"
                      className="absolute -top-9 left-1/2 -translate-x-1/2 flex flex-col items-center z-50"
                    >
                      <button
                        type="button"
                        data-no-drag="true"
                        aria-label="Drag to rotate card (0°–360°)"
                        title="Drag to rotate freely (0°–360°)"
                        onPointerDown={(e) =>
                          startRotateDream(
                            goal.id,
                            idx,
                            e.currentTarget.parentElement?.parentElement || null,
                            e
                          )
                        }
                        className="w-6 h-6 rounded-full flex items-center justify-center shadow-md cursor-grab"
                        style={{
                          backgroundColor: '#0F172A',
                          color: '#38BDF8',
                          border: '2px solid #38BDF8',
                        }}
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <span className="w-0.5 h-3 bg-[#38BDF8]" />
                    </div>
                    <button
                      type="button"
                      data-pdf-hide="true"
                      data-no-drag="true"
                      aria-label="Drag corner to resize card freely"
                      title="Drag corner to resize freely (no limit)"
                      onPointerDown={(e) => startScaleDream(goal.id, idx, e)}
                      className="absolute -bottom-3 -right-3 z-50 w-6 h-6 rounded-full flex items-center justify-center shadow-md cursor-nwse-resize"
                      style={{
                        backgroundColor: '#FFFFFF',
                        color: '#0F172A',
                        border: '2px solid #38BDF8',
                      }}
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </>
                )}

                <TactileVisionCard
                  goal={goal}
                  idx={idx}
                  totalCount={displayedGoals.length}
                  universeId={theme.id}
                  categoryLabel={cat.label}
                  cardClass={cardClass}
                  hasValidImage={hasValidImage}
                  styleOverride={layout.cardStyle}
                  isExpanded={isExpanded}
                  showArchived={showArchived}
                  isDragOver={false}
                  isExportingPdf={Boolean(pdfRenderState)}
                  freeformMode
                  milestoneDraft={milestoneDraft}
                  onMilestoneDraftChange={setMilestoneDraft}
                  onImageError={() =>
                    setBrokenImages((prev) => ({ ...prev, [goal.id]: true }))
                  }
                  onDragStart={() => {}}
                  onDragOver={() => {}}
                  onDragLeave={() => {}}
                  onDrop={() => {}}
                  onDragEnd={() => {}}
                  onEdit={() => openEditModal(goal)}
                  onRequestDelete={() => {
                    playThemeTapSound();
                    setPendingDelete({ type: 'dream', goal });
                  }}
                  onBumpProgress={() => {
                    playThemeTapSound();
                    const next = Math.min(100, goal.progress + 25);
                    void setGoalProgress(
                      goal.id,
                      next,
                      next >= 100 ? 'completed' : 'active'
                    );
                  }}
                  onToggleExpand={() => setExpandedId(isExpanded ? null : goal.id)}
                  onMoveRelative={() => {}}
                  onArchive={() => void setGoalProgress(goal.id, goal.progress, 'archived')}
                  onAddMilestone={(e) => void handleAddMilestone(goal, e)}
                  onToggleMilestone={(mId) => void handleToggleMilestone(goal, mId)}
                  onRemoveMilestone={(mId) => void handleRemoveMilestone(goal, mId)}
                  onQuickReplacePhoto={(file) => void handleCardImageReplace(goal, file)}
                />
              </div>
            );
          })}

          {/* Freeform Placed Stickers, Text Boxes, Videos, Emoji Stickers, Custom Photo Stickers & Enamel Badges */}
          {canvasState.items.map((item) => {
            const isSelected = !exportingPdf && selected?.type === 'item' && selected.id === item.id;
            const isTextBox = item.kind === 'text-box';
            const isVideo = item.kind === 'video';
            const usesTransformScale = isTextBox || isVideo;
            const basePx = item.kind === 'badge' ? 116 : item.kind === 'custom-photo' ? 116 : 92;
            const renderedSize = Math.max(20, Math.round(basePx * item.scale));
            const textFontCss = getBoardFontStyleCss(item.fontFamily || 'handwritten');
            const captionFontMeta = getCaptionFontMeta(item.captionFont);
            const isEditingText = !exportingPdf && editingCaptionItemId === item.id;

            return (
              <div
                key={item.id}
                onPointerDown={(e) => startDragStickerItem(item, e)}
                className="absolute cursor-grab active:cursor-grabbing select-none group"
                style={{
                  left: `${item.x}px`,
                  top: `${item.y}px`,
                  zIndex: isSelected ? Math.max(item.zIndex, 48) : item.zIndex,
                  transform: usesTransformScale
                    ? `rotate(${item.rotation}deg) scale(${item.scale})`
                    : `rotate(${item.rotation}deg)`,
                  transformOrigin: 'center center',
                  touchAction: 'none',
                }}
              >
                {/* Selection Outline + Full 360° Drag Rotate Knob + Unlimited Corner Resize Handle */}
                {isSelected && (
                  <>
                    <div
                      data-pdf-hide="true"
                      className="pointer-events-none absolute -inset-2 rounded-xl border-2 border-dashed border-[#38BDF8]"
                    />
                    <div
                      data-pdf-hide="true"
                      className="absolute -top-9 left-1/2 -translate-x-1/2 flex flex-col items-center z-50"
                    >
                      <button
                        type="button"
                        data-no-drag="true"
                        aria-label="Drag to rotate item (0°–360°)"
                        title="Drag to rotate freely (0°–360°)"
                        onPointerDown={(e) =>
                          startRotateStickerItem(
                            item,
                            e.currentTarget.parentElement?.parentElement || null,
                            e
                          )
                        }
                        className="w-6 h-6 rounded-full flex items-center justify-center shadow-md cursor-grab"
                        style={{
                          backgroundColor: '#0F172A',
                          color: '#38BDF8',
                          border: '2px solid #38BDF8',
                        }}
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <span className="w-0.5 h-3 bg-[#38BDF8]" />
                    </div>
                    <button
                      type="button"
                      data-pdf-hide="true"
                      data-no-drag="true"
                      aria-label="Drag corner to resize item freely"
                      title="Drag corner to resize freely (no limit)"
                      onPointerDown={(e) => startScaleStickerItem(item, e)}
                      className="absolute -bottom-3 -right-3 z-50 w-6 h-6 rounded-full flex items-center justify-center shadow-md cursor-nwse-resize"
                      style={{
                        backgroundColor: '#FFFFFF',
                        color: '#0F172A',
                        border: '2px solid #38BDF8',
                      }}
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </>
                )}

                {/* Quick Hover Delete */}
                {!exportingPdf && (
                  <button
                    type="button"
                    data-pdf-hide="true"
                    data-no-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDelete({ type: 'item', item });
                    }}
                    aria-label="Delete item"
                    title="Delete item"
                    className={`absolute -top-2 -right-2 z-30 p-1 rounded-full shadow transition-opacity ${
                      isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                    style={{ backgroundColor: 'rgba(220, 38, 38, 0.92)', color: '#FFFFFF' }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}

                {/* Visual Sticker / Badge / Text Box / Video Payload */}
                <div
                  className="relative flex flex-col items-center"
                  onDoubleClick={(e) => {
                    if (exportingPdf || isVideo) return;
                    e.stopPropagation();
                    setSelected({ type: 'item', id: item.id });
                    setEditingCaptionItemId(item.id);
                  }}
                >
                  {/* Free Text Box */}
                  {item.kind === 'text-box' && (
                    <div
                      className="relative px-3 py-2 rounded-xl"
                      style={{
                        minWidth: `${item.width || 220}px`,
                        maxWidth: '520px',
                        backgroundColor:
                          item.bgColor && item.bgColor !== 'transparent'
                            ? item.bgColor
                            : 'transparent',
                        border:
                          item.bgColor && item.bgColor !== 'transparent'
                            ? '1px solid rgba(148, 163, 184, 0.35)'
                            : '1px solid transparent',
                        boxShadow:
                          item.bgColor && item.bgColor !== 'transparent'
                            ? '0 8px 18px rgba(15, 23, 42, 0.18)'
                            : 'none',
                        overflow: 'visible',
                      }}
                    >
                      {isEditingText ? (
                        <div className="space-y-1.5" data-pdf-hide="true" data-no-drag="true">
                          <textarea
                            rows={3}
                            autoFocus
                            value={item.text || ''}
                            onChange={(e) =>
                              mutateStickerItem(item, { text: e.target.value }, false)
                            }
                            onBlur={() => mutateStickerItem(item, {}, true)}
                            placeholder="Type your custom text..."
                            className="w-full min-w-[200px] p-2 rounded-lg outline-none resize-both"
                            style={{
                              fontFamily: textFontCss.fontFamily,
                              fontWeight: textFontCss.fontWeight,
                              fontSize: `${item.fontSize ?? 24}px`,
                              color: item.color || (darkBoard ? '#F5F0E8' : '#1A1A1A'),
                              backgroundColor:
                                item.bgColor && item.bgColor !== 'transparent'
                                  ? item.bgColor
                                  : darkBoard
                                    ? 'rgba(15, 23, 42, 0.72)'
                                    : 'rgba(255, 255, 255, 0.85)',
                              border: '1px solid #38BDF8',
                              lineHeight: 1.4,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              mutateStickerItem(item, {}, true);
                              setEditingCaptionItemId(null);
                            }}
                            className="px-2.5 py-1 text-[10px] font-bold rounded bg-sky-400 text-slate-950"
                          >
                            Done
                          </button>
                        </div>
                      ) : (
                        <p
                          data-export-text="true"
                          className="whitespace-pre-wrap break-words"
                          style={{
                            fontFamily: textFontCss.fontFamily,
                            fontWeight: textFontCss.fontWeight,
                            fontSize: `${item.fontSize ?? 24}px`,
                            color: item.color || (darkBoard ? '#F5F0E8' : '#1A1A1A'),
                            lineHeight: 1.4,
                            paddingBottom: '8px',
                            overflow: 'visible',
                          }}
                        >
                          {item.text || 'Double-click to type...'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Video Card */}
                  {item.kind === 'video' && item.src && (
                    <BoardVideoCard
                      id={item.id}
                      src={item.src}
                      videoSourceType={item.videoSourceType}
                      posterUrl={item.posterUrl}
                      youtubeId={item.youtubeId}
                      title={item.title}
                      width={item.width || 320}
                      height={item.height || 190}
                      isSelected={isSelected}
                      darkTheme={darkBoard}
                      onTitleChange={(nextTitle, commit) =>
                        mutateStickerItem(item, { title: nextTitle }, commit)
                      }
                    />
                  )}

                  {item.kind === 'badge' && item.badgeUniverseId && (
                    <PremiumBadge universeId={item.badgeUniverseId} size={renderedSize} />
                  )}

                  {item.kind === 'sheet-sticker' && item.sheetStickerId && (
                    <SheetStickerImage stickerId={item.sheetStickerId} size={renderedSize} />
                  )}

                  {item.kind === 'emotion-sticker' && item.emotionStickerId && (
                    <EmotionStickerImage
                      stickerId={item.emotionStickerId}
                      alt={item.label}
                      style={{ width: `${renderedSize}px`, height: `${renderedSize}px` }}
                    />
                  )}

                  {item.kind === 'theme-sticker' && item.stickerId && (
                    <DieCutSticker stickerId={item.stickerId} size={renderedSize} />
                  )}

                  {item.kind === 'custom-photo' && item.dataUrl && (
                    <img
                      src={item.dataUrl}
                      alt={item.label || 'Custom photo sticker'}
                      draggable={false}
                      style={{
                        width: `${renderedSize}px`,
                        height: `${renderedSize}px`,
                        objectFit: 'contain',
                        filter: 'drop-shadow(0 6px 12px rgba(15, 23, 42, 0.25))',
                      }}
                    />
                  )}

                  {item.kind === 'emoji' && item.emoji && (
                    <div
                      className="flex items-center justify-center leading-none"
                      style={{
                        width: `${renderedSize}px`,
                        height: `${renderedSize}px`,
                        fontSize: `${Math.round(renderedSize * 0.62)}px`,
                        backgroundColor: item.withBacking ? '#FFFFFF' : 'transparent',
                        borderRadius: item.withBacking ? '9999px' : '0px',
                        border: item.withBacking ? '3px solid #FFFFFF' : 'none',
                        boxShadow: item.withBacking
                          ? '0 6px 14px rgba(15, 23, 42, 0.22)'
                          : 'none',
                        filter: item.withBacking
                          ? 'none'
                          : 'drop-shadow(0 5px 8px rgba(15, 23, 42, 0.28))',
                      }}
                    >
                      {item.emoji}
                    </div>
                  )}

                  {/* Writable Polaroid / Note / Ticket Caption Strip (Persisted + Exported in PNG/PDF) */}
                  {!isTextBox && !isVideo && (item.caption || (item.writable && !exportingPdf)) && (
                    <button
                      type="button"
                      data-no-drag="true"
                      data-export-text={item.caption ? 'true' : undefined}
                      data-pdf-hide={item.caption ? undefined : 'true'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected({ type: 'item', id: item.id });
                        setEditingCaptionItemId(item.id);
                      }}
                      title="Click to write or edit caption"
                      className={`mt-1 px-2.5 py-1 rounded-md text-center max-w-[220px] break-words transition-opacity ${
                        item.caption
                          ? 'shadow-sm'
                          : isSelected
                            ? 'opacity-95'
                            : 'opacity-0 group-hover:opacity-90'
                      }`}
                      style={{
                        fontFamily: captionFontMeta.family,
                        fontSize: `${
                          item.fontSize ??
                          ((item.captionFont || 'handwritten') === 'handwritten' ? 15 : 13)
                        }px`,
                        fontWeight: captionFontMeta.weight,
                        lineHeight: 1.4,
                        paddingBottom: '6px',
                        overflow: 'visible',
                        color: item.caption
                          ? item.captionColor || '#1A1A1A'
                          : 'rgba(15, 23, 42, 0.72)',
                        backgroundColor:
                          item.caption &&
                          (item.captionColor?.toUpperCase() === '#FFFFFF' ||
                            item.captionColor?.toUpperCase() === '#F5F0E8')
                            ? 'rgba(15, 23, 42, 0.86)'
                            : 'rgba(255, 255, 255, 0.95)',
                        border: item.caption
                          ? '1px solid rgba(15, 23, 42, 0.14)'
                          : '1px dashed rgba(15, 23, 42, 0.35)',
                      }}
                    >
                      {item.caption || 'Write a note...'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </VisionBoardSurface>

      {/* ====================================================================
          EDIT DREAM MODAL
          ==================================================================== */}
      {editingGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.58)', backdropFilter: 'blur(4px)' }}
          onClick={() => {
            if (!editSaving) setEditingGoal(null);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1.5px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                <h2 className="text-base font-bold era-display">Edit Dream</h2>
              </div>
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditingGoal(null)}
                aria-label="Close edit modal"
                className="p-1"
                style={{ color: 'var(--era-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                Dream Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Dream title..."
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Category
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as DreamCategory)}
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  {DREAM_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Target Date
                </label>
                <input
                  type="date"
                  value={editTargetDate}
                  onChange={(e) => setEditTargetDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label
                  className="block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Caption / Message
                </label>
                {editNotes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEditNotes('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold"
                    style={{ color: 'var(--era-danger)' }}
                  >
                    <Eraser className="w-3 h-3" />
                    Clear caption
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                maxLength={1500}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Write a personal note, affirmation, or leave blank for a clean photo card..."
                className="w-full p-3 text-xs outline-none resize-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span
                  className="uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Progress
                </span>
                <span className="era-mono" style={{ color: 'var(--era-accent)' }}>
                  {editProgress}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={editProgress}
                onChange={(e) => setEditProgress(Number(e.target.value))}
                className="w-full accent-current cursor-pointer"
                style={{ color: 'var(--era-accent)' }}
              />
              <div className="flex items-center justify-between gap-1">
                {[0, 25, 50, 75, 100].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setEditProgress(v)}
                    className="px-2 py-0.5 text-[10px] font-bold era-mono"
                    style={{
                      backgroundColor:
                        editProgress === v ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                      color:
                        editProgress === v ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                      border: '1px solid var(--era-border)',
                      borderRadius: '6px',
                    }}
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                Board Card Style
              </label>
              <select
                value={editCardStyle}
                onChange={(e) => setEditCardStyle(e.target.value as VisionCardStyle)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {VISION_CARD_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              className="p-3 space-y-2.5"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Vision Photo
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleEditImagePick(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={editUploading}
                    onClick={() => editFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {editUploading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3" />
                    )}
                    {editImageUrl ? 'Replace Photo' : 'Add Photo'}
                  </button>
                  {editImageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditImageUrl('')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-danger)',
                        border: '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <ImageOff className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {editImageUrl ? (
                <div className="relative h-36 w-full overflow-hidden rounded-md border border-black/10">
                  <img
                    src={editImageUrl}
                    alt={editTitle || 'Vision preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  No photo attached. This dream will display as a tactile note or emblem card.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => {
                  const target = editingGoal;
                  setEditingGoal(null);
                  setPendingDelete({ type: 'dream', goal: target });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{ color: 'var(--era-danger)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Dream
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={editSaving}
                  onClick={() => setEditingGoal(null)}
                  className="px-3.5 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving || editUploading || !editTitle.trim()}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================================
          DELETE CONFIRMATION MODAL (DREAMS, STICKERS & BADGES)
          ==================================================================== */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.58)', backdropFilter: 'blur(4px)' }}
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm p-5 space-y-4 shadow-2xl ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1.5px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  color: 'var(--era-danger)',
                }}
              >
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-bold era-display">
                  {pendingDelete.type === 'dream'
                    ? 'Delete this dream/photo from your board?'
                    : 'Remove this sticker/badge from your board?'}
                </h3>
                {pendingDelete.type === 'dream' && (
                  <>
                    <p className="text-xs break-words" style={{ color: 'var(--era-text-secondary)' }}>
                      “{pendingDelete.goal.title}”
                    </p>
                    {pendingDelete.goal.targetDate && (
                      <p
                        className="inline-flex items-center gap-1 text-[10px] era-mono"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        <Calendar className="w-3 h-3" />
                        {pendingDelete.goal.targetDate}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>

            {pendingDelete.type === 'dream' &&
              pendingDelete.goal.imageUrl &&
              !brokenImages[pendingDelete.goal.id] && (
                <div className="h-28 w-full overflow-hidden rounded-md border border-black/10">
                  <img
                    src={pendingDelete.goal.imageUrl}
                    alt={pendingDelete.goal.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-secondary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--era-danger)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal (Upload MP4/WebM/MOV or Paste YouTube / Direct Video Link) */}
      <AddBoardVideoModal
        open={videoModalOpen}
        uid={user?.uid}
        folder="vision"
        cardClass={cardClass}
        onClose={() => setVideoModalOpen(false)}
        onVideoReady={handleVideoReady}
      />
    </div>
  );
};
