import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Calendar,
  ChevronDown,
  Download,
  Eraser,
  ImageOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { uploadUserImage } from '../services/phase4Service';
import type { CheckItem, DreamCategory, UniverseId, UserGoal } from '../types';
import {
  TactileVisionCard,
  VISION_CARD_STYLE_OPTIONS,
  VisionBoardSurface,
  type VisionCardStyle,
} from './visionBoardThemes';

interface MyDreamsViewProps {
  cardClass: string;
  buttonClass: string;
}

type PdfPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all';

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

function categoryMeta(cat?: DreamCategory) {
  return (
    DREAM_CATEGORIES.find((c) => c.id === cat) ||
    DREAM_CATEGORIES.find((c) => c.id === 'short-term')!
  );
}

function getIsoWeekInfo(date: Date): { year: number; week: number; start: Date; end: Date } {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun..6=Sat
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

/**
 * Replaces modern CSS color functions (oklch, oklab, lab, lch, color-mix) inside a
 * string using a 1x1 canvas pixel probe so html2canvas v1.4 never fails on Tailwind v4 styles.
 */
function sanitizeCssColorFunctions(
  value: string,
  probeCtx: CanvasRenderingContext2D | null
): string {
  if (
    !probeCtx ||
    !/oklch\(|oklab\(|color-mix\(|\blab\(|\blch\(/i.test(value)
  ) {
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

    // Find matching closing parenthesis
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

export const MyDreamsView: React.FC<MyDreamsViewProps> = ({ cardClass, buttonClass }) => {
  const { user, goals, addGoal, editGoal, setGoalProgress, removeGoal } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();

  const [categoryFilter, setCategoryFilter] = useState<DreamCategory | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Optional per-card visual style overrides stored locally (keeps Firestore schema untouched)
  const styleStorageKey = user ? `my_era_vision_card_styles_v1_${user.uid}` : null;
  const [cardStyles, setCardStyles] = useState<Record<string, VisionCardStyle>>({});

  useEffect(() => {
    if (!styleStorageKey) return;
    try {
      const raw = window.localStorage.getItem(styleStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, VisionCardStyle>;
        if (parsed && typeof parsed === 'object') setCardStyles(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [styleStorageKey]);

  const persistCardStyle = (goalId: string, style: VisionCardStyle) => {
    setCardStyles((prev) => {
      const next = { ...prev };
      if (style === 'auto') delete next[goalId];
      else next[goalId] = style;
      if (styleStorageKey) {
        try {
          window.localStorage.setItem(styleStorageKey, JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
      }
      return next;
    });
  };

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

  // Delete Confirmation Modal state
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<UserGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  // PDF Export dropdown & state
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfRenderState, setPdfRenderState] = useState<{
    goals: UserGoal[];
    title: string;
    subtitle: string;
  } | null>(null);
  const pdfMenuRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  // Milestone draft inside expanded card
  const [milestoneDraft, setMilestoneDraft] = useState('');

  // Close dropdown & modals on Escape / outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPdfMenuOpen(false);
        if (!editSaving) setEditingGoal(null);
        if (!deleting) setConfirmDeleteGoal(null);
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

  const openEditModal = (goal: UserGoal) => {
    playThemeTapSound();
    setEditingGoal(goal);
    setEditTitle(goal.title);
    setEditCategory((goal.category as DreamCategory) || 'short-term');
    setEditTargetDate(goal.targetDate || '');
    setEditNotes(goal.notes || '');
    setEditProgress(goal.progress ?? 0);
    setEditImageUrl(goal.imageUrl || '');
    setEditCardStyle(cardStyles[goal.id] || 'auto');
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

      persistCardStyle(editingGoal.id, editCardStyle);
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
    if (!confirmDeleteGoal || deleting) return;
    playThemeTapSound();
    setDeleting(true);
    try {
      const deletedId = confirmDeleteGoal.id;
      const deletedTitle = confirmDeleteGoal.title;
      await removeGoal(deletedId);
      persistCardStyle(deletedId, 'auto');
      if (expandedId === deletedId) setExpandedId(null);
      notify('Removed from vision board', deletedTitle, 'info');
      setConfirmDeleteGoal(null);
    } catch (err) {
      notify(
        'Could not delete dream',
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

  const reorderGoals = async (sourceId: string, targetId: string) => {
    if (sourceId === targetId || showArchived) return;
    const list = [...boardGoals];
    const fromIdx = list.findIndex((g) => g.id === sourceId);
    const toIdx = list.findIndex((g) => g.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    playThemeTapSound();
    await Promise.all(
      list.map((g, idx) =>
        g.boardOrder !== idx ? editGoal(g.id, { boardOrder: idx }) : Promise.resolve()
      )
    );
  };

  const moveRelative = async (goalId: string, dir: -1 | 1) => {
    const idx = boardGoals.findIndex((g) => g.id === goalId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= boardGoals.length) return;
    await reorderGoals(goalId, boardGoals[targetIdx].id);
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

  const handleExportPdf = async (period: PdfPeriod) => {
    if (exportingPdf) return;
    setPdfMenuOpen(false);

    if (boardGoals.length === 0) {
      notify('Add at least one dream first', 'Pin a dream before exporting your board to PDF.', 'info');
      return;
    }

    playThemeTapSound();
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
      // Wait for React to paint the printable board header & straightened cards
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      await new Promise((r) => setTimeout(r, 120));

      const targetEl = boardRef.current;
      if (!targetEl) throw new Error('Vision board canvas is not ready.');

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const bgHex = getThemePdfBgHex(theme.id, theme.palette.surfaceAlt);

      const canvas = await html2canvas(targetEl, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: bgHex,
        logging: false,
        windowWidth: Math.max(window.innerWidth, 1240),
        onclone: (clonedDoc, clonedEl) => {
          // Force a wide, balanced editorial 3-column landscape board even if triggered on mobile
          clonedEl.style.width = '1180px';
          clonedEl.style.maxWidth = '1180px';

          const gridEl = clonedEl.querySelector<HTMLElement>('[data-pdf-grid="true"]');
          if (gridEl) {
            gridEl.style.columnCount = '3';
            gridEl.style.columnGap = '24px';
          }

          // Hide interactive hover controls cleanly
          clonedEl.querySelectorAll<HTMLElement>('[data-pdf-hide="true"]').forEach((el) => {
            el.style.display = 'none';
          });

          // Sanitize Tailwind v4 oklch()/color-mix() computed styles so html2canvas never throws
          const probeCanvas = document.createElement('canvas');
          probeCanvas.width = 1;
          probeCanvas.height = 1;
          const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
          const view = clonedDoc.defaultView;

          if (view && probeCtx) {
            const props: Array<keyof CSSStyleDeclaration> = [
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
              const cs = view.getComputedStyle(node);
              for (const prop of props) {
                const rawVal = cs[prop];
                if (
                  typeof rawVal === 'string' &&
                  /oklch\(|oklab\(|color-mix\(|\blab\(|\blch\(/i.test(rawVal)
                ) {
                  (node.style as unknown as Record<string, string>)[prop as string] =
                    sanitizeCssColorFunctions(rawVal, probeCtx);
                }
              }
              if (cs.backdropFilter && cs.backdropFilter !== 'none') {
                node.style.backdropFilter = 'none';
              }
            }
          }
        },
      });

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = pdf.internal.pageSize.getWidth(); // 297mm
      const pageH = pdf.internal.pageSize.getHeight(); // 210mm
      const margin = 7;
      const printableW = pageW - margin * 2;
      const printableH = pageH - margin * 2;

      const imgW = canvas.width;
      const imgH = canvas.height;

      // Paint full page backdrop in theme color so landscape edges look seamless
      const paintPageBackdrop = () => {
        pdf.setFillColor(bgHex);
        pdf.rect(0, 0, pageW, pageH, 'F');
      };

      const scaledFullH = (imgH * printableW) / imgW;

      if (scaledFullH <= printableH) {
        // Fits cleanly on a single crisp landscape A4 poster page
        paintPageBackdrop();
        const imgData = canvas.toDataURL('image/png', 0.98);
        const yOffset = margin + (printableH - scaledFullH) / 2;
        pdf.addImage(imgData, 'PNG', margin, yOffset, printableW, scaledFullH, undefined, 'FAST');
      } else {
        // Multi-page landscape slicing when user has a large board
        const pxPerMm = imgW / printableW;
        const slicePxH = Math.floor(printableH * pxPerMm);
        let offsetY = 0;
        let pageIdx = 0;

        while (offsetY < imgH) {
          if (pageIdx > 0) pdf.addPage('a4', 'landscape');
          paintPageBackdrop();

          const currentSliceH = Math.min(slicePxH, imgH - offsetY);
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = imgW;
          sliceCanvas.height = currentSliceH;
          const sCtx = sliceCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = bgHex;
            sCtx.fillRect(0, 0, imgW, currentSliceH);
            sCtx.drawImage(canvas, 0, offsetY, imgW, currentSliceH, 0, 0, imgW, currentSliceH);
            const sliceData = sliceCanvas.toDataURL('image/png', 0.96);
            const sliceMmH = currentSliceH / pxPerMm;
            pdf.addImage(sliceData, 'PNG', margin, margin, printableW, sliceMmH, undefined, 'FAST');
          }

          offsetY += currentSliceH;
          pageIdx++;
        }
      }

      pdf.save(meta.filename);
      notify('Vision Board PDF downloaded', meta.filename, 'success');
    } catch (err) {
      notify(
        'PDF export failed',
        err instanceof Error ? err.message : 'Please try again in a moment.',
        'danger'
      );
    } finally {
      setPdfRenderState(null);
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            MY DREAMS · Vision Board
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Drag and arrange your {theme.vocabulary.goals.toLowerCase()}, attach vision imagery,
            and break big ambitions into milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Download PDF Dropdown */}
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
              {exportingPdf ? 'Exporting PDF...' : 'Download PDF'}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${pdfMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {pdfMenuOpen && !exportingPdf && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-56 py-1.5 z-40 shadow-xl"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div
                  className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border-b"
                  style={{
                    color: 'var(--era-text-muted)',
                    borderColor: 'var(--era-border)',
                  }}
                >
                  Export Landscape A4 PDF
                </div>
                {PDF_PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportPdf(opt.id)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors hover:opacity-90"
                    style={{
                      color: 'var(--era-text-primary)',
                    }}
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
                        {opt.desc}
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

      {/* Theme-Adaptive Tactile Vision Board Canvas */}
      {displayedGoals.length === 0 ? (
        <VisionBoardSurface universeId={theme.id} boardRef={boardRef}>
          <div
            className={`p-10 text-center space-y-2 max-w-lg mx-auto my-6 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <Sparkles className="w-6 h-6 mx-auto opacity-60" />
            <p className="text-base font-bold era-display">
              {showArchived ? 'No archived dreams' : theme.vocabulary.emptyGoalsTitle}
            </p>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--era-text-muted)' }}>
              {showArchived
                ? 'Dreams you archive will rest quietly here.'
                : 'Pin your short-term wins, long-term ambitions, career goals, or travel bucket list items onto your vision board.'}
            </p>
          </div>
        </VisionBoardSurface>
      ) : (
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
          <div
            data-pdf-grid="true"
            className="columns-1 md:columns-2 xl:columns-3 gap-6"
          >
            {displayedGoals.map((goal, idx) => {
              const cat = categoryMeta(goal.category);
              const isExpanded = expandedId === goal.id;
              const hasValidImage = Boolean(goal.imageUrl) && !brokenImages[goal.id];

              return (
                <TactileVisionCard
                  key={goal.id}
                  goal={goal}
                  idx={idx}
                  totalCount={displayedGoals.length}
                  universeId={theme.id}
                  categoryLabel={cat.label}
                  cardClass={cardClass}
                  hasValidImage={hasValidImage}
                  styleOverride={cardStyles[goal.id]}
                  isExpanded={isExpanded}
                  showArchived={showArchived}
                  isDragOver={dragOverId === goal.id}
                  isExportingPdf={Boolean(pdfRenderState)}
                  milestoneDraft={milestoneDraft}
                  onMilestoneDraftChange={setMilestoneDraft}
                  onImageError={() =>
                    setBrokenImages((prev) => ({ ...prev, [goal.id]: true }))
                  }
                  onDragStart={(e) => {
                    setDraggedId(goal.id);
                    e.dataTransfer.setData('text/plain', goal.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedId && draggedId !== goal.id) setDragOverId(goal.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverId(null);
                    const src = e.dataTransfer.getData('text/plain') || draggedId;
                    if (src) void reorderGoals(src, goal.id);
                    setDraggedId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onEdit={() => openEditModal(goal)}
                  onRequestDelete={() => {
                    playThemeTapSound();
                    setConfirmDeleteGoal(goal);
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
                  onMoveRelative={(dir) => void moveRelative(goal.id, dir)}
                  onArchive={() => void setGoalProgress(goal.id, goal.progress, 'archived')}
                  onAddMilestone={(e) => void handleAddMilestone(goal, e)}
                  onToggleMilestone={(mId) => void handleToggleMilestone(goal, mId)}
                  onRemoveMilestone={(mId) => void handleRemoveMilestone(goal, mId)}
                  onQuickReplacePhoto={(file) => void handleCardImageReplace(goal, file)}
                />
              );
            })}
          </div>
        </VisionBoardSurface>
      )}

      {/* ====================================================================
          EDIT DREAM MODAL (Title, Notes/Caption, Category, Date, Progress, Photo, Card Style)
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

            {/* Title */}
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

            {/* Category & Target Date */}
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
                <div className="relative">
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
            </div>

            {/* Notes / Caption with one-click Clear */}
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

            {/* Progress Slider */}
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

            {/* Card Style Selector */}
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

            {/* Photo Preview / Replace / Remove */}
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

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => {
                  const target = editingGoal;
                  setEditingGoal(null);
                  setConfirmDeleteGoal(target);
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
          DELETE CONFIRMATION MODAL
          ==================================================================== */}
      {confirmDeleteGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.58)', backdropFilter: 'blur(4px)' }}
          onClick={() => {
            if (!deleting) setConfirmDeleteGoal(null);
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
                  Delete this dream/photo from your board?
                </h3>
                <p className="text-xs break-words" style={{ color: 'var(--era-text-secondary)' }}>
                  “{confirmDeleteGoal.title}”
                </p>
                {confirmDeleteGoal.targetDate && (
                  <p
                    className="inline-flex items-center gap-1 text-[10px] era-mono"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    <Calendar className="w-3 h-3" />
                    {confirmDeleteGoal.targetDate}
                  </p>
                )}
              </div>
            </div>

            {confirmDeleteGoal.imageUrl && !brokenImages[confirmDeleteGoal.id] && (
              <div className="h-28 w-full overflow-hidden rounded-md border border-black/10">
                <img
                  src={confirmDeleteGoal.imageUrl}
                  alt={confirmDeleteGoal.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteGoal(null)}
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
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
