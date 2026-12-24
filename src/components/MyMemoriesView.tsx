import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpen,
  Calendar,
  Camera,
  Droplets,
  Flame,
  Grid,
  ImagePlus,
  Loader2,
  Maximize2,
  Moon,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { uploadUserImage } from '../services/phase4Service';
import { computeLevelFromXp } from '../utils/lifeMath';
import { MemoryScrapbookBoard } from './MemoryScrapbookBoard';
import type { MemoryCategory } from '../types';

interface MyMemoriesViewProps {
  cardClass: string;
  buttonClass: string;
}

type MemoriesTab = 'board' | 'gallery' | 'pixels' | 'recaps' | 'wrapped';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOOD_COLORS: Record<number, { bg: string; label: string }> = {
  1: { bg: '#64748B', label: 'Heavy (1)' },
  2: { bg: '#F97316', label: 'Low (2)' },
  3: { bg: '#EAB308', label: 'Steady (3)' },
  4: { bg: '#22C55E', label: 'Good (4)' },
  5: { bg: '#8B5CF6', label: 'Radiant (5)' },
};

const POLAROID_TILTS = ['-1.4deg', '1.1deg', '-0.8deg', '1.4deg', '-1.1deg', '0.9deg'];

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

function formatReadableDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export const MyMemoriesView: React.FC<MyMemoriesViewProps> = ({ cardClass, buttonClass }) => {
  const { user, profile, goals, habits } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const { todayKey, tasks, expenses, wellnessLogs } = useDailyData();
  const { memories, dailyLogs, healthLogs, studySessions, projects, addMemory, editMemory, removeMemory } =
    usePhase4Data();

  const currentYear = Number(todayKey.slice(0, 4)) || 2026;
  const [activeTab, setActiveTab] = useState<MemoriesTab>('board');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(Number(todayKey.slice(5, 7)) || 1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MemoryCategory | 'all'>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedPixelKey, setSelectedPixelKey] = useState<string | null>(null);
  const [lightboxItem, setLightboxItem] = useState<{
    imageUrl: string;
    title: string;
    caption?: string;
    dateKey?: string;
    category?: string;
  } | null>(null);

  // Close Lightbox or Full Day Memory Modal on Escape
  useEffect(() => {
    if (!lightboxItem && !selectedPixelKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxItem) {
        setLightboxItem(null);
      } else if (selectedPixelKey) {
        setSelectedPixelKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, selectedPixelKey]);

  const memoriesCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    memories.forEach((m) => {
      map.set(m.dateKey, (map.get(m.dateKey) || 0) + 1);
    });
    return map;
  }, [memories]);

  const selectedDayDetails = useMemo(() => {
    if (!selectedPixelKey) return null;
    const dayMemories = memories
      .filter((m) => m.dateKey === selectedPixelKey)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
    const dayDailyLog = dailyLogs.find((d) => d.dateKey === selectedPixelKey) || null;
    const dayHealthLog = healthLogs.find((h) => h.dateKey === selectedPixelKey) || null;
    const dayWellnessLog = wellnessLogs.find((w) => w.dateKey === selectedPixelKey) || null;
    return { dayMemories, dayDailyLog, dayHealthLog, dayWellnessLog };
  }, [selectedPixelKey, memories, dailyLogs, healthLogs, wellnessLogs]);

  // Create Memory state
  const [title, setTitle] = useState('');
  const [dateKey, setDateKey] = useState(todayKey);
  const [category, setCategory] = useState<MemoryCategory>('memory');
  const [mood, setMood] = useState(4);
  const [caption, setCaption] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [highlight, setHighlight] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploading(true);
    try {
      const url = await uploadUserImage(user.uid, 'memories', file);
      setImageUrl(url);
      notify('Photo attached', undefined, 'success');
    } catch (err) {
      notify(
        'Photo upload failed',
        err instanceof Error ? err.message : 'Please choose a smaller photo.',
        'danger'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);
      await addMemory({
        title: title.trim(),
        dateKey,
        category,
        mood,
        caption: caption.trim(),
        imageUrl,
        tags,
        highlight,
      });
      setTitle('');
      setCaption('');
      setTagsText('');
      setHighlight(false);
      setImageUrl('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // Filtered memories for Gallery & Achievement Timeline
  const filteredMemories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (q) {
        const hay = `${m.title} ${m.caption} ${m.tags.join(' ')} ${m.dateKey}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [memories, categoryFilter, search]);

  // Mood Map for Year-in-Pixels (merges memories, dailyLogs, healthLogs, wellnessLogs)
  const moodByDate = useMemo(() => {
    const map = new Map<string, { mood: number; source: string; note?: string }>();
    for (const w of wellnessLogs) {
      map.set(w.dateKey, { mood: w.mood, source: 'Wellness' });
    }
    for (const h of healthLogs) {
      map.set(h.dateKey, { mood: h.mood, source: 'Health Log' });
    }
    for (const d of dailyLogs) {
      map.set(d.dateKey, {
        mood: d.mood,
        source: 'MY DAY',
        note: d.personalNotes || d.brainDump,
      });
    }
    for (const m of memories) {
      map.set(m.dateKey, { mood: m.mood, source: 'Memory', note: m.title });
    }
    return map;
  }, [wellnessLogs, healthLogs, dailyLogs, memories]);

  // Monthly Recap stats for selectedYear + selectedMonth
  const selectedMonthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const monthlyRecap = useMemo(() => {
    const mMemories = memories.filter((m) => m.monthKey === selectedMonthKey);
    const mTasksDone = tasks.filter(
      (t) => t.completed && t.dueDate && t.dueDate.startsWith(selectedMonthKey)
    ).length;
    const mStudyMins = studySessions
      .filter((s) => s.kind === 'pomodoro' && s.dateKey.startsWith(selectedMonthKey))
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const mSpent = expenses
      .filter((e) => e.dateKey.startsWith(selectedMonthKey))
      .reduce((acc, e) => acc + e.amount, 0);
    const moodVals: number[] = [];
    moodByDate.forEach((v, k) => {
      if (k.startsWith(selectedMonthKey)) moodVals.push(v.mood);
    });
    const avgMood =
      moodVals.length > 0
        ? (moodVals.reduce((a, b) => a + b, 0) / moodVals.length).toFixed(1)
        : null;
    return {
      memories: mMemories,
      milestonesCount: mMemories.filter((m) => m.category === 'milestone').length,
      achievementsCount: mMemories.filter((m) => m.category === 'achievement').length,
      tasksDone: mTasksDone,
      studyHours: (mStudyMins / 60).toFixed(1),
      spent: mSpent,
      avgMood,
    };
  }, [memories, tasks, studySessions, expenses, moodByDate, selectedMonthKey]);

  // MY ERA WRAPPED Annual Stats (strictly real Firestore data — never fabricates!)
  const wrappedStats = useMemo(() => {
    const yearPrefix = `${selectedYear}-`;
    const yMemories = memories.filter((m) => m.year === selectedYear);
    const yHighlights = yMemories.filter((m) => m.highlight || m.category === 'achievement');
    const yTasksDone = tasks.filter(
      (t) => t.completed && (!t.dueDate || t.dueDate.startsWith(yearPrefix))
    ).length;
    const yStudyMins = studySessions
      .filter((s) => s.kind === 'pomodoro' && s.dateKey.startsWith(yearPrefix))
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const yProjectsDone = projects.filter((p) => p.status === 'done').length;
    const yDreamsDone = goals.filter((g) => g.status === 'completed').length;
    const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
    const levelInfo = computeLevelFromXp(profile?.lifeXp ?? 0);

    const moodCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    moodByDate.forEach((v, k) => {
      if (k.startsWith(yearPrefix) && v.mood >= 1 && v.mood <= 5) {
        moodCounts[v.mood] += 1;
      }
    });
    let topMood: number | null = null;
    let topMoodCount = 0;
    for (const [k, count] of Object.entries(moodCounts)) {
      if (count > topMoodCount) {
        topMoodCount = count;
        topMood = Number(k);
      }
    }

    const monthlyChart = MONTHS_SHORT.map((name, idx) => {
      const mk = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const memCount = memories.filter((m) => m.monthKey === mk).length;
      const taskCount = tasks.filter((t) => t.completed && t.dueDate?.startsWith(mk)).length;
      return { month: name, memories: memCount, tasks: taskCount };
    });

    const hasAnyData =
      yMemories.length > 0 ||
      yTasksDone > 0 ||
      yStudyMins > 0 ||
      yProjectsDone > 0 ||
      yDreamsDone > 0 ||
      bestStreak > 0;

    return {
      yMemories,
      yHighlights,
      yTasksDone,
      yStudyHours: (yStudyMins / 60).toFixed(1),
      yProjectsDone,
      yDreamsDone,
      bestStreak,
      levelInfo,
      topMood,
      monthlyChart,
      hasAnyData,
    };
  }, [memories, tasks, studySessions, projects, goals, habits, profile?.lifeXp, moodByDate, selectedYear]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            MY MEMORIES &amp; MY ERA WRAPPED
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Photo galleries, milestones, Year-in-Pixels mood mosaic, monthly recaps, and your
            annual MY ERA WRAPPED reel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={2020}
            max={2150}
            value={selectedYear}
            onChange={(e) => {
              const yr = Number(e.target.value);
              if (yr >= 2020 && yr <= 2150) setSelectedYear(yr);
            }}
            aria-label="Select year"
            className="w-20 px-2.5 py-2 text-xs era-mono text-center outline-none"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          />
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
            Capture Memory
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'board', label: 'Scrapbook Board', icon: BookOpen },
            { id: 'gallery', label: 'Gallery & Timeline', icon: Camera },
            { id: 'pixels', label: 'Year in Pixels', icon: Grid },
            { id: 'recaps', label: 'Monthly & Annual Recaps', icon: Calendar },
            { id: 'wrapped', label: `MY ERA WRAPPED ${selectedYear}`, icon: Sparkles },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setActiveTab(t.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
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

      {/* Create Memory Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreateMemory}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Capture Memory, Milestone or Achievement</h2>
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
              placeholder="Memory title (e.g. First 5K Finish, Sunset in Goa)"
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
              onChange={(e) => setCategory(e.target.value as MemoryCategory)}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="memory">Memory</option>
              <option value="milestone">Important Milestone</option>
              <option value="achievement">Achievement</option>
            </select>
            <input
              type="date"
              required
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="px-3 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </div>

          <textarea
            rows={2}
            maxLength={1500}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write the story behind this moment..."
            className="w-full p-3 text-xs outline-none resize-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                maxLength={120}
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma separated: friends, travel, win)"
                className="px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <label className="text-xs flex items-center gap-2">
                <span style={{ color: 'var(--era-text-muted)' }}>Mood ({mood}/5):</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={mood}
                  onChange={(e) => setMood(Number(e.target.value))}
                  className="w-20"
                  style={{ accentColor: 'var(--era-accent)' }}
                />
              </label>
              <button
                type="button"
                onClick={() => setHighlight((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: highlight ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                  color: highlight ? 'var(--era-accent)' : 'var(--era-text-muted)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Star className="w-3.5 h-3.5" />
                Highlight
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                {imageUrl ? 'Photo Attached' : 'Upload Photo'}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-4 py-2 text-xs font-semibold disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {saving ? 'Saving...' : 'Save Memory'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================= TAB 0: TACTILE SCRAPBOOK BOARD ================= */}
      {activeTab === 'board' && (
        <MemoryScrapbookBoard
          memories={memories}
          todayKey={todayKey}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          cardClass={cardClass}
          buttonClass={buttonClass}
          onOpenComposer={(defaultDate) => {
            setDateKey(defaultDate);
            setComposerOpen(true);
          }}
          onToggleHighlight={(memoryId, nextHighlight) =>
            void editMemory(memoryId, { highlight: nextHighlight })
          }
          onDeleteMemory={(memoryId) => void removeMemory(memoryId)}
          onOpenLightbox={(item) => setLightboxItem(item)}
        />
      )}

      {/* ================= TAB 1: GALLERY & ACHIEVEMENT TIMELINE ================= */}
      {activeTab === 'gallery' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'memory', label: 'Memories' },
                  { id: 'milestone', label: 'Milestones' },
                  { id: 'achievement', label: 'Achievement Timeline' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  className="px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor:
                      categoryFilter === c.id ? 'var(--era-accent)' : 'var(--era-surface)',
                    color:
                      categoryFilter === c.id
                        ? 'var(--era-accent-text)'
                        : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px]">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search memories, captions, tags..."
                className="w-full pl-8 pr-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
          </div>

          {filteredMemories.length === 0 ? (
            <div
              className={`p-10 text-center space-y-2 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <Camera className="w-6 h-6 mx-auto opacity-60" />
              <p className="text-base font-bold era-display">No memories captured yet</p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--era-text-muted)' }}>
                Save photos, personal milestones, and wins to build your living photo gallery and
                annual MY ERA WRAPPED story.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 pt-3 px-1">
              {filteredMemories.map((mem, idx) => {
                const hasImg = Boolean(mem.imageUrl) && !brokenImages[mem.id];
                const moodInfo = MOOD_COLORS[mem.mood] || MOOD_COLORS[4];
                const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length];
                return (
                  <article
                    key={mem.id}
                    className={`group relative flex flex-col p-3 pb-5 transition-all duration-300 ease-out hover:z-10 [transform:rotate(var(--polaroid-tilt))] hover:[transform:rotate(0deg)_translateY(-6px)] motion-reduce:[transform:none] motion-reduce:hover:[transform:none] ${cardClass}`}
                    style={
                      {
                        '--polaroid-tilt': tilt,
                        backgroundColor: 'var(--era-surface)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'calc(var(--era-radius-card) * 0.65)',
                        boxShadow: 'var(--era-card-shadow)',
                      } as React.CSSProperties
                    }
                  >
                    {/* Translucent Theme-Tinted Washi Tape Strip */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 rotate-[-1.8deg] rounded-[2px] z-20"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--era-accent) 42%, transparent)',
                        border: '1px solid color-mix(in srgb, var(--era-accent) 45%, var(--era-border))',
                        backdropFilter: 'blur(2px)',
                      }}
                    />

                    {/* Full Uncropped Photo Frame — Zero Dark Overlays Covering the Photo */}
                    <div
                      className="relative aspect-[4/3] w-full overflow-hidden"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        border: '1px solid var(--era-border)',
                        borderRadius: 'calc(var(--era-radius-input) * 0.6)',
                      }}
                    >
                      {hasImg ? (
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            setLightboxItem({
                              imageUrl: mem.imageUrl,
                              title: mem.title,
                              caption: mem.caption,
                              dateKey: mem.dateKey,
                              category: mem.category,
                            });
                          }}
                          aria-label={`View full photo for ${mem.title}`}
                          className="relative block w-full h-full overflow-hidden cursor-zoom-in focus:outline-none"
                        >
                          <img
                            src={mem.imageUrl}
                            alt={mem.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [mem.id]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                          <span
                            className="absolute top-2 right-2 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--era-surface) 88%, transparent)',
                              color: 'var(--era-text-primary)',
                              border: '1px solid var(--era-border)',
                            }}
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      ) : (
                        <div
                          className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center"
                          style={{
                            background:
                              mem.category === 'achievement'
                                ? 'linear-gradient(135deg, color-mix(in srgb, var(--era-warning) 24%, var(--era-surface-alt)), color-mix(in srgb, var(--era-accent) 22%, var(--era-surface-alt)))'
                                : mem.category === 'milestone'
                                  ? 'linear-gradient(135deg, color-mix(in srgb, var(--era-secondary) 26%, var(--era-surface-alt)), color-mix(in srgb, var(--era-accent) 18%, var(--era-surface-alt)))'
                                  : 'linear-gradient(135deg, color-mix(in srgb, var(--era-accent) 18%, var(--era-surface-alt)), color-mix(in srgb, var(--era-secondary) 16%, var(--era-surface-alt)))',
                          }}
                        >
                          <div
                            className="w-11 h-11 rounded-full flex items-center justify-center"
                            style={{
                              backgroundColor: 'var(--era-surface)',
                              border: '1px solid var(--era-border)',
                              color: 'var(--era-accent)',
                            }}
                          >
                            {mem.category === 'achievement' ? (
                              <Trophy className="w-5 h-5" />
                            ) : mem.category === 'milestone' ? (
                              <Award className="w-5 h-5" />
                            ) : (
                              <Camera className="w-5 h-5" />
                            )}
                          </div>
                          <span
                            className="text-[10px] font-bold uppercase tracking-[0.18em] era-mono"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            {mem.category} snapshot
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Thick Polaroid Bottom Chin: Title, Handwritten Caption, Date Stamp & Compact Controls */}
                    <div className="pt-3.5 px-1.5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="text-sm font-bold era-display leading-snug line-clamp-2"
                            style={{ color: 'var(--era-text-primary)' }}
                          >
                            {mem.title}
                          </h3>
                          <span
                            className="text-[10px] era-mono shrink-0 pt-0.5"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            {mem.dateKey}
                          </span>
                        </div>

                        {mem.caption && (
                          <p
                            className="text-[17px] leading-snug line-clamp-3"
                            style={{
                              fontFamily: "'Caveat', var(--era-font-display), cursive",
                              color: 'var(--era-text-secondary)',
                            }}
                          >
                            {mem.caption}
                          </p>
                        )}

                        {mem.tags.length > 0 && (
                          <p
                            className="text-[11px] era-mono truncate pt-0.5"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            {mem.tags.map((t) => `#${t}`).join('  ')}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex items-center justify-between pt-2.5 border-t text-xs"
                        style={{ borderColor: 'var(--era-border)' }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5"
                            style={{
                              backgroundColor: 'var(--era-surface-alt)',
                              border: '1px solid var(--era-border)',
                              borderRadius: 'var(--era-radius-input)',
                              color: 'var(--era-text-secondary)',
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: moodInfo.bg }}
                            />
                            <span className="truncate">{moodInfo.label}</span>
                          </span>
                          <span
                            className="text-[10px] uppercase tracking-wider font-semibold hidden sm:inline"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            {mem.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void editMemory(mem.id, { highlight: !mem.highlight })}
                            aria-label={mem.highlight ? 'Remove highlight' : 'Mark as highlight'}
                            title={mem.highlight ? 'Highlighted memory' : 'Mark as highlight'}
                            className="p-1.5 rounded-md transition-colors hover:opacity-80"
                            style={{
                              backgroundColor: mem.highlight ? 'var(--era-accent-soft)' : 'transparent',
                              color: mem.highlight ? 'var(--era-warning)' : 'var(--era-text-muted)',
                            }}
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={mem.highlight ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeMemory(mem.id)}
                            aria-label={`Delete ${mem.title}`}
                            title="Delete memory"
                            className="p-1.5 rounded-md transition-colors hover:opacity-80"
                            style={{ color: 'var(--era-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: YEAR IN PIXELS ================= */}
      {activeTab === 'pixels' && (
        <section
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold era-display">Year in Pixels · {selectedYear}</h2>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Every logged day across MY DAY, Wellness, and Memories becomes a color-coded mood pixel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              {[1, 2, 3, 4, 5].map((m) => (
                <span key={m} className="inline-flex items-center gap-1">
                  <span
                    className="w-3 h-3 rounded-sm"
                    style={{ backgroundColor: MOOD_COLORS[m].bg }}
                  />
                  {MOOD_COLORS[m].label}
                </span>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[680px] space-y-1">
              <div className="grid grid-cols-[44px_repeat(31,1fr)] gap-1 text-[9px] era-mono text-center" style={{ color: 'var(--era-text-muted)' }}>
                <span />
                {Array.from({ length: 31 }, (_, d) => (
                  <span key={d}>{d + 1}</span>
                ))}
              </div>
              {MONTHS_SHORT.map((mName, mIdx) => {
                const maxD = daysInMonth(selectedYear, mIdx + 1);
                return (
                  <div key={mName} className="grid grid-cols-[44px_repeat(31,1fr)] gap-1 items-center">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--era-text-secondary)' }}>
                      {mName}
                    </span>
                    {Array.from({ length: 31 }, (_, dIdx) => {
                      const dayNum = dIdx + 1;
                      if (dayNum > maxD) {
                        return <span key={dayNum} className="h-4 rounded-sm opacity-15" style={{ backgroundColor: 'var(--era-border)' }} />;
                      }
                      const dk = `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                      const entry = moodByDate.get(dk);
                      const memCount = memoriesCountByDate.get(dk) || 0;
                      const color = entry ? MOOD_COLORS[entry.mood]?.bg : 'var(--era-surface-alt)';
                      return (
                        <button
                          key={dk}
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            setSelectedPixelKey(dk);
                          }}
                          title={
                            entry
                              ? `${dk} · Mood ${entry.mood}/5${memCount > 0 ? ` · ${memCount} ${memCount === 1 ? 'memory' : 'memories'}` : ''}`
                              : `${dk} · Click to view or add a memory`
                          }
                          className="relative h-4 rounded-sm transition-transform hover:scale-125 focus:outline-none focus:ring-1"
                          style={{
                            backgroundColor: color,
                            border:
                              selectedPixelKey === dk
                                ? '1.5px solid var(--era-text-primary)'
                                : memCount > 0
                                  ? '1.5px solid var(--era-accent)'
                                  : '1px solid var(--era-border)',
                          }}
                        >
                          {memCount > 0 && (
                            <span
                              aria-hidden="true"
                              className="absolute top-0.5 right-0.5 w-1 h-1 rounded-full"
                              style={{ backgroundColor: 'var(--era-surface)' }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--era-text-muted)' }}>
            <Camera className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--era-accent)' }} />
            Click any day pixel to open its Full Day Memory Modal with photos, journal snippets, and quick capture.
          </p>
        </section>
      )}

      {/* ================= TAB 3: MONTHLY & ANNUAL RECAPS ================= */}
      {activeTab === 'recaps' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {MONTHS_SHORT.map((mName, idx) => {
              const active = selectedMonth === idx + 1;
              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => setSelectedMonth(idx + 1)}
                  className="px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {mName}
                </button>
              );
            })}
          </div>

          <section
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-lg font-bold era-display">
              {MONTHS_SHORT[selectedMonth - 1]} {selectedYear} Recap
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Memories', value: String(monthlyRecap.memories.length) },
                { label: 'Milestones', value: String(monthlyRecap.milestonesCount) },
                { label: 'Achievements', value: String(monthlyRecap.achievementsCount) },
                { label: 'Tasks Done', value: String(monthlyRecap.tasksDone) },
                { label: 'Study Hours', value: `${monthlyRecap.studyHours}h` },
                {
                  label: 'Avg Mood',
                  value: monthlyRecap.avgMood ? `${monthlyRecap.avgMood}/5` : '—',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    {stat.label}
                  </p>
                  <p className="text-xl font-extrabold era-mono tabular-nums mt-0.5">{stat.value}</p>
                </div>
              ))}
            </div>

            {monthlyRecap.memories.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--era-text-muted)' }}>
                No memories logged in {MONTHS_SHORT[selectedMonth - 1]} {selectedYear} yet.
              </p>
            ) : (
              <div className="space-y-2">
                {monthlyRecap.memories.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 flex items-center justify-between gap-3 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <div>
                      <p className="font-bold">{m.title}</p>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {m.dateKey} · {m.category}
                      </p>
                    </div>
                    <span className="era-mono font-bold">Mood {m.mood}/5</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 4: MY ERA WRAPPED ================= */}
      {activeTab === 'wrapped' && (
        <div className="space-y-5">
          {/* Hero Wrapped Banner */}
          <section
            className="p-6 sm:p-8 text-white relative overflow-hidden"
            style={{
              background: theme.previewGradient,
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-widest opacity-90">
                  MY ERA WRAPPED · {selectedYear}
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold era-display">
                  {profile?.displayName || 'Your'}&apos;s {selectedYear} Story
                </h2>
                <p className="text-sm opacity-90 max-w-xl">
                  Active Universe: {theme.name} · Level {wrappedStats.levelInfo.level} (
                  {wrappedStats.levelInfo.totalXp} Life XP)
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold era-mono bg-black/25 px-4 py-2 rounded-lg backdrop-blur-sm">
                <Trophy className="w-4 h-4" />
                {wrappedStats.yHighlights.length} Highlight Moments
              </div>
            </div>
          </section>

          {!wrappedStats.hasAnyData ? (
            <div
              className={`p-8 text-center space-y-2 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <Sparkles className="w-6 h-6 mx-auto opacity-60" />
              <p className="text-base font-bold era-display">
                Your {selectedYear} Wrapped is waiting to be written
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--era-text-muted)' }}>
                Complete tasks, log study sessions, ship projects, or capture memories in{' '}
                {selectedYear} — your real personal highlights will populate here automatically.
              </p>
            </div>
          ) : (
            <>
              {/* Visual KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: Award,
                    label: 'Tasks Completed',
                    value: String(wrappedStats.yTasksDone),
                    sub: `Level ${wrappedStats.levelInfo.level} Life XP`,
                  },
                  {
                    icon: Flame,
                    label: 'Best Habit Streak',
                    value: `${wrappedStats.bestStreak}d`,
                    sub: `${wrappedStats.yStudyHours}h focused study`,
                  },
                  {
                    icon: Trophy,
                    label: 'Projects & Dreams',
                    value: `${wrappedStats.yProjectsDone + wrappedStats.yDreamsDone}`,
                    sub: `${wrappedStats.yProjectsDone} projects · ${wrappedStats.yDreamsDone} dreams`,
                  },
                  {
                    icon: Sparkles,
                    label: 'Memories & Mood',
                    value: String(wrappedStats.yMemories.length),
                    sub: wrappedStats.topMood
                      ? `Top mood: ${MOOD_COLORS[wrappedStats.topMood].label}`
                      : 'Keep logging daily moods',
                  },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div
                      key={c.label}
                      className={`p-5 space-y-1.5 ${cardClass}`}
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        borderRadius: 'var(--era-radius-card)',
                      }}
                    >
                      <Icon className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                      <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        {c.label}
                      </p>
                      <p className="text-3xl font-extrabold era-mono tabular-nums">{c.value}</p>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                        {c.sub}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Monthly Momentum Bar Chart */}
              <section
                className={`p-5 space-y-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <h3 className="text-base font-bold era-display">
                  {selectedYear} Monthly Momentum (Completed Tasks &amp; Memories)
                </h3>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={wrappedStats.monthlyChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--era-border)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--era-surface)',
                          borderColor: 'var(--era-border-strong)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="tasks" name="Tasks Done" fill="var(--era-accent)" radius={[4, 4, 0, 0]} />
                      <Bar
                        dataKey="memories"
                        name="Memories"
                        fill="var(--era-success)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* Highlight Reel */}
              {wrappedStats.yHighlights.length > 0 && (
                <section
                  className={`p-5 space-y-3 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <h3 className="text-base font-bold era-display">
                    {selectedYear} Personal Highlights
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {wrappedStats.yHighlights.slice(0, 6).map((h) => (
                      <div
                        key={h.id}
                        className="p-3.5 space-y-1"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        <p className="text-xs font-bold">{h.title}</p>
                        <p className="text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                          {h.dateKey} · {h.category}
                        </p>
                        {h.caption && (
                          <p className="text-xs line-clamp-2" style={{ color: 'var(--era-text-secondary)' }}>
                            {h.caption}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
      {/* ================= FULL DAY MEMORY MODAL (YEAR IN PIXELS) ================= */}
      {selectedPixelKey && selectedDayDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Memories for ${selectedPixelKey}`}
          onClick={() => setSelectedPixelKey(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1.5px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: 'var(--era-card-shadow)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border)',
              }}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider era-mono" style={{ color: 'var(--era-accent)' }}>
                    {selectedPixelKey}
                  </span>
                  {moodByDate.has(selectedPixelKey) && (() => {
                    const moodScore = moodByDate.get(selectedPixelKey)!.mood;
                    const moodMeta = MOOD_COLORS[moodScore] || MOOD_COLORS[3];
                    return (
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-input)',
                          color: 'var(--era-text-primary)',
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: moodMeta.bg }}
                        />
                        {moodMeta.label} · {moodScore}/5
                      </span>
                    );
                  })()}
                </div>
                <h3 className="text-lg font-extrabold era-display leading-tight">
                  {formatReadableDate(selectedPixelKey)}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setDateKey(selectedPixelKey);
                    setSelectedPixelKey(null);
                    setActiveTab('gallery');
                    setComposerOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Memory for this date
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPixelKey(null)}
                  aria-label="Close day memory modal"
                  className="p-2 rounded-lg transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    border: '1px solid var(--era-border)',
                    color: 'var(--era-text-secondary)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-6">
              {/* Saved Memories & Milestones as Polaroids */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold era-display flex items-center gap-1.5">
                    <Camera className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Memories &amp; Milestones ({selectedDayDetails.dayMemories.length})
                  </h4>
                </div>

                {selectedDayDetails.dayMemories.length === 0 ? (
                  <div
                    className="p-6 text-center space-y-2"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px dashed var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <p className="text-xs font-semibold">No photos or memories saved for this date yet.</p>
                    <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                      Capture a photo Polaroid, milestone, or favorite moment for {selectedPixelKey}.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                    {selectedDayDetails.dayMemories.map((mem, idx) => {
                      const hasImg = Boolean(mem.imageUrl) && !brokenImages[mem.id];
                      const moodInfo = MOOD_COLORS[mem.mood] || MOOD_COLORS[4];
                      const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length];
                      return (
                        <article
                          key={mem.id}
                          className="group relative flex flex-col p-3 pb-4 transition-all duration-300 [transform:rotate(var(--polaroid-tilt))] hover:[transform:rotate(0deg)_translateY(-4px)] motion-reduce:[transform:none]"
                          style={
                            {
                              '--polaroid-tilt': tilt,
                              backgroundColor: 'var(--era-surface-alt)',
                              border: '1px solid var(--era-border-strong)',
                              borderRadius: 'calc(var(--era-radius-card) * 0.6)',
                              boxShadow: 'var(--era-card-shadow)',
                            } as React.CSSProperties
                          }
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-14 h-4 rotate-[-1.5deg] rounded-[2px]"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--era-accent) 42%, transparent)',
                              border: '1px solid color-mix(in srgb, var(--era-accent) 45%, var(--era-border))',
                            }}
                          />
                          {hasImg ? (
                            <button
                              type="button"
                              onClick={() => {
                                playThemeTapSound();
                                setLightboxItem({
                                  imageUrl: mem.imageUrl,
                                  title: mem.title,
                                  caption: mem.caption,
                                  dateKey: mem.dateKey,
                                  category: mem.category,
                                });
                              }}
                              className="relative aspect-[4/3] w-full overflow-hidden cursor-zoom-in focus:outline-none"
                              style={{
                                borderRadius: 'calc(var(--era-radius-input) * 0.5)',
                                border: '1px solid var(--era-border)',
                              }}
                            >
                              <img
                                src={mem.imageUrl}
                                alt={mem.title}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [mem.id]: true }))
                                }
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                              <span
                                className="absolute top-2 right-2 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                style={{
                                  backgroundColor: 'color-mix(in srgb, var(--era-surface) 88%, transparent)',
                                  color: 'var(--era-text-primary)',
                                }}
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </span>
                            </button>
                          ) : (
                            <div
                              className="aspect-[4/3] w-full flex flex-col items-center justify-center gap-1.5"
                              style={{
                                background:
                                  'linear-gradient(135deg, color-mix(in srgb, var(--era-accent) 18%, var(--era-surface)), color-mix(in srgb, var(--era-secondary) 16%, var(--era-surface)))',
                                borderRadius: 'calc(var(--era-radius-input) * 0.5)',
                                border: '1px solid var(--era-border)',
                              }}
                            >
                              <Camera className="w-5 h-5" style={{ color: 'var(--era-accent)' }} />
                              <span className="text-[10px] uppercase tracking-widest era-mono" style={{ color: 'var(--era-text-muted)' }}>
                                {mem.category}
                              </span>
                            </div>
                          )}

                          <div className="pt-3 px-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h5 className="text-sm font-bold era-display">{mem.title}</h5>
                              <span
                                className="inline-flex items-center gap-1 text-[10px] shrink-0"
                                style={{ color: 'var(--era-text-muted)' }}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: moodInfo.bg }}
                                />
                                {mem.mood}/5
                              </span>
                            </div>
                            {mem.caption && (
                              <p
                                className="text-[16px] leading-snug"
                                style={{
                                  fontFamily: "'Caveat', var(--era-font-display), cursive",
                                  color: 'var(--era-text-secondary)',
                                }}
                              >
                                {mem.caption}
                              </p>
                            )}
                            {mem.tags.length > 0 && (
                              <p className="text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                                {mem.tags.map((t) => `#${t}`).join('  ')}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* MY DAY / Wellness / Health Snippets for this date */}
              {(selectedDayDetails.dayDailyLog ||
                selectedDayDetails.dayHealthLog ||
                selectedDayDetails.dayWellnessLog) && (
                <div className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--era-border)' }}>
                  <h4 className="text-sm font-bold era-display flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    MY DAY &amp; Wellness Snapshot
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedDayDetails.dayDailyLog && (
                      <div
                        className="p-3.5 space-y-2"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                          <span>Mood {selectedDayDetails.dayDailyLog.mood}/5</span>
                          <span>·</span>
                          <span>Energy {selectedDayDetails.dayDailyLog.energy}/5</span>
                          <span>·</span>
                          <span>Focus {selectedDayDetails.dayDailyLog.focus}/5</span>
                        </div>
                        {selectedDayDetails.dayDailyLog.brainDump && (
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-primary)' }}>
                            <strong className="font-semibold">Journal: </strong>
                            {selectedDayDetails.dayDailyLog.brainDump}
                          </p>
                        )}
                        {selectedDayDetails.dayDailyLog.personalNotes && (
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                            <strong className="font-semibold">Notes: </strong>
                            {selectedDayDetails.dayDailyLog.personalNotes}
                          </p>
                        )}
                        {selectedDayDetails.dayDailyLog.activitySummary && (
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                            <strong className="font-semibold">Activity: </strong>
                            {selectedDayDetails.dayDailyLog.activitySummary}
                          </p>
                        )}
                      </div>
                    )}

                    {(selectedDayDetails.dayHealthLog || selectedDayDetails.dayWellnessLog) && (
                      <div
                        className="p-3.5 space-y-2 text-xs"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <p className="font-bold text-[11px] uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                          Health &amp; Hydration
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {(selectedDayDetails.dayHealthLog?.sleepHours ?? selectedDayDetails.dayWellnessLog?.sleepHours ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 era-mono">
                              <Moon className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                              {selectedDayDetails.dayHealthLog?.sleepHours ?? selectedDayDetails.dayWellnessLog?.sleepHours}h sleep
                            </span>
                          )}
                          {(selectedDayDetails.dayWellnessLog?.waterGlasses ?? selectedDayDetails.dayHealthLog?.waterGlasses ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 era-mono">
                              <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                              {selectedDayDetails.dayWellnessLog?.waterGlasses ?? selectedDayDetails.dayHealthLog?.waterGlasses} glasses
                            </span>
                          )}
                          {(selectedDayDetails.dayHealthLog?.workoutMinutes ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 era-mono">
                              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                              {selectedDayDetails.dayHealthLog?.workoutMinutes}m {selectedDayDetails.dayHealthLog?.workoutType || 'workout'}
                            </span>
                          )}
                        </div>
                        {selectedDayDetails.dayHealthLog?.wellnessGoal && (
                          <p style={{ color: 'var(--era-text-secondary)' }}>
                            Goal: {selectedDayDetails.dayHealthLog.wellnessGoal}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= FULL-SCREEN PHOTO LIGHTBOX ================= */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8 bg-black/85 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo preview: ${lightboxItem.title}`}
          onClick={() => setLightboxItem(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label="Close photo lightbox"
            className="fixed top-4 right-4 z-[75] p-2.5 rounded-full transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
            }}
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="max-w-4xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="p-3 sm:p-4 pb-5 max-w-full flex flex-col items-center gap-3"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'calc(var(--era-radius-card) * 0.7)',
                boxShadow: 'var(--era-card-shadow)',
              }}
            >
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] max-w-[85vw] object-contain"
                style={{ borderRadius: 'calc(var(--era-radius-input) * 0.5)' }}
              />
              <div className="w-full px-1 flex flex-wrap items-baseline justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <h4
                    className="text-base font-bold era-display"
                    style={{ color: 'var(--era-text-primary)' }}
                  >
                    {lightboxItem.title}
                  </h4>
                  {lightboxItem.caption && (
                    <p
                      className="text-xl leading-snug"
                      style={{
                        fontFamily: "'Caveat', var(--era-font-display), cursive",
                        color: 'var(--era-text-secondary)',
                      }}
                    >
                      {lightboxItem.caption}
                    </p>
                  )}
                </div>
                {lightboxItem.dateKey && (
                  <span className="text-xs era-mono shrink-0" style={{ color: 'var(--era-text-muted)' }}>
                    {lightboxItem.dateKey}
                    {lightboxItem.category ? ` · ${lightboxItem.category}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
