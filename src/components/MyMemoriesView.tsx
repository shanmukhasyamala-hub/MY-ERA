import React, { useMemo, useRef, useState } from 'react';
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
  Calendar,
  Camera,
  Flame,
  Grid,
  ImagePlus,
  Loader2,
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
import type { MemoryCategory } from '../types';

interface MyMemoriesViewProps {
  cardClass: string;
  buttonClass: string;
}

type MemoriesTab = 'gallery' | 'pixels' | 'recaps' | 'wrapped';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOOD_COLORS: Record<number, { bg: string; label: string }> = {
  1: { bg: '#64748B', label: 'Heavy (1)' },
  2: { bg: '#F97316', label: 'Low (2)' },
  3: { bg: '#EAB308', label: 'Steady (3)' },
  4: { bg: '#22C55E', label: 'Good (4)' },
  5: { bg: '#8B5CF6', label: 'Radiant (5)' },
};

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export const MyMemoriesView: React.FC<MyMemoriesViewProps> = ({ cardClass, buttonClass }) => {
  const { user, profile, goals, habits } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const { todayKey, tasks, expenses, wellnessLogs } = useDailyData();
  const { memories, dailyLogs, healthLogs, studySessions, projects, addMemory, editMemory, removeMemory } =
    usePhase4Data();

  const currentYear = Number(todayKey.slice(0, 4)) || 2026;
  const [activeTab, setActiveTab] = useState<MemoriesTab>('gallery');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(Number(todayKey.slice(5, 7)) || 1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MemoryCategory | 'all'>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedPixelKey, setSelectedPixelKey] = useState<string | null>(null);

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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMemories.map((mem) => {
                const hasImg = Boolean(mem.imageUrl) && !brokenImages[mem.id];
                const moodInfo = MOOD_COLORS[mem.mood] || MOOD_COLORS[4];
                return (
                  <article
                    key={mem.id}
                    className={`overflow-hidden flex flex-col ${cardClass}`}
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <div
                      className="relative h-44 w-full flex items-end p-3.5 overflow-hidden"
                      style={{
                        background:
                          mem.category === 'achievement'
                            ? 'linear-gradient(135deg, #F59E0B, #EF4444)'
                            : mem.category === 'milestone'
                              ? 'linear-gradient(135deg, #6366F1, #8B5CF6)'
                              : theme.previewGradient,
                      }}
                    >
                      {hasImg && (
                        <img
                          src={mem.imageUrl}
                          alt={mem.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [mem.id]: true }))
                          }
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(15,23,42,0.8) 0%, rgba(15,23,42,0.08) 70%)',
                        }}
                      />
                      <div className="relative z-10 w-full flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                            {mem.category} · {mem.dateKey}
                          </span>
                          <h3 className="text-base font-bold truncate">{mem.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => void editMemory(mem.id, { highlight: !mem.highlight })}
                          aria-label="Toggle highlight"
                          className="p-1"
                        >
                          <Star
                            className="w-4 h-4"
                            fill={mem.highlight ? '#FACC15' : 'none'}
                            color={mem.highlight ? '#FACC15' : '#FFFFFF'}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        {mem.caption && (
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                            {mem.caption}
                          </p>
                        )}
                        {mem.tags.length > 0 && (
                          <p className="text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                            {mem.tags.map((t) => `#${t}`).join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t text-xs" style={{ borderColor: 'var(--era-border)' }}>
                        <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--era-text-muted)' }}>
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: moodInfo.bg }}
                          />
                          {moodInfo.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeMemory(mem.id)}
                          aria-label={`Delete ${mem.title}`}
                          className="p-1"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
                      const color = entry ? MOOD_COLORS[entry.mood]?.bg : 'var(--era-surface-alt)';
                      return (
                        <button
                          key={dk}
                          type="button"
                          onClick={() => setSelectedPixelKey(dk)}
                          title={entry ? `${dk} · Mood ${entry.mood}/5 (${entry.source})` : `${dk} · Not logged`}
                          className="h-4 rounded-sm transition-transform hover:scale-125"
                          style={{
                            backgroundColor: color,
                            border:
                              selectedPixelKey === dk
                                ? '1.5px solid var(--era-text-primary)'
                                : '1px solid var(--era-border)',
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {selectedPixelKey && (
            <div
              className="p-3.5 text-xs flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div>
                <strong className="era-mono">{selectedPixelKey}</strong>
                {moodByDate.has(selectedPixelKey) ? (
                  <span className="ml-2" style={{ color: 'var(--era-text-secondary)' }}>
                    Mood {moodByDate.get(selectedPixelKey)!.mood}/5 · via{' '}
                    {moodByDate.get(selectedPixelKey)!.source}
                    {moodByDate.get(selectedPixelKey)!.note
                      ? ` — "${moodByDate.get(selectedPixelKey)!.note!.slice(0, 120)}"`
                      : ''}
                  </span>
                ) : (
                  <span className="ml-2" style={{ color: 'var(--era-text-muted)' }}>
                    No mood entry logged on this day.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPixelKey(null)}
                className="text-[11px]"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Close
              </button>
            </div>
          )}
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
    </div>
  );
};
