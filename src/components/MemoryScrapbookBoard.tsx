import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Film,
  ImageDown,
  Loader2,
  Maximize2,
  Pencil,
  Plus,
  RotateCw,
  Sparkles,
  Stamp,
  Star,
  Sticker,
  StickyNote,
  Trophy,
  Type,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import type { Memory, UniverseId } from '../types';
import type { CustomStickerAsset } from '../services/visionBoardStorage';
import {
  computeDefaultMemoryCardLayout,
  deleteMemoryCustomStickerFromFirestore,
  deleteMemoryElementFromFirestore,
  fetchMemoryBoardFromFirestore,
  fetchMemoryCustomStickersFromFirestore,
  loadMemoryBoardLocal,
  loadMemoryCustomStickersLocal,
  saveMemoryBoardLocal,
  saveMemoryCardLayoutToFirestore,
  saveMemoryCustomStickerToFirestore,
  saveMemoryCustomStickersLocal,
  saveMemoryElementToFirestore,
  type MemoryBoardElement,
  type MemoryBoardPeriod,
  type MemoryBoardState,
  type MemoryCardLayout,
  type StickyNoteColor,
} from '../services/memoryBoardStorage';
import type {
  EmotionSheetStickerDef,
  MemorySheetStickerDef,
  SheetStickerDef,
} from '../utils/stickerSheetSlicer';
import { VisionBoardSurface } from './visionBoardThemes';
import { MemoryStickerImage } from './MemoryStickerImage';
import { EmotionStickerImage } from './EmotionStickerImage';
import { SheetStickerImage } from './SheetStickerImage';
import { DieCutSticker } from './visionBoardStickers';
import { OFFICIAL_ENAMEL_BADGES, PremiumBadge } from './PremiumBadge';
import { MemoryStickerDrawer } from './MemoryStickerDrawer';
import {
  deleteSharedCustomStickerFromFirestore,
  fetchSharedCustomStickersFromFirestore,
  loadSharedCustomStickersLocal,
  mergeCustomStickerLists,
  saveSharedCustomStickerToFirestore,
  saveSharedCustomStickersLocal,
} from '../services/customStickersStorage';
import { exportMemoryScrapbookBoard } from '../utils/memoryBoardExport';
import {
  BoardFormatToolbar,
  clampUnlimitedScale,
  getBoardFontStyleCss,
  normalizeAngle360,
  type BoardTextFormatProps,
} from './BoardFormatToolbar';
import { BoardVideoCard } from './BoardVideoCard';
import { AddBoardVideoModal } from './AddBoardVideoModal';
import {
  deleteLocalBoardVideoIfIdb,
  type ProcessedBoardVideo,
} from '../services/boardMediaService';
import { isDarkBoardTheme } from '../utils/boardExportHelper';

interface MemoryScrapbookBoardProps {
  memories: Memory[];
  todayKey: string;
  selectedYear: number;
  selectedMonth: number;
  cardClass: string;
  buttonClass: string;
  onOpenComposer: (defaultDateKey: string) => void;
  onToggleHighlight: (memoryId: string, nextHighlight: boolean) => void;
  onDeleteMemory: (memoryId: string) => void;
  onOpenLightbox: (item: {
    imageUrl: string;
    title: string;
    caption?: string;
    dateKey?: string;
    category?: string;
  }) => void;
}

const MOOD_META: Record<number, { bg: string; label: string }> = {
  1: { bg: '#64748B', label: 'Heavy (1)' },
  2: { bg: '#F97316', label: 'Low (2)' },
  3: { bg: '#EAB308', label: 'Steady (3)' },
  4: { bg: '#22C55E', label: 'Good (4)' },
  5: { bg: '#8B5CF6', label: 'Radiant (5)' },
};

const STICKY_PALETTE: Record<
  StickyNoteColor,
  { bg: string; lines: string; border: string; ink: string; label: string }
> = {
  butter: {
    bg: '#FEF6C9',
    lines: 'rgba(180, 145, 70, 0.22)',
    border: '#E5CE7B',
    ink: '#3F3116',
    label: 'Butter',
  },
  blush: {
    bg: '#FCE4EC',
    lines: 'rgba(190, 95, 130, 0.2)',
    border: '#E5A8BE',
    ink: '#4A1F31',
    label: 'Blush',
  },
  sage: {
    bg: '#E4F3E5',
    lines: 'rgba(74, 135, 92, 0.2)',
    border: '#A7CFAF',
    ink: '#1E3A28',
    label: 'Sage',
  },
  sky: {
    bg: '#E0F2FE',
    lines: 'rgba(56, 128, 185, 0.2)',
    border: '#9ACCEB',
    ink: '#16354D',
    label: 'Sky',
  },
};

const STICKY_COLOR_ORDER: StickyNoteColor[] = ['butter', 'blush', 'sage', 'sky'];

type SelectedBoardEntity =
  | { kind: 'memory'; id: string }
  | { kind: 'element'; id: string }
  | null;

function parseYmd(dateKey: string): Date {
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekBounds(date: Date): {
  year: number;
  week: number;
  start: Date;
  end: Date;
  startKey: string;
  endKey: string;
} {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffToMon = (d.getDay() + 6) % 7;
  const start = new Date(d);
  start.setDate(d.getDate() - diffToMon);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const thu = new Date(start);
  thu.setDate(start.getDate() + 3);
  const yearStart = new Date(thu.getFullYear(), 0, 1);
  const week = Math.ceil(((thu.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return {
    year: thu.getFullYear(),
    week,
    start,
    end,
    startKey: formatYmd(start),
    endKey: formatYmd(end),
  };
}

/** Decorative metallic rose-gold pushpin rendered atop Torn Sticky Notes */
const RoseGoldPushpin: React.FC = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center"
  >
    <span
      className="w-5 h-5 rounded-full block"
      style={{
        background:
          'radial-gradient(circle at 35% 30%, #FFF1EB 0%, #E7A99A 42%, #B96D60 82%, #7D3F36 100%)',
        boxShadow:
          '0 4px 7px rgba(60, 20, 15, 0.36), inset 0 1px 2px rgba(255, 255, 255, 0.7)',
        border: '1px solid rgba(125, 63, 54, 0.45)',
      }}
    />
  </span>
);

/** Translucent vintage washi tape strip atop Polaroid photo frames */
const VintageWashiTape: React.FC<{ rotateDeg?: number }> = ({ rotateDeg = -2.2 }) => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-5 z-20"
    style={{
      transform: `rotate(${rotateDeg}deg)`,
      background:
        'repeating-linear-gradient(135deg, rgba(235, 198, 168, 0.72) 0px, rgba(235, 198, 168, 0.72) 6px, rgba(255, 244, 232, 0.68) 6px, rgba(255, 244, 232, 0.68) 12px)',
      border: '1px solid rgba(168, 130, 96, 0.35)',
      boxShadow: '0 2px 4px rgba(15, 23, 42, 0.14)',
      clipPath:
        'polygon(0 6%, 4% 0, 96% 4%, 100% 10%, 98% 92%, 95% 100%, 3% 96%, 0 88%)',
    }}
  />
);

export const MemoryScrapbookBoard: React.FC<MemoryScrapbookBoardProps> = ({
  memories,
  todayKey,
  selectedYear,
  selectedMonth,
  cardClass,
  buttonClass,
  onOpenComposer,
  onToggleHighlight,
  onDeleteMemory,
  onOpenLightbox,
}) => {
  const { user, profile } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();

  const [period, setPeriod] = useState<MemoryBoardPeriod>('monthly');
  const [anchorDate, setAnchorDate] = useState<Date>(() => parseYmd(todayKey));
  const [boardState, setBoardState] = useState<MemoryBoardState>({
    cardLayouts: {},
    elements: [],
  });
  const [customStickers, setCustomStickers] = useState<CustomStickerAsset[]>([]);
  const [selected, setSelected] = useState<SelectedBoardEntity>(null);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [stickerDrawerOpen, setStickerDrawerOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'pdf' | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [canvasWidth, setCanvasWidth] = useState(1040);

  const darkBoard = isDarkBoardTheme(theme.id);

  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  // Sync anchorDate year/month if user changes the top year picker
  useEffect(() => {
    setAnchorDate((prev) => {
      if (prev.getFullYear() === selectedYear) return prev;
      return new Date(selectedYear, Math.min(11, Math.max(0, selectedMonth - 1)), 1);
    });
  }, [selectedYear, selectedMonth]);

  // Measure canvas width cleanly
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setCanvasWidth(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Close Download dropdown when clicking outside
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        downloadMenuRef.current &&
        !downloadMenuRef.current.contains(e.target as Node)
      ) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [downloadMenuOpen]);

  // Compute current boardId, human label, default dateKey, and matching memories
  const scopeInfo = useMemo(() => {
    const ymd = formatYmd(anchorDate);
    if (period === 'daily') {
      const label = anchorDate.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
      return {
        boardId: `daily-${ymd}`,
        label,
        defaultDateKey: ymd,
        memories: memories.filter((m) => m.dateKey === ymd),
      };
    }
    if (period === 'weekly') {
      const wb = getIsoWeekBounds(anchorDate);
      const startFmt = wb.start.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      const endFmt = wb.end.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      return {
        boardId: `weekly-${wb.year}-W${String(wb.week).padStart(2, '0')}`,
        label: `Week ${wb.week} · ${startFmt} – ${endFmt}`,
        defaultDateKey: ymd,
        memories: memories.filter((m) => m.dateKey >= wb.startKey && m.dateKey <= wb.endKey),
      };
    }
    if (period === 'monthly') {
      const monthKey = ymd.slice(0, 7);
      const label = anchorDate.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
      return {
        boardId: `monthly-${monthKey}`,
        label,
        defaultDateKey: ymd,
        memories: memories.filter((m) => m.monthKey === monthKey),
      };
    }
    const yr = anchorDate.getFullYear();
    return {
      boardId: `yearly-${yr}`,
      label: `${yr} Annual Memory Board`,
      defaultDateKey: ymd,
      memories: memories.filter((m) => m.year === yr),
    };
  }, [period, anchorDate, memories]);

  // Hydrate board state for active boardId (local first for instant paint, then Firestore sync)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    let cancelled = false;

    const local = loadMemoryBoardLocal(uid, scopeInfo.boardId);
    setBoardState(local);
    setSelected(null);
    setEditingElementId(null);

    void fetchMemoryBoardFromFirestore(uid, scopeInfo.boardId).then((remote) => {
      if (cancelled || !remote) return;
      const merged: MemoryBoardState = {
        cardLayouts: { ...local.cardLayouts, ...remote.cardLayouts },
        elements: remote.elements.length > 0 ? remote.elements : local.elements,
      };
      setBoardState(merged);
      saveMemoryBoardLocal(uid, scopeInfo.boardId, merged);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, scopeInfo.boardId]);

  // Hydrate user's saved custom stickers (merging Memory-specific + shared users/{uid}/customStickers)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    let cancelled = false;
    const localMerged = mergeCustomStickerLists(
      loadMemoryCustomStickersLocal(uid),
      loadSharedCustomStickersLocal(uid)
    );
    setCustomStickers(localMerged);

    void Promise.all([
      fetchMemoryCustomStickersFromFirestore(uid),
      fetchSharedCustomStickersFromFirestore(uid),
    ]).then(([memRemote, sharedRemote]) => {
      if (cancelled) return;
      const merged = mergeCustomStickerLists(sharedRemote, memRemote, localMerged);
      setCustomStickers(merged);
      saveMemoryCustomStickersLocal(uid, merged);
      saveSharedCustomStickersLocal(uid, merged);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const stepPeriod = (dir: -1 | 1) => {
    playThemeTapSound();
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (period === 'daily') next.setDate(prev.getDate() + dir);
      else if (period === 'weekly') next.setDate(prev.getDate() + dir * 7);
      else if (period === 'monthly') next.setMonth(prev.getMonth() + dir);
      else next.setFullYear(prev.getFullYear() + dir);
      return next;
    });
  };

  const persistLocal = useCallback(
    (next: MemoryBoardState) => {
      if (user?.uid) {
        saveMemoryBoardLocal(user.uid, scopeInfo.boardId, next);
      }
    },
    [user?.uid, scopeInfo.boardId]
  );

  const getMaxZIndex = useCallback((): number => {
    let maxZ = 20;
    Object.values(boardState.cardLayouts).forEach((l) => {
      if (l.zIndex > maxZ) maxZ = l.zIndex;
    });
    boardState.elements.forEach((el) => {
      if (el.zIndex > maxZ) maxZ = el.zIndex;
    });
    return maxZ;
  }, [boardState]);

  const getMemoryLayout = useCallback(
    (mem: Memory, idx: number): MemoryCardLayout => {
      const existing = boardState.cardLayouts[mem.id];
      if (existing) return existing;
      return computeDefaultMemoryCardLayout(
        mem.id,
        idx,
        canvasWidth,
        Boolean(mem.imageUrl) && !brokenImages[mem.id]
      );
    },
    [boardState.cardLayouts, canvasWidth, brokenImages]
  );

  const updateMemoryLayout = useCallback(
    (
      mem: Memory,
      idx: number,
      patch: Partial<MemoryCardLayout>,
      commitRemote = false
    ) => {
      setBoardState((prev) => {
        const base =
          prev.cardLayouts[mem.id] ||
          computeDefaultMemoryCardLayout(
            mem.id,
            idx,
            canvasWidth,
            Boolean(mem.imageUrl) && !brokenImages[mem.id]
          );
        const updated: MemoryCardLayout = { ...base, ...patch };
        const next: MemoryBoardState = {
          ...prev,
          cardLayouts: { ...prev.cardLayouts, [mem.id]: updated },
        };
        persistLocal(next);
        if (commitRemote && user?.uid) {
          void saveMemoryCardLayoutToFirestore(user.uid, scopeInfo.boardId, updated);
        }
        return next;
      });
    },
    [canvasWidth, brokenImages, persistLocal, user?.uid, scopeInfo.boardId]
  );

  const updateElement = useCallback(
    (id: string, patch: Partial<MemoryBoardElement>, commitRemote = false) => {
      setBoardState((prev) => {
        let updatedTarget: MemoryBoardElement | null = null;
        const elements = prev.elements.map((el) => {
          if (el.id !== id) return el;
          updatedTarget = { ...el, ...patch };
          return updatedTarget;
        });
        const next: MemoryBoardState = { ...prev, elements };
        persistLocal(next);
        if (commitRemote && updatedTarget && user?.uid) {
          void saveMemoryElementToFirestore(user.uid, scopeInfo.boardId, updatedTarget);
        }
        return next;
      });
    },
    [persistLocal, user?.uid, scopeInfo.boardId]
  );

  const addBoardElement = useCallback(
    (el: MemoryBoardElement) => {
      setBoardState((prev) => {
        const next: MemoryBoardState = {
          ...prev,
          elements: [...prev.elements, el],
        };
        persistLocal(next);
        return next;
      });
      if (user?.uid) {
        void saveMemoryElementToFirestore(user.uid, scopeInfo.boardId, el);
      }
      setSelected({ kind: 'element', id: el.id });
    },
    [persistLocal, user?.uid, scopeInfo.boardId]
  );

  const removeBoardElement = useCallback(
    (id: string) => {
      let removedVideoSrc: string | undefined;
      setBoardState((prev) => {
        const target = prev.elements.find((el) => el.id === id);
        if (target?.type === 'video' && target.src) {
          removedVideoSrc = target.src;
        }
        const next: MemoryBoardState = {
          ...prev,
          elements: prev.elements.filter((el) => el.id !== id),
        };
        persistLocal(next);
        return next;
      });
      if (removedVideoSrc) {
        void deleteLocalBoardVideoIfIdb(removedVideoSrc);
      }
      if (user?.uid) {
        void deleteMemoryElementFromFirestore(user.uid, scopeInfo.boardId, id);
      }
      setSelected((prev) => (prev?.kind === 'element' && prev.id === id ? null : prev));
      setEditingElementId((prev) => (prev === id ? null : prev));
    },
    [persistLocal, user?.uid, scopeInfo.boardId]
  );

  // Spawn center coordinates strictly straight (0° rotation — zero automatic tilt)
  const nextSpawnCoords = (itemW = 140) => {
    const count = boardState.elements.length + scopeInfo.memories.length;
    const baseX = Math.max(28, Math.min(canvasWidth - itemW - 28, Math.round(canvasWidth * 0.38)));
    const offsetX = ((count * 53) % 240) - 110;
    const offsetY = 56 + ((count * 67) % 240);
    return {
      x: Math.max(20, Math.min(canvasWidth - itemW - 20, baseX + offsetX)),
      y: offsetY,
      rotation: 0,
      zIndex: getMaxZIndex() + 1,
    };
  };

  // Quick Add: Free Text Box (straight 0°, draggable, 360° rotatable, unlimited resize, custom color/font)
  const handleAddTextBox = () => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(240);
    const id = `txt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    addBoardElement({
      id,
      type: 'text-box',
      x: spawn.x,
      y: spawn.y,
      rotation: 0,
      scale: 1,
      zIndex: spawn.zIndex,
      width: 240,
      text: 'Type your custom text...',
      color: darkBoard ? '#F5F0E8' : '#1A1A1A',
      fontSize: 24,
      fontFamily: 'handwritten',
      bgColor: 'transparent',
    });
    setEditingElementId(id);
  };

  // Quick Add: Video Card (uploaded MP4/WebM/MOV or YouTube / direct video link)
  const handleVideoReady = (video: ProcessedBoardVideo) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(320);
    const id = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    addBoardElement({
      id,
      type: 'video',
      x: spawn.x,
      y: spawn.y,
      rotation: 0,
      scale: 1,
      zIndex: spawn.zIndex,
      width: 320,
      height: 190,
      src: video.src,
      videoSourceType: video.videoSourceType,
      posterUrl: video.posterUrl,
      youtubeId: video.youtubeId,
      title: video.title,
    });
    notify('Video pinned to board!', video.title, 'success');
  };

  // Quick Add: Torn Sticky Note
  const handleAddStickyNote = () => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(220);
    const noteColor = STICKY_COLOR_ORDER[boardState.elements.length % STICKY_COLOR_ORDER.length];
    const id = `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    addBoardElement({
      id,
      type: 'sticky-note',
      x: spawn.x,
      y: spawn.y,
      rotation: 0,
      scale: 1,
      zIndex: spawn.zIndex,
      title: 'Quick Reflection',
      text: 'Write a favorite little moment, quote, or gratitude note from this day...',
      dateKey: scopeInfo.defaultDateKey,
      noteColor,
      color: STICKY_PALETTE[noteColor].ink,
      fontSize: 19,
      fontFamily: 'handwritten',
    });
    setEditingElementId(id);
  };

  // Quick Add: Vintage Postage Ticket Stamp
  const handleAddTicketStamp = () => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(210);
    const id = `ticket_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    addBoardElement({
      id,
      type: 'ticket-stamp',
      x: spawn.x,
      y: spawn.y,
      rotation: 0,
      scale: 1,
      zIndex: spawn.zIndex,
      title: 'MEMORY PASS',
      text: 'Admit One · Core Memory',
      dateKey: scopeInfo.defaultDateKey,
      stampCode: `ERA-${String(Math.floor(100 + Math.random() * 899))}`,
      color: '#4B3222',
      fontSize: 16,
      fontFamily: 'handwritten',
    });
  };

  // Sticker Drawer Callbacks
  const handleAddMemorySheetSticker = (def: MemorySheetStickerDef) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(115);
    addBoardElement({
      id: `stk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'sheet-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      stickerId: def.id,
      universeId: def.universeId,
      label: def.label,
    });
    notify('Sticker placed', undefined, 'success');
  };

  const handleAddEmotionSticker = (def: EmotionSheetStickerDef) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(118);
    addBoardElement({
      id: `emostk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'emotion-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      stickerId: def.id,
      universeId: def.universeId,
      label: def.label,
    });
    notify('Sticker placed', def.label, 'success');
  };

  const handleAddVisionSheetSticker = (def: SheetStickerDef) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(def.writable ? 150 : 115);
    const id = `vstk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    addBoardElement({
      id,
      type: 'vision-sheet-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: def.writable ? 1.15 : 1,
      zIndex: spawn.zIndex,
      stickerId: def.id,
      universeId: def.universeId,
      label: def.label,
      writable: Boolean(def.writable),
      caption: def.writable ? '' : undefined,
    });
    notify(
      def.writable ? 'Writable sticker placed — double-click to write!' : 'Sticker placed',
      undefined,
      'success'
    );
  };

  const handleAddClassicThemeSticker = (classicStickerId: string, universeId: UniverseId) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(108);
    addBoardElement({
      id: `cst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'classic-theme-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      classicStickerId,
      universeId,
    });
    notify('Sticker placed', undefined, 'success');
  };

  const handleAddEnamelBadge = (badgeUniverseId: UniverseId) => {
    playThemeTapSound();
    const badgeInfo = OFFICIAL_ENAMEL_BADGES.find((b) => b.universeId === badgeUniverseId);
    const spawn = nextSpawnCoords(118);
    addBoardElement({
      id: `bdg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'enamel-badge',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      badgeUniverseId,
      label: badgeInfo?.title || 'Enamel Badge',
    });
    notify('Enamel badge pinned to board!', undefined, 'success');
  };

  const handleAddEmojiSticker = (emoji: string, withBacking: boolean) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(86);
    addBoardElement({
      id: `emo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'emoji-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      emoji,
      withBacking,
    });
  };

  const handleCreateCustomSticker = (asset: CustomStickerAsset, dropImmediately = true) => {
    playThemeTapSound();
    const nextList = mergeCustomStickerLists([asset], customStickers).slice(0, 60);
    setCustomStickers(nextList);
    if (user?.uid) {
      saveMemoryCustomStickersLocal(user.uid, nextList);
      saveSharedCustomStickersLocal(user.uid, nextList);
      void saveMemoryCustomStickerToFirestore(user.uid, asset);
      void saveSharedCustomStickerToFirestore(user.uid, asset);
    }
    if (dropImmediately) {
      const spawn = nextSpawnCoords(120);
      addBoardElement({
        id: `cstk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'custom-sticker',
        x: spawn.x,
        y: spawn.y,
        rotation: spawn.rotation,
        scale: 1,
        zIndex: spawn.zIndex,
        src: asset.dataUrl,
        customStickerId: asset.id,
        label: asset.label,
      });
    }
    notify(
      dropImmediately ? 'Custom sticker placed & saved to My Stickers!' : 'Saved to My Stickers!',
      undefined,
      'success'
    );
  };

  const handleReuseCustomSticker = (asset: CustomStickerAsset) => {
    playThemeTapSound();
    const spawn = nextSpawnCoords(120);
    addBoardElement({
      id: `cstk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'custom-sticker',
      x: spawn.x,
      y: spawn.y,
      rotation: spawn.rotation,
      scale: 1,
      zIndex: spawn.zIndex,
      src: asset.dataUrl,
      customStickerId: asset.id,
      label: asset.label,
    });
  };

  const handleDeleteCustomSticker = (assetId: string) => {
    const nextList = customStickers.filter((c) => c.id !== assetId);
    setCustomStickers(nextList);
    if (user?.uid) {
      saveMemoryCustomStickersLocal(user.uid, nextList);
      saveSharedCustomStickersLocal(user.uid, nextList);
      void deleteMemoryCustomStickerFromFirestore(user.uid, assetId);
      void deleteSharedCustomStickerFromFirestore(user.uid, assetId);
    }
  };

  // Pointer Drag Interaction (for both Memory Cards and Board Elements)
  const startDrag = (
    e: React.PointerEvent,
    target:
      | { kind: 'memory'; mem: Memory; idx: number; layout: MemoryCardLayout }
      | { kind: 'element'; el: MemoryBoardElement }
  ) => {
    if (e.button !== 0) return;
    const elTarget = e.target as HTMLElement;
    if (
      elTarget.closest('button') ||
      elTarget.closest('input') ||
      elTarget.closest('textarea') ||
      elTarget.closest('video') ||
      elTarget.closest('iframe') ||
      elTarget.closest('[data-no-drag="true"]') ||
      elTarget.closest('[data-handle="true"]')
    ) {
      return;
    }

    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = target.kind === 'memory' ? target.layout.x : target.el.x;
    const originY = target.kind === 'memory' ? target.layout.y : target.el.y;
    const nextZ = getMaxZIndex() + 1;

    setSelected(
      target.kind === 'memory'
        ? { kind: 'memory', id: target.mem.id }
        : { kind: 'element', id: target.el.id }
    );

    let lastX = originX;
    let lastY = originY;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      lastX = Math.max(8, Math.min(canvasWidth - 64, originX + dx));
      lastY = Math.max(8, originY + dy);
      if (target.kind === 'memory') {
        updateMemoryLayout(target.mem, target.idx, { x: lastX, y: lastY, zIndex: nextZ }, false);
      } else {
        updateElement(target.el.id, { x: lastX, y: lastY, zIndex: nextZ }, false);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        if (target.kind === 'memory') {
          updateMemoryLayout(target.mem, target.idx, { x: lastX, y: lastY, zIndex: nextZ }, true);
        } else {
          updateElement(target.el.id, { x: lastX, y: lastY, zIndex: nextZ }, true);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Smooth Full 360° Freehand Rotation Handle (NO ANGLE CLAMP)
  const startRotate = (
    e: React.PointerEvent,
    itemRef: HTMLElement | null,
    target:
      | { kind: 'memory'; mem: Memory; idx: number; layout: MemoryCardLayout }
      | { kind: 'element'; el: MemoryBoardElement }
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (!itemRef) return;

    const rect = itemRef.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const originRot = target.kind === 'memory' ? target.layout.rotation : target.el.rotation;
    let lastRot = normalizeAngle360(originRot);

    const onMove = (ev: PointerEvent) => {
      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      const deg = ((angle - startAngle) * 180) / Math.PI;
      lastRot = normalizeAngle360(originRot + deg);
      if (target.kind === 'memory') {
        updateMemoryLayout(target.mem, target.idx, { rotation: lastRot }, false);
      } else {
        updateElement(target.el.id, { rotation: lastRot }, false);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (target.kind === 'memory') {
        updateMemoryLayout(target.mem, target.idx, { rotation: lastRot }, true);
      } else {
        updateElement(target.el.id, { rotation: lastRot }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Smooth Unlimited Corner Scale/Resize Handle (NO RESTRICTIVE CAP: 10% to 1000%)
  const startScale = (
    e: React.PointerEvent,
    target:
      | { kind: 'memory'; mem: Memory; idx: number; layout: MemoryCardLayout }
      | { kind: 'element'; el: MemoryBoardElement }
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const originScale = target.kind === 'memory' ? target.layout.scale : target.el.scale;
    let lastScale = originScale;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const delta = (dx + dy) * 0.55;
      lastScale = clampUnlimitedScale(originScale + delta / 180);
      if (target.kind === 'memory') {
        updateMemoryLayout(target.mem, target.idx, { scale: lastScale }, false);
      } else {
        updateElement(target.el.id, { scale: lastScale }, false);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (target.kind === 'memory') {
        updateMemoryLayout(target.mem, target.idx, { scale: lastScale }, true);
      } else {
        updateElement(target.el.id, { scale: lastScale }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Single-Page PNG / PDF Export
  const handleExportBoard = async (format: 'png' | 'pdf') => {
    if (!boardContainerRef.current || exportingFormat) return;
    playThemeTapSound();
    setDownloadMenuOpen(false);
    setSelected(null);
    setEditingElementId(null);
    setExportingFormat(format);

    // Wait a tick so selection halos & toolbars fully unmount before capture
    await new Promise((r) => window.setTimeout(r, 80));

    try {
      await exportMemoryScrapbookBoard({
        boardEl: boardContainerRef.current,
        format,
        period,
        periodLabel: scopeInfo.label,
        universeId: theme.id,
        universeName: theme.name,
        displayName: profile?.displayName || user?.displayName || undefined,
        uid: user?.uid,
      });
      notify(
        format === 'pdf' ? 'Single-Page PDF downloaded!' : 'Scrapbook PNG downloaded!',
        `${scopeInfo.label} saved cleanly on one continuous page.`,
        'success'
      );
    } catch (err) {
      notify(
        'Board export failed',
        err instanceof Error ? err.message : 'Please try exporting again.',
        'danger'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  // Dynamic continuous canvas height so dragged/scaled items, videos & text boxes always fit comfortably
  const canvasHeight = useMemo(() => {
    let maxBottom = 640;
    scopeInfo.memories.forEach((mem, idx) => {
      const l = getMemoryLayout(mem, idx);
      const bottom = l.y + 420 * l.scale;
      if (bottom > maxBottom) maxBottom = bottom;
    });
    boardState.elements.forEach((el) => {
      const h =
        el.type === 'video'
          ? (el.height || 190) + 56
          : el.type === 'sticky-note'
            ? 250
            : el.type === 'text-box'
              ? 160
              : el.type === 'ticket-stamp'
                ? 170
                : 150;
      const bottom = el.y + h * el.scale + 56;
      if (bottom > maxBottom) maxBottom = bottom;
    });
    return Math.ceil(maxBottom + 80);
  }, [scopeInfo.memories, boardState.elements, getMemoryLayout]);

  const isBoardEmpty = scopeInfo.memories.length === 0 && boardState.elements.length === 0;

  // Render unified floating formatting & transform toolbar for the selected memory card or board element
  const renderSelectedToolbar = () => {
    if (!selected || exportingFormat) return null;

    if (selected.kind === 'memory') {
      const idx = scopeInfo.memories.findIndex((m) => m.id === selected.id);
      if (idx < 0) return null;
      const mem = scopeInfo.memories[idx];
      const layout = getMemoryLayout(mem, idx);
      const hasImg = Boolean(mem.imageUrl) && !brokenImages[mem.id];
      const displayAs = layout.displayAs || (hasImg ? 'polaroid' : 'sticky-note');
      const stickyTone = STICKY_PALETTE[STICKY_COLOR_ORDER[idx % STICKY_COLOR_ORDER.length]];
      const defaultColor = displayAs === 'polaroid' ? '#1A1A1A' : stickyTone.ink;

      return (
        <BoardFormatToolbar
          title={mem.title}
          rotation={layout.rotation}
          scale={layout.scale}
          onChangeRotation={(deg, commit) =>
            updateMemoryLayout(mem, idx, { rotation: normalizeAngle360(deg) }, commit)
          }
          onChangeScale={(sc, commit) =>
            updateMemoryLayout(mem, idx, { scale: clampUnlimitedScale(sc) }, commit)
          }
          onBringFront={() =>
            updateMemoryLayout(mem, idx, { zIndex: getMaxZIndex() + 1 }, true)
          }
          onSendBack={() =>
            updateMemoryLayout(mem, idx, { zIndex: Math.max(4, layout.zIndex - 5) }, true)
          }
          onDelete={() => onDeleteMemory(mem.id)}
          extraActions={
            <>
              <span className="w-px h-4 bg-white/20" />
              <button
                type="button"
                onClick={() =>
                  updateMemoryLayout(
                    mem,
                    idx,
                    { displayAs: displayAs === 'polaroid' ? 'sticky-note' : 'polaroid' },
                    true
                  )
                }
                title={displayAs === 'polaroid' ? 'Switch to Torn Sticky Note' : 'Switch to Polaroid'}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
              >
                {displayAs === 'polaroid' ? (
                  <StickyNote className="w-3.5 h-3.5" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onToggleHighlight(mem.id, !mem.highlight)}
                title={mem.highlight ? 'Unmark highlight' : 'Mark highlight'}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
                style={{ color: mem.highlight ? '#FACC15' : undefined }}
              >
                <Star className="w-3.5 h-3.5" fill={mem.highlight ? 'currentColor' : 'none'} />
              </button>
            </>
          }
          textFormat={{
            color: layout.textColor || defaultColor,
            fontSize: layout.fontSize ?? 18,
            fontFamily: layout.fontFamily || 'handwritten',
            onChangeColor: (c) => updateMemoryLayout(mem, idx, { textColor: c }, true),
            onChangeFontSize: (fs) => updateMemoryLayout(mem, idx, { fontSize: fs }, true),
            onChangeFontFamily: (ff) => updateMemoryLayout(mem, idx, { fontFamily: ff }, true),
          }}
        />
      );
    }

    const el = boardState.elements.find((item) => item.id === selected.id);
    if (!el) return null;

    const elTitle =
      el.type === 'text-box'
        ? 'Text Box'
        : el.type === 'video'
          ? el.title || 'Video'
          : el.type === 'sticky-note'
            ? el.title || 'Sticky Note'
            : el.type === 'ticket-stamp'
              ? el.title || 'Ticket Stamp'
              : el.label || 'Sticker';

    const noteColor: StickyNoteColor = el.noteColor || 'butter';
    const notePalette = STICKY_PALETTE[noteColor];
    const supportsTextFormat =
      el.type === 'text-box' ||
      el.type === 'sticky-note' ||
      el.type === 'ticket-stamp' ||
      (el.type === 'vision-sheet-sticker' && Boolean(el.writable));

    const textFormat: BoardTextFormatProps | undefined = supportsTextFormat
      ? {
          color:
            el.color ||
            (el.type === 'sticky-note'
              ? notePalette.ink
              : el.type === 'ticket-stamp'
                ? '#4B3222'
                : el.type === 'vision-sheet-sticker'
                  ? '#1A1A1A'
                  : darkBoard
                    ? '#F5F0E8'
                    : '#1A1A1A'),
          fontSize:
            el.fontSize ??
            (el.type === 'text-box'
              ? 24
              : el.type === 'sticky-note'
                ? 19
                : el.type === 'ticket-stamp'
                  ? 16
                  : 15),
          fontFamily: el.fontFamily || 'handwritten',
          bgColor: el.bgColor || 'transparent',
          showBgToggle: el.type === 'text-box',
          onChangeColor: (c) => updateElement(el.id, { color: c }, true),
          onChangeFontSize: (fs) => updateElement(el.id, { fontSize: fs }, true),
          onChangeFontFamily: (ff) => updateElement(el.id, { fontFamily: ff }, true),
          onChangeBgColor:
            el.type === 'text-box'
              ? (bg) => updateElement(el.id, { bgColor: bg }, true)
              : undefined,
        }
      : undefined;

    return (
      <BoardFormatToolbar
        title={elTitle}
        rotation={el.rotation}
        scale={el.scale}
        onChangeRotation={(deg, commit) =>
          updateElement(el.id, { rotation: normalizeAngle360(deg) }, commit)
        }
        onChangeScale={(sc, commit) =>
          updateElement(el.id, { scale: clampUnlimitedScale(sc) }, commit)
        }
        onBringFront={() => updateElement(el.id, { zIndex: getMaxZIndex() + 1 }, true)}
        onSendBack={() =>
          updateElement(el.id, { zIndex: Math.max(4, el.zIndex - 5) }, true)
        }
        onDelete={() => removeBoardElement(el.id)}
        extraActions={
          <>
            {supportsTextFormat && (
              <>
                <span className="w-px h-4 bg-white/20" />
                <button
                  type="button"
                  onClick={() =>
                    setEditingElementId((prev) => (prev === el.id ? null : el.id))
                  }
                  title="Edit text"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
                  style={{
                    backgroundColor:
                      editingElementId === el.id ? 'rgba(56, 189, 248, 0.25)' : undefined,
                    color: editingElementId === el.id ? '#7DD3FC' : undefined,
                  }}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Text
                </button>
              </>
            )}
            {el.type === 'sticky-note' && (
              <button
                type="button"
                onClick={() => {
                  const idx = STICKY_COLOR_ORDER.indexOf(noteColor);
                  const next = STICKY_COLOR_ORDER[(idx + 1) % STICKY_COLOR_ORDER.length];
                  updateElement(el.id, { noteColor: next }, true);
                }}
                title={`Cycle paper color (${notePalette.label})`}
                className="w-4 h-4 rounded-full mx-1 border border-white/60"
                style={{ backgroundColor: notePalette.bg }}
              />
            )}
          </>
        }
        textFormat={textFormat}
      />
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Scrapbook Period & Action Control Bar */}
      <div
        className={`p-3.5 sm:p-4 flex flex-col gap-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Daily / Weekly / Monthly / Yearly Period Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: 'Yearly' },
              ] as const
            ).map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setPeriod(p.id);
                  }}
                  className="px-3 py-1.5 text-xs font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                    color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Date Range Navigator */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              aria-label={`Previous ${period}`}
              className="p-1.5 transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span
              className="px-2.5 py-1 text-xs font-bold era-display whitespace-nowrap"
              style={{ color: 'var(--era-text-primary)' }}
            >
              {scopeInfo.label}
            </span>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              aria-label={`Next ${period}`}
              className="p-1.5 transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setAnchorDate(parseYmd(todayKey));
              }}
              className="px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-secondary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Today
            </button>
          </div>
        </div>

        {/* Scrapbook Studio Action Buttons */}
        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--era-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                onOpenComposer(scopeInfo.defaultDateKey);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Photo / Memory
            </button>

            <button
              type="button"
              onClick={handleAddTextBox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Type className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              + Add Text
            </button>

            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Film className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              + Add Video
            </button>

            <button
              type="button"
              onClick={handleAddStickyNote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              + Sticky Note
            </button>

            <button
              type="button"
              onClick={handleAddTicketStamp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Stamp className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              + Ticket Stamp
            </button>

            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setStickerDrawerOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: stickerDrawerOpen
                  ? 'var(--era-accent)'
                  : 'var(--era-accent-soft)',
                color: stickerDrawerOpen ? 'var(--era-accent-text)' : 'var(--era-accent)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Sticker className="w-3.5 h-3.5" />
              {stickerDrawerOpen ? 'Hide Stickers & Badges' : '+ Stickers & Badges'}
            </button>
          </div>

          {/* Single-Page PNG / PDF Export Dropdown */}
          <div className="relative" ref={downloadMenuRef}>
            <button
              type="button"
              disabled={Boolean(exportingFormat)}
              onClick={() => {
                playThemeTapSound();
                setDownloadMenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-55"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1.5px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {exportingFormat ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--era-accent)' }} />
              ) : (
                <Download className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              )}
              {exportingFormat ? `Exporting ${exportingFormat.toUpperCase()}...` : 'Download PNG / PDF'}
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </button>

            {downloadMenuOpen && (
              <div
                className="absolute right-0 mt-2 w-64 p-1.5 z-40 space-y-1"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1.5px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-card)',
                  boxShadow: 'var(--era-card-shadow)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void handleExportBoard('png')}
                  className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <ImageDown className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--era-accent)' }} />
                  <div>
                    <p className="text-xs font-bold">Export as Single-Page Board (PNG)</p>
                    <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                      Retina 2× image with themed scrapbook frame
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportBoard('pdf')}
                  className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <FileText className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--era-accent)' }} />
                  <div>
                    <p className="text-xs font-bold">Export as Single-Page Board (PDF)</p>
                    <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                      Custom single-page layout — never splits across pages
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Collapsible Stickers & Enamel Badges Studio (Exact Vision Studio + All Memories Stickers) */}
      <MemoryStickerDrawer
        open={stickerDrawerOpen}
        activeUniverseId={theme.id}
        customStickers={customStickers}
        cardClass={cardClass}
        onClose={() => setStickerDrawerOpen(false)}
        onAddMemorySticker={handleAddMemorySheetSticker}
        onAddEmotionSticker={handleAddEmotionSticker}
        onAddVisionSheetSticker={handleAddVisionSheetSticker}
        onAddClassicThemeSticker={handleAddClassicThemeSticker}
        onAddBadge={handleAddEnamelBadge}
        onAddEmojiSticker={handleAddEmojiSticker}
        onCreateCustomSticker={handleCreateCustomSticker}
        onReuseCustomSticker={handleReuseCustomSticker}
        onDeleteCustomSticker={handleDeleteCustomSticker}
      />

      {/* ================= CONTINUOUS TACTILE SCRAPBOOK BOARD CANVAS ================= */}
      <div
        ref={boardContainerRef}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
            setSelected(null);
            setEditingElementId(null);
          }
        }}
        className="relative w-full overflow-hidden select-none"
        style={{
          minHeight: `${canvasHeight}px`,
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <VisionBoardSurface universeId={theme.id}>
          {renderSelectedToolbar()}
          <div
            data-canvas-bg="true"
            className="relative w-full"
            style={{ minHeight: `${canvasHeight}px` }}
          >
            {/* Subtle Scrapbook Header Ribbon Pinned Top-Left (Explicit solid high-contrast colors for crisp exports) */}
            <div
              data-canvas-bg="true"
              className="pointer-events-none absolute top-3 left-4 right-4 flex items-center justify-between gap-2 z-[2]"
            >
              <span
                data-export-solid="true"
                className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] era-mono"
                style={{
                  backgroundColor: darkBoard ? '#111827' : '#FFFDF8',
                  color: darkBoard ? '#F5F0E8' : '#1A1A1A',
                  border: darkBoard
                    ? '1px solid rgba(255, 255, 255, 0.25)'
                    : '1px solid rgba(120, 98, 76, 0.35)',
                  borderRadius: 'var(--era-radius-input)',
                  lineHeight: 1.4,
                }}
              >
                {period.toUpperCase()} BOARD · {scopeInfo.label}
              </span>
              <span
                data-export-solid="true"
                className="hidden sm:inline-block px-2.5 py-1 text-[10px] font-semibold era-mono"
                style={{
                  backgroundColor: darkBoard ? '#111827' : '#FFFDF8',
                  color: darkBoard ? '#E2E8F0' : '#334155',
                  border: darkBoard
                    ? '1px solid rgba(255, 255, 255, 0.2)'
                    : '1px solid rgba(120, 98, 76, 0.28)',
                  borderRadius: 'var(--era-radius-input)',
                  lineHeight: 1.4,
                }}
              >
                {scopeInfo.memories.length}{' '}
                {scopeInfo.memories.length === 1 ? 'memory' : 'memories'} ·{' '}
                {boardState.elements.length} items &amp; notes
              </span>
            </div>

            {/* Empty Board Welcome Prompt (hidden during export if user exports blank board) */}
            {isBoardEmpty && (
              <div
                data-export-hide="true"
                className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
              >
                <div
                  className="pointer-events-auto max-w-md w-full p-6 text-center space-y-3"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    color: 'var(--era-text-primary)',
                    border: '1.5px dashed var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-card)',
                    boxShadow: 'var(--era-card-shadow)',
                  }}
                >
                  <Sparkles className="w-7 h-7 mx-auto" style={{ color: 'var(--era-accent)' }} />
                  <h3 className="text-base font-extrabold era-display">
                    Your {scopeInfo.label} Scrapbook Board is Ready
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    Pin Polaroid photo memories, torn sticky notes, vintage ticket stamps, or
                    exact {theme.name} stickers anywhere on this tactile canvas. Drag, tilt, and
                    layer freely!
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenComposer(scopeInfo.defaultDateKey)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Capture Memory
                    </button>
                    <button
                      type="button"
                      onClick={handleAddStickyNote}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <StickyNote className="w-3.5 h-3.5" />
                      Pin Sticky Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setStickerDrawerOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <Sticker className="w-3.5 h-3.5" />
                      Add Stickers
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ================= MEMORY CARDS (POLAROIDS & TORN STICKY NOTES) ================= */}
            {scopeInfo.memories.map((mem, idx) => {
              const layout = getMemoryLayout(mem, idx);
              const hasImg = Boolean(mem.imageUrl) && !brokenImages[mem.id];
              const isSelected = selected?.kind === 'memory' && selected.id === mem.id;
              const moodInfo = MOOD_META[mem.mood] || MOOD_META[4];
              const displayAs = layout.displayAs || (hasImg ? 'polaroid' : 'sticky-note');

              return (
                <MemoryCanvasCard
                  key={mem.id}
                  mem={mem}
                  idx={idx}
                  layout={layout}
                  hasImg={hasImg}
                  displayAs={displayAs}
                  isSelected={isSelected}
                  moodInfo={moodInfo}
                  onStartDrag={(e) =>
                    startDrag(e, { kind: 'memory', mem, idx, layout })
                  }
                  onStartRotate={(e, node) =>
                    startRotate(e, node, { kind: 'memory', mem, idx, layout })
                  }
                  onStartScale={(e) =>
                    startScale(e, { kind: 'memory', mem, idx, layout })
                  }
                  onImageError={() =>
                    setBrokenImages((prev) => ({ ...prev, [mem.id]: true }))
                  }
                  onZoomPhoto={() =>
                    onOpenLightbox({
                      imageUrl: mem.imageUrl,
                      title: mem.title,
                      caption: mem.caption,
                      dateKey: mem.dateKey,
                      category: mem.category,
                    })
                  }
                />
              );
            })}

            {/* ================= BOARD ELEMENTS (STICKERS, STICKY NOTES, TEXT, VIDEOS, STAMPS) ================= */}
            {boardState.elements.map((el) => {
              const isSelected = selected?.kind === 'element' && selected.id === el.id;
              const isEditing = editingElementId === el.id;
              return (
                <BoardCanvasElement
                  key={el.id}
                  el={el}
                  darkBoard={darkBoard}
                  isSelected={isSelected}
                  isEditing={isEditing}
                  onStartDrag={(e) => startDrag(e, { kind: 'element', el })}
                  onStartRotate={(e, node) =>
                    startRotate(e, node, { kind: 'element', el })
                  }
                  onStartScale={(e) => startScale(e, { kind: 'element', el })}
                  onToggleEdit={() =>
                    setEditingElementId((prev) => (prev === el.id ? null : el.id))
                  }
                  onPatch={(patch, commit) => updateElement(el.id, patch, commit)}
                />
              );
            })}
          </div>
        </VisionBoardSurface>
      </div>

      {/* Add Video Modal (Upload MP4/WebM/MOV or Paste YouTube / Direct Video Link) */}
      <AddBoardVideoModal
        open={videoModalOpen}
        uid={user?.uid}
        folder="memories"
        cardClass={cardClass}
        onClose={() => setVideoModalOpen(false)}
        onVideoReady={handleVideoReady}
      />
    </div>
  );
};

// ============================================================================
// SUB-COMPONENT: DRAGGABLE MEMORY CARD (POLAROID FRAME OR TORN STICKY NOTE)
// ============================================================================

interface MemoryCanvasCardProps {
  mem: Memory;
  idx: number;
  layout: MemoryCardLayout;
  hasImg: boolean;
  displayAs: 'polaroid' | 'sticky-note';
  isSelected: boolean;
  moodInfo: { bg: string; label: string };
  onStartDrag: (e: React.PointerEvent) => void;
  onStartRotate: (e: React.PointerEvent, node: HTMLElement | null) => void;
  onStartScale: (e: React.PointerEvent) => void;
  onImageError: () => void;
  onZoomPhoto: () => void;
}

const MemoryCanvasCard: React.FC<MemoryCanvasCardProps> = ({
  mem,
  idx,
  layout,
  hasImg,
  displayAs,
  isSelected,
  moodInfo,
  onStartDrag,
  onStartRotate,
  onStartScale,
  onImageError,
  onZoomPhoto,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stickyTone = STICKY_PALETTE[STICKY_COLOR_ORDER[idx % STICKY_COLOR_ORDER.length]];
  const captionFontCss = getBoardFontStyleCss(layout.fontFamily || 'handwritten');
  const captionFontSize = layout.fontSize ?? 18;
  const polaroidCaptionColor = layout.textColor || '#1A1A1A';
  const stickyCaptionColor = layout.textColor || stickyTone.ink;

  return (
    <div
      ref={wrapperRef}
      onPointerDown={onStartDrag}
      className="absolute cursor-grab active:cursor-grabbing"
      style={{
        left: `${layout.x}px`,
        top: `${layout.y}px`,
        zIndex: layout.zIndex,
        width: displayAs === 'polaroid' ? '268px' : '248px',
        transform: `rotate(${layout.rotation}deg) scale(${layout.scale})`,
        transformOrigin: 'center center',
        touchAction: 'none',
      }}
    >
      {/* Polaroid Photo Card OR Torn Sticky Note Card */}
      {displayAs === 'polaroid' ? (
        <article
          data-export-polaroid="true"
          className="relative p-3 pb-5 transition-shadow"
          style={{
            backgroundColor: '#FFFDF8',
            color: '#1A1A1A',
            border: isSelected ? '2px solid #38BDF8' : '1px solid rgba(120, 98, 76, 0.28)',
            borderRadius: '4px',
            boxShadow: isSelected
              ? '0 16px 32px rgba(15, 23, 42, 0.28)'
              : '0 10px 22px rgba(15, 23, 42, 0.2)',
            overflow: 'visible',
          }}
        >
          <VintageWashiTape rotateDeg={0} />

          {/* Uncropped Photo Window */}
          <div
            className="relative aspect-[4/3] w-full overflow-hidden"
            style={{
              backgroundColor: '#F3ECE1',
              border: '1px solid rgba(120, 98, 76, 0.2)',
            }}
          >
            {hasImg ? (
              <>
                <img
                  src={mem.imageUrl}
                  alt={mem.title}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={onImageError}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  data-export-hide="true"
                  onClick={onZoomPhoto}
                  aria-label={`Zoom ${mem.title}`}
                  className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-white/85 text-slate-800 shadow hover:scale-105 transition-transform"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
              </>
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-3 text-center"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(244, 224, 212, 0.85), rgba(235, 217, 232, 0.85))',
                }}
              >
                {mem.category === 'achievement' ? (
                  <Trophy className="w-6 h-6 text-amber-700" />
                ) : mem.category === 'milestone' ? (
                  <Award className="w-6 h-6 text-rose-700" />
                ) : (
                  <Camera className="w-6 h-6 text-rose-600" />
                )}
                <span className="text-[10px] font-bold uppercase tracking-widest text-stone-700">
                  {mem.category}
                </span>
              </div>
            )}
          </div>

          {/* Polaroid Bottom Handwritten Chin (Zero clipping, solid high-contrast text) */}
          <div
            data-export-caption="true"
            className="pt-3 px-0.5 space-y-1.5"
            style={{ overflow: 'visible', paddingBottom: '8px' }}
          >
            <div className="flex items-start justify-between gap-2">
              <h4
                data-export-text="true"
                className="text-sm font-extrabold break-words"
                style={{ color: '#1A1A1A', lineHeight: 1.4, overflow: 'visible' }}
              >
                {mem.title}
              </h4>
              <span
                className="text-[10px] font-mono shrink-0 pt-0.5"
                style={{ color: '#475569', lineHeight: 1.4 }}
              >
                {mem.dateKey}
              </span>
            </div>

            {mem.caption && (
              <p
                data-export-text="true"
                className="whitespace-pre-wrap break-words"
                style={{
                  fontFamily: captionFontCss.fontFamily,
                  fontWeight: captionFontCss.fontWeight,
                  fontSize: `${captionFontSize}px`,
                  color: polaroidCaptionColor,
                  lineHeight: 1.4,
                  paddingBottom: '8px',
                  overflow: 'visible',
                }}
              >
                {mem.caption}
              </p>
            )}

            <div className="pt-1 flex items-center justify-between gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-full"
                style={{
                  backgroundColor: '#F5EDE4',
                  color: '#3B2F26',
                  border: '1px solid rgba(140, 114, 92, 0.35)',
                  lineHeight: 1.4,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: moodInfo.bg }}
                />
                {moodInfo.label} · {mem.category}
              </span>
              {mem.highlight && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />}
            </div>
          </div>
        </article>
      ) : (
        /* TORN STICKY NOTE VARIANT WITH ROSE-GOLD PUSHPIN */
        <article
          className="relative px-4 pt-5 pb-7 transition-shadow"
          style={{
            backgroundColor: stickyTone.bg,
            color: stickyTone.ink,
            backgroundImage: `repeating-linear-gradient(transparent, transparent 23px, ${stickyTone.lines} 24px)`,
            border: isSelected ? '2px solid #38BDF8' : `1px solid ${stickyTone.border}`,
            boxShadow: isSelected
              ? '0 16px 30px rgba(15, 23, 42, 0.25)'
              : '0 8px 18px rgba(15, 23, 42, 0.18)',
            clipPath:
              'polygon(0 0, 100% 0, 100% 94%, 93% 98%, 85% 95%, 76% 99%, 67% 95%, 56% 100%, 45% 96%, 34% 99%, 22% 95%, 12% 99%, 4% 95%, 0 98%)',
          }}
        >
          <RoseGoldPushpin />
          <div data-export-caption="true" className="space-y-1.5" style={{ paddingBottom: '8px' }}>
            <div className="flex items-start justify-between gap-2">
              <h4
                data-export-text="true"
                className="text-sm font-extrabold break-words"
                style={{ color: stickyTone.ink, lineHeight: 1.4 }}
              >
                {mem.title}
              </h4>
              <span
                className="text-[10px] font-mono shrink-0"
                style={{ color: stickyTone.ink, lineHeight: 1.4 }}
              >
                {mem.dateKey}
              </span>
            </div>
            {mem.caption && (
              <p
                data-export-text="true"
                className="whitespace-pre-wrap break-words"
                style={{
                  fontFamily: captionFontCss.fontFamily,
                  fontWeight: captionFontCss.fontWeight,
                  fontSize: `${captionFontSize}px`,
                  color: stickyCaptionColor,
                  lineHeight: 1.4,
                  paddingBottom: '8px',
                  overflow: 'visible',
                }}
              >
                {mem.caption}
              </p>
            )}
            <div className="pt-1.5 flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-full"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.85)',
                  color: stickyTone.ink,
                  lineHeight: 1.4,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: moodInfo.bg }}
                />
                {moodInfo.label} · {mem.category}
              </span>
            </div>
          </div>
        </article>
      )}

      {/* Direct Full 360° Rotate & Unlimited Resize Handles when Selected */}
      {isSelected && (
        <>
          <button
            type="button"
            data-handle="true"
            data-export-hide="true"
            onPointerDown={(e) => onStartRotate(e, wrapperRef.current)}
            title="Drag to rotate freely (0°–360°)"
            aria-label="Drag to rotate 360 degrees"
            className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center cursor-grab shadow-md"
            style={{
              backgroundColor: '#0F172A',
              color: '#38BDF8',
              border: '2px solid #38BDF8',
            }}
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-handle="true"
            data-export-hide="true"
            onPointerDown={onStartScale}
            title="Drag corner to resize freely (no limit)"
            aria-label="Drag to resize"
            className="absolute -bottom-3 -right-3 w-6 h-6 rounded-full flex items-center justify-center cursor-nwse-resize shadow-md"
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
    </div>
  );
};

// ============================================================================
// SUB-COMPONENT: DRAGGABLE STICKERS, TORN STICKY NOTES & POSTAGE TICKET STAMPS
// ============================================================================

interface BoardCanvasElementProps {
  el: MemoryBoardElement;
  darkBoard: boolean;
  isSelected: boolean;
  isEditing: boolean;
  onStartDrag: (e: React.PointerEvent) => void;
  onStartRotate: (e: React.PointerEvent, node: HTMLElement | null) => void;
  onStartScale: (e: React.PointerEvent) => void;
  onToggleEdit: () => void;
  onPatch: (patch: Partial<MemoryBoardElement>, commit: boolean) => void;
}

const BoardCanvasElement: React.FC<BoardCanvasElementProps> = ({
  el,
  darkBoard,
  isSelected,
  isEditing,
  onStartDrag,
  onStartRotate,
  onStartScale,
  onToggleEdit,
  onPatch,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const noteColor: StickyNoteColor = el.noteColor || 'butter';
  const notePalette = STICKY_PALETTE[noteColor];
  const fontCss = getBoardFontStyleCss(el.fontFamily || 'handwritten');

  return (
    <div
      ref={wrapperRef}
      onPointerDown={onStartDrag}
      className="absolute cursor-grab active:cursor-grabbing"
      style={{
        left: `${el.x}px`,
        top: `${el.y}px`,
        zIndex: el.zIndex,
        transform: `rotate(${el.rotation}deg) scale(${el.scale})`,
        transformOrigin: 'center center',
        touchAction: 'none',
      }}
    >
      {/* 1. EXACT THEME MEMORY STICKER */}
      {el.type === 'sheet-sticker' && el.stickerId && (
        <div
          className="p-1 rounded-lg"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <MemoryStickerImage
            stickerId={el.stickerId}
            alt={el.label}
            className="w-[108px] h-[108px]"
          />
        </div>
      )}

      {/* 1A. ULTIMATE EMOTION & LIFE STICKER */}
      {el.type === 'emotion-sticker' && el.stickerId && (
        <div
          className="p-1 rounded-lg"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <EmotionStickerImage
            stickerId={el.stickerId}
            alt={el.label}
            className="w-[112px] h-[112px]"
          />
        </div>
      )}

      {/* 1B. ILLUSTRATED DIE-CUT STICKER (WITH OPTIONAL WRITABLE CAPTION) */}
      {el.type === 'vision-sheet-sticker' && el.stickerId && (
        <div
          className="relative p-1 rounded-lg flex flex-col items-center"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
          onDoubleClick={() => {
            if (el.writable) onToggleEdit();
          }}
        >
          <SheetStickerImage stickerId={el.stickerId} size={el.writable ? 124 : 104} />
          {el.writable && (
            isEditing ? (
              <div
                className="mt-1.5 w-40 p-1.5 rounded-lg shadow-lg space-y-1"
                data-export-hide="true"
                data-no-drag="true"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1.5px solid var(--era-accent)',
                }}
              >
                <input
                  type="text"
                  maxLength={80}
                  autoFocus
                  value={el.caption || ''}
                  onChange={(e) => onPatch({ caption: e.target.value }, false)}
                  onBlur={() => onPatch({}, true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onPatch({}, true);
                      onToggleEdit();
                    }
                  }}
                  placeholder="Write caption..."
                  className="w-full px-1.5 py-1 text-xs rounded outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    onPatch({}, true);
                    onToggleEdit();
                  }}
                  className="w-full py-0.5 text-[10px] font-bold rounded"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                  }}
                >
                  Save Note
                </button>
              </div>
            ) : el.caption ? (
              <span
                data-export-text="true"
                className="mt-0.5 px-2.5 py-1 rounded max-w-[180px] text-center break-words shadow-sm"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontSize: `${el.fontSize ?? 15}px`,
                  backgroundColor:
                    (el.color || '#1A1A1A').toUpperCase() === '#FFFFFF'
                      ? 'rgba(15, 23, 42, 0.85)'
                      : 'rgba(255, 253, 248, 0.95)',
                  color: el.color || '#1A1A1A',
                  border: '1px solid rgba(120, 98, 76, 0.25)',
                  lineHeight: 1.4,
                  paddingBottom: '6px',
                  overflow: 'visible',
                }}
              >
                {el.caption}
              </span>
            ) : isSelected ? (
              <button
                type="button"
                data-export-hide="true"
                onClick={onToggleEdit}
                className="mt-1 px-2 py-0.5 rounded text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-accent)',
                  border: '1px solid var(--era-border-strong)',
                }}
              >
                + Write caption
              </button>
            ) : null
          )}
        </div>
      )}

      {/* 1C. CLASSIC THEME LABEL STICKER */}
      {el.type === 'classic-theme-sticker' && el.classicStickerId && (
        <div
          className="p-1 rounded-lg"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <DieCutSticker stickerId={el.classicStickerId} size={96} />
        </div>
      )}

      {/* 1D. OFFICIAL COLLECTIBLE ENAMEL BADGE */}
      {el.type === 'enamel-badge' && el.badgeUniverseId && (
        <div
          className="p-1 rounded-lg"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <PremiumBadge universeId={el.badgeUniverseId} size={102} />
        </div>
      )}

      {/* 2. EMOJI DIE-CUT STICKER */}
      {el.type === 'emoji-sticker' && el.emoji && (
        <div
          className="flex items-center justify-center w-20 h-20 rounded-full"
          style={{
            backgroundColor: el.withBacking ? '#FFFFFF' : 'transparent',
            boxShadow: el.withBacking
              ? '0 6px 14px rgba(15, 23, 42, 0.22)'
              : 'none',
            border: el.withBacking ? '4px solid #FFFFFF' : 'none',
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <span
            className="text-5xl leading-none"
            style={{
              filter: el.withBacking
                ? 'none'
                : 'drop-shadow(0 3px 6px rgba(15,23,42,0.28))',
            }}
          >
            {el.emoji}
          </span>
        </div>
      )}

      {/* 3. CUSTOM PHOTO -> DIE-CUT STICKER */}
      {el.type === 'custom-sticker' && el.src && (
        <div
          className="p-1 rounded-lg"
          style={{
            outline: isSelected ? '2px dashed #38BDF8' : 'none',
            outlineOffset: '3px',
          }}
        >
          <img
            src={el.src}
            alt={el.label || 'Custom photo sticker'}
            draggable={false}
            className="w-[122px] h-[122px] object-contain"
            style={{
              filter: 'drop-shadow(0 5px 10px rgba(15, 23, 42, 0.26))',
            }}
          />
        </div>
      )}

      {/* 4. TORN STICKY NOTE WITH ROSE-GOLD PUSHPIN */}
      {el.type === 'sticky-note' && (
        <div
          className="relative w-[224px] px-4 pt-5 pb-7"
          style={{
            backgroundColor: notePalette.bg,
            color: el.color || notePalette.ink,
            backgroundImage: `repeating-linear-gradient(transparent, transparent 23px, ${notePalette.lines} 24px)`,
            border: isSelected ? '2px solid #38BDF8' : `1px solid ${notePalette.border}`,
            boxShadow: '0 10px 20px rgba(15, 23, 42, 0.18)',
            clipPath:
              'polygon(0 0, 100% 0, 100% 94%, 93% 98%, 85% 95%, 76% 99%, 67% 95%, 56% 100%, 45% 96%, 34% 99%, 22% 95%, 12% 99%, 4% 95%, 0 98%)',
          }}
        >
          <RoseGoldPushpin />
          {isEditing ? (
            <div className="space-y-2" data-export-hide="true" data-no-drag="true">
              <input
                type="text"
                value={el.title || ''}
                onChange={(e) => onPatch({ title: e.target.value }, false)}
                onBlur={() => onPatch({}, true)}
                placeholder="Note title..."
                className="w-full text-xs font-bold bg-white/80 px-2 py-1 rounded outline-none"
                style={{ color: notePalette.ink }}
              />
              <textarea
                rows={4}
                value={el.text || ''}
                onChange={(e) => onPatch({ text: e.target.value }, false)}
                onBlur={() => onPatch({}, true)}
                placeholder="Write a reflection or quote..."
                className="w-full bg-white/80 px-2 py-1 rounded outline-none resize-none"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontSize: `${el.fontSize ?? 19}px`,
                  color: el.color || notePalette.ink,
                  lineHeight: 1.4,
                }}
              />
              <button
                type="button"
                onClick={onToggleEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded bg-stone-800 text-white"
              >
                <X className="w-3 h-3" /> Done
              </button>
            </div>
          ) : (
            <div
              data-export-caption="true"
              className="space-y-1.5"
              style={{ paddingBottom: '8px', overflow: 'visible' }}
              onDoubleClick={onToggleEdit}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  data-export-text="true"
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: notePalette.ink, lineHeight: 1.4 }}
                >
                  {el.title || 'Sticky Note'}
                </p>
                {el.dateKey && (
                  <span
                    className="text-[10px] font-mono"
                    style={{ color: notePalette.ink, lineHeight: 1.4 }}
                  >
                    {el.dateKey}
                  </span>
                )}
              </div>
              <p
                data-export-text="true"
                className="whitespace-pre-wrap break-words"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontSize: `${el.fontSize ?? 19}px`,
                  color: el.color || notePalette.ink,
                  lineHeight: 1.4,
                  paddingBottom: '8px',
                  overflow: 'visible',
                }}
              >
                {el.text || 'Double-click to write...'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 5. VINTAGE POSTAGE TICKET STAMP */}
      {el.type === 'ticket-stamp' && (
        <div
          className="relative w-[228px] px-4 py-3"
          style={{
            backgroundColor: '#FAF1DE',
            color: el.color || '#4B3222',
            border: isSelected ? '2px solid #38BDF8' : '2px dashed #C19A6B',
            borderRadius: '6px',
            boxShadow: '0 8px 18px rgba(45, 25, 10, 0.2)',
          }}
        >
          {/* Decorative Ink Cancellation Postmark */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -right-2 w-12 h-12 rounded-full flex items-center justify-center text-[8px] font-extrabold tracking-widest uppercase"
            style={{
              border: '2px double #9F3A38',
              color: '#9F3A38',
              backgroundColor: 'rgba(250, 241, 222, 0.92)',
            }}
          >
            POSTED
          </span>

          {isEditing ? (
            <div className="space-y-1.5" data-export-hide="true" data-no-drag="true">
              <input
                type="text"
                value={el.title || ''}
                onChange={(e) => onPatch({ title: e.target.value }, false)}
                onBlur={() => onPatch({}, true)}
                placeholder="Ticket header..."
                className="w-full text-xs font-bold bg-white/85 px-2 py-1 rounded outline-none"
                style={{ color: '#4B3222' }}
              />
              <input
                type="text"
                value={el.text || ''}
                onChange={(e) => onPatch({ text: e.target.value }, false)}
                onBlur={() => onPatch({}, true)}
                placeholder="Caption / place..."
                className="w-full text-xs bg-white/85 px-2 py-1 rounded outline-none"
                style={{ color: '#4B3222' }}
              />
              <input
                type="date"
                value={el.dateKey || ''}
                onChange={(e) => onPatch({ dateKey: e.target.value }, true)}
                className="w-full text-[11px] font-mono bg-white/85 px-2 py-1 rounded outline-none"
                style={{ color: '#4B3222' }}
              />
              <button
                type="button"
                onClick={onToggleEdit}
                className="px-2.5 py-1 text-[10px] font-bold rounded bg-stone-800 text-white"
              >
                Done
              </button>
            </div>
          ) : (
            <div
              data-export-caption="true"
              className="space-y-1.5"
              style={{ paddingBottom: '8px', overflow: 'visible' }}
              onDoubleClick={onToggleEdit}
            >
              <div className="flex items-center justify-between pr-8">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color: '#78350F' }}>
                  ✦ AIR MAIL ✦
                </span>
                <span className="text-[10px] font-mono font-bold" style={{ color: '#78350F' }}>
                  {el.stampCode || 'ERA-01'}
                </span>
              </div>
              <p
                data-export-text="true"
                className="text-sm font-black tracking-wide uppercase era-display"
                style={{ color: '#4B3222', lineHeight: 1.4 }}
              >
                {el.title || 'MEMORY PASS'}
              </p>
              <p
                data-export-text="true"
                className="break-words"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontSize: `${el.fontSize ?? 16}px`,
                  color: el.color || '#694630',
                  lineHeight: 1.4,
                  paddingBottom: '4px',
                }}
              >
                {el.text || 'Admit One · Core Memory'}
              </p>
              <div
                className="pt-1.5 mt-1 border-t border-dashed flex items-center justify-between text-[10px] font-mono"
                style={{ borderColor: '#C19A6B', color: '#4B3222' }}
              >
                <span>DATE: {el.dateKey || '—'}</span>
                <span className="font-bold">MY ERA</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. FREE TEXT BOX (STRAIGHT 0°, CUSTOM COLOR/FONT/SIZE/PILL BG) */}
      {el.type === 'text-box' && (
        <div
          className="relative px-3 py-2 rounded-xl"
          style={{
            minWidth: `${el.width || 220}px`,
            maxWidth: '520px',
            backgroundColor: el.bgColor && el.bgColor !== 'transparent' ? el.bgColor : 'transparent',
            border: isSelected
              ? '2px dashed #38BDF8'
              : el.bgColor && el.bgColor !== 'transparent'
                ? '1px solid rgba(148, 163, 184, 0.35)'
                : '1px solid transparent',
            boxShadow:
              el.bgColor && el.bgColor !== 'transparent'
                ? '0 8px 18px rgba(15, 23, 42, 0.18)'
                : 'none',
            overflow: 'visible',
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (!isEditing) onToggleEdit();
          }}
        >
          {isEditing ? (
            <div className="space-y-1.5" data-export-hide="true" data-no-drag="true">
              <textarea
                rows={3}
                autoFocus
                value={el.text || ''}
                onChange={(e) => onPatch({ text: e.target.value }, false)}
                onBlur={() => onPatch({}, true)}
                placeholder="Type your text..."
                className="w-full min-w-[200px] p-2 rounded-lg outline-none resize-both"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontSize: `${el.fontSize ?? 24}px`,
                  color: el.color || (darkBoard ? '#F5F0E8' : '#1A1A1A'),
                  backgroundColor:
                    el.bgColor && el.bgColor !== 'transparent'
                      ? el.bgColor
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
                  onPatch({}, true);
                  onToggleEdit();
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
                fontFamily: fontCss.fontFamily,
                fontWeight: fontCss.fontWeight,
                fontSize: `${el.fontSize ?? 24}px`,
                color: el.color || (darkBoard ? '#F5F0E8' : '#1A1A1A'),
                lineHeight: 1.4,
                paddingBottom: '8px',
                overflow: 'visible',
              }}
            >
              {el.text || 'Double-click to type...'}
            </p>
          )}
        </div>
      )}

      {/* 7. VIDEO CARD (NATIVE PLAYBACK + YOUTUBE + CRISP EXPORT THUMBNAIL) */}
      {el.type === 'video' && el.src && (
        <BoardVideoCard
          id={el.id}
          src={el.src}
          videoSourceType={el.videoSourceType}
          posterUrl={el.posterUrl}
          youtubeId={el.youtubeId}
          title={el.title}
          width={el.width || 320}
          height={el.height || 190}
          isSelected={isSelected}
          darkTheme={darkBoard}
          onTitleChange={(nextTitle, commit) => onPatch({ title: nextTitle }, commit)}
        />
      )}

      {/* Direct Full 360° Rotate & Unlimited Resize Handles on Selected Element */}
      {isSelected && (
        <>
          <button
            type="button"
            data-handle="true"
            data-export-hide="true"
            onPointerDown={(e) => onStartRotate(e, wrapperRef.current)}
            title="Drag to rotate freely (0°–360°)"
            aria-label="Drag to rotate 360 degrees"
            className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center cursor-grab shadow-md"
            style={{
              backgroundColor: '#0F172A',
              color: '#38BDF8',
              border: '2px solid #38BDF8',
            }}
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-handle="true"
            data-export-hide="true"
            onPointerDown={onStartScale}
            title="Drag corner to resize freely (no limit)"
            aria-label="Drag to resize"
            className="absolute -bottom-3 -right-3 w-6 h-6 rounded-full flex items-center justify-center cursor-nwse-resize shadow-md"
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
    </div>
  );
};
