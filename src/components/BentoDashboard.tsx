import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  HeartPulse,
  Moon,
  Pause,
  Pill,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { useFinanceData } from '../hooks/useFinanceData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { useVoiceNoteRecorder } from '../hooks/useVoiceNoteRecorder';
import {
  computeAttendanceStats,
  computeHabitStreak,
  computeLevelFromXp,
  daysUntilDate,
  getThemeAttendanceCue,
} from '../utils/lifeMath';
import {
  OFFICIAL_ACHIEVEMENT_META,
  THEME_COLLECTIBLES,
} from '../services/gamificationCatalog';
import { CollectibleSymbol } from './CollectibleSymbol';
import { ThemeBadgeImage } from './SheetBadgeImage';
import {
  ThemeBudgetGauge,
  ThemeHabitBadge,
  ThemeHydrationVisual,
  ThemeQuestDial,
} from './ThemeBentoVisuals';
import { AmbientSoundscapeMixer } from './AmbientSoundscapeMixer';
import { VoiceNoteControls } from './VoiceNoteControls';
import {
  DEFAULT_BENTO_LAYOUT,
  type BentoWidgetId,
  type WorkspaceView,
} from '../types';

interface BentoDashboardProps {
  onNavigate: (view: WorkspaceView) => void;
  cardClass: string;
  buttonClass: string;
}

const WIDGET_META: Record<BentoWidgetId, { title: string; target: WorkspaceView }> = {
  quests: { title: "Today's Quests", target: 'tasks' },
  money: { title: 'My Money', target: 'money' },
  education: { title: 'My Education', target: 'education' },
  wellness: { title: 'My Wellness & Meds', target: 'wellness' },
  habits: { title: 'Active Habits', target: 'habits' },
  notes: { title: 'Quick Notes & Voice', target: 'diary' },
};

const MOOD_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Inspired',
};

const EXPENSE_CATEGORIES = ['Food', 'Travel', 'Study', 'Subscriptions', 'Shopping', 'Bills', 'Other'];

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export const BentoDashboard: React.FC<BentoDashboardProps> = ({
  onNavigate,
  cardClass,
  buttonClass,
}) => {
  const { profile, habits, togglePinnedBadge } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    todayDow,
    currentMonthKey,
    tasks,
    habitLogs,
    subjects,
    timetable,
    attendanceLogs,
    medications,
    medicationLogs,
    expenses,
    notes,
    todayWellness,
    addTask,
    toggleTaskComplete,
    toggleHabitForDate,
    markAttendance,
    markMedicationDose,
    addExpense,
    addNote,
    updateTodayWellness,
    saveDashboardConfig,
  } = useDailyData();
  const { unifiedTransactions, monthlySpentTotal, todaySpentTotal } = useFinanceData();
  const { todayDailyLog, saveDailyLog } = usePhase4Data();

  // Configurable widget layout drawer
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const activeLayout: BentoWidgetId[] = useMemo(() => {
    const saved = profile?.dashboardLayout;
    if (Array.isArray(saved) && saved.length > 0) {
      const valid = saved.filter((id): id is BentoWidgetId =>
        DEFAULT_BENTO_LAYOUT.includes(id)
      );
      const missing = DEFAULT_BENTO_LAYOUT.filter((id) => !valid.includes(id));
      return [...valid, ...missing];
    }
    return [...DEFAULT_BENTO_LAYOUT];
  }, [profile?.dashboardLayout]);

  const hiddenWidgets: BentoWidgetId[] = useMemo(() => {
    return Array.isArray(profile?.hiddenWidgets) ? profile.hiddenWidgets : [];
  }, [profile?.hiddenWidgets]);

  const [draftLayout, setDraftLayout] = useState<BentoWidgetId[]>(activeLayout);
  const [draftHidden, setDraftHidden] = useState<BentoWidgetId[]>(hiddenWidgets);
  const [savingLayout, setSavingLayout] = useState(false);

  useEffect(() => {
    setDraftLayout(activeLayout);
    setDraftHidden(hiddenWidgets);
  }, [activeLayout, hiddenWidgets]);

  // Card 1: Quick Quest state
  const [quickQuest, setQuickQuest] = useState('');
  const [addingQuest, setAddingQuest] = useState(false);

  // Card 2: Quick Expense popover state
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('Food');

  // Card 3: Focus Timer state (25 min default)
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          notify('Focus session complete!', 'Great deep-work block.', 'success');
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, notify]);

  // Card 6: Quick Notes + Voice Brain Dump (with Pause / Resume — never auto-splits notes)
  const [noteInput, setNoteInput] = useState('');
  const [noteSource, setNoteSource] = useState<'text' | 'voice'>('text');
  const noteInputRef = useRef(noteInput);
  noteInputRef.current = noteInput;

  const quickVoiceRecorder = useVoiceNoteRecorder({
    lang: 'en-US',
    getCurrentText: () => noteInputRef.current,
    onTextChange: (nextText) => {
      setNoteInput(nextText.slice(0, 800));
      setNoteSource('voice');
    },
    onSave: async (finalText) => {
      await addNote(finalText.slice(0, 800), 'voice');
      setNoteInput('');
      setNoteSource('text');
    },
    onDiscard: (restoredText) => {
      if (!restoredText.trim()) setNoteSource('text');
    },
    onUnavailable: (title, msg) => notify(title, msg, 'warning'),
  });

  // ================= DERIVED CARD METRICS =================

  // Card 1: Tasks / Quests
  const sortedTasks = useMemo(() => {
    const weight = { high: 0, medium: 1, low: 2 };
    return [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return weight[a.priority] - weight[b.priority];
    });
  }, [tasks]);

  const completedTasksCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );
  const taskProgressPct = useMemo(
    () => (tasks.length === 0 ? 0 : Math.round((completedTasksCount / tasks.length) * 100)),
    [tasks.length, completedTasksCount]
  );
  const earnedTaskXp = useMemo(
    () => tasks.filter((t) => t.completed).reduce((sum, t) => sum + t.xpReward, 0),
    [tasks]
  );

  // Card 2: Money (unified real income + expenses)
  const currency = profile?.currency || 'INR';
  const monthlyBudget = profile?.monthlyBudget ?? 1000;
  const monthlyIncomeTotal = useMemo(
    () =>
      unifiedTransactions
        .filter((t) => t.type === 'income' && t.monthKey === currentMonthKey)
        .reduce((sum, t) => sum + t.amount, 0),
    [unifiedTransactions, currentMonthKey]
  );
  const spentMonth = monthlySpentTotal;
  const spentToday = todaySpentTotal;
  const remainingBudget = monthlyBudget - spentMonth;
  const budgetUsedPct =
    monthlyBudget > 0 ? Math.min(100, Math.round((spentMonth / monthlyBudget) * 100)) : 0;

  // Build 7-bucket real spending sparkline points from this month's expenses
  const moneySparklinePoints = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    const monthExpenses = unifiedTransactions.filter(
      (t) => t.type === 'expense' && t.monthKey === currentMonthKey
    );
    for (const tx of monthExpenses) {
      const dayNum = Math.max(1, Math.min(31, Number(tx.dateKey.slice(8, 10)) || 1));
      const idx = Math.min(6, Math.floor(((dayNum - 1) / 31) * 7));
      buckets[idx] += tx.amount;
    }
    // Cumulative curve for smooth readable spending trend
    let running = 0;
    return buckets.map((b) => {
      running += b;
      return running;
    });
  }, [unifiedTransactions, currentMonthKey]);

  // Card 3: Education
  const targetPct = profile?.attendanceTarget ?? 75;
  const overallAttendance = useMemo(() => {
    const attended = subjects.reduce((s, sub) => s + sub.attendedCount, 0);
    const bunked = subjects.reduce((s, sub) => s + sub.bunkedCount, 0);
    return computeAttendanceStats(attended, bunked, targetPct);
  }, [subjects, targetPct]);

  const todayClasses = useMemo(() => {
    return timetable
      .filter((slot) => slot.dayOfWeek === todayDow)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetable, todayDow]);

  const examDaysLeft = useMemo(
    () => daysUntilDate(profile?.nextExamDate, profile?.timezone),
    [profile?.nextExamDate, profile?.timezone]
  );

  // Card 4: Medications + Wellness
  const activeTodayMedSlots = useMemo(() => {
    const rows: Array<{
      med: (typeof medications)[number];
      slotLabel: string;
      status: 'taken' | 'skipped' | null;
    }> = [];
    for (const med of medications) {
      if (med.startDate && todayKey < med.startDate) continue;
      if (med.endDate && todayKey > med.endDate) continue;
      for (const slotLabel of med.schedule) {
        const log = medicationLogs.find(
          (l) =>
            l.medicationId === med.id &&
            l.dateKey === todayKey &&
            l.slotLabel === slotLabel
        );
        rows.push({
          med,
          slotLabel,
          status: log ? log.status : null,
        });
      }
    }
    return rows;
  }, [medications, medicationLogs, todayKey]);

  const takenMedsCount = useMemo(
    () => activeTodayMedSlots.filter((r) => r.status === 'taken').length,
    [activeTodayMedSlots]
  );
  const lowStockMeds = useMemo(
    () => medications.filter((m) => m.remainingPills <= m.lowStockThreshold),
    [medications]
  );

  // Card 5: Habits
  const tz = profile?.timezone || 'UTC';
  const habitsWithLiveStreak = useMemo(() => {
    return habits.map((h) => {
      const doneToday =
        habitLogs.some((l) => l.habitId === h.id && l.dateKey === todayKey && l.completed) ||
        (h.lastCompletedDate === todayKey && h.completedToday);
      const streak = computeHabitStreak(h, habitLogs, tz);
      return { ...h, doneToday, liveStreak: streak };
    });
  }, [habits, habitLogs, todayKey, tz]);

  const topStreak = useMemo(
    () => habitsWithLiveStreak.reduce((max, h) => Math.max(max, h.liveStreak), 0),
    [habitsWithLiveStreak]
  );

  // Theme-authentic alternating card showcase variants (matches Screenshots 2, 6, 9)
  const getVariantCardClass = (widgetId: BentoWidgetId): string => {
    if (theme.id === 'alpine-chalet' && (widgetId === 'money' || widgetId === 'wellness' || widgetId === 'notes')) {
      return `${cardClass} era-chalet-cream-card`;
    }
    if (theme.id === 'cat-mouse-chase' && (widgetId === 'quests' || widgetId === 'education')) {
      return `${cardClass} era-cel-sky-card`;
    }
    if (theme.id === 'storybook-treehouse' && widgetId === 'money') {
      return `${cardClass} era-treehouse-leaf-card`;
    }
    return cardClass;
  };

  // ================= HANDLERS =================

  const handleQuickQuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuest.trim() || addingQuest) return;
    playThemeTapSound();
    setAddingQuest(true);
    try {
      await addTask({ title: quickQuest.trim(), priority: 'medium' });
      setQuickQuest('');
    } finally {
      setAddingQuest(false);
    }
  };

  const handleQuickExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(expAmount);
    if (!expTitle.trim() || Number.isNaN(numeric) || numeric <= 0) return;
    playThemeTapSound();
    await addExpense({
      title: expTitle.trim(),
      amount: numeric,
      category: expCategory,
    });
    setExpTitle('');
    setExpAmount('');
    setExpenseFormOpen(false);
  };

  const handleQuickNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quickVoiceRecorder.isActive) {
      playThemeTapSound();
      await quickVoiceRecorder.stopAndSave();
      return;
    }
    if (!noteInput.trim()) return;
    playThemeTapSound();
    await addNote(noteInput.trim(), noteSource);
    setNoteInput('');
    setNoteSource('text');
  };

  const moveDraftWidget = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftLayout.length) return;
    playThemeTapSound();
    const copy = [...draftLayout];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setDraftLayout(copy);
  };

  const toggleDraftHidden = (id: BentoWidgetId) => {
    playThemeTapSound();
    setDraftHidden((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveLayout = async () => {
    setSavingLayout(true);
    try {
      await saveDashboardConfig(draftLayout, draftHidden);
      setCustomizeOpen(false);
    } finally {
      setSavingLayout(false);
    }
  };

  const visibleWidgets = activeLayout.filter((id) => !hiddenWidgets.includes(id));

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ================= CARD RENDERER =================

  const renderWidget = (widgetId: BentoWidgetId) => {
    const effectiveCardClass = getVariantCardClass(widgetId);

    switch (widgetId) {
      case 'quests': {
        return (
          <article
            key="quests"
            className={`p-5 flex flex-col justify-between gap-3.5 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ThemeQuestDial
                    universeId={theme.id}
                    pct={taskProgressPct}
                    completed={completedTasksCount}
                    total={tasks.length}
                  />
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">
                      Today&apos;s {theme.vocabulary.tasks}
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      +{earnedTaskXp} XP earned today
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleQuickQuestSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={140}
                  value={quickQuest}
                  onChange={(e) => setQuickQuest(e.target.value)}
                  placeholder={`Add priority ${theme.vocabulary.tasks.toLowerCase()}...`}
                  className="flex-1 min-w-0 px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!quickQuest.trim() || addingQuest}
                  aria-label="Add quick quest"
                  className={`px-3 py-2 text-xs font-semibold disabled:opacity-45 shrink-0 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>

              {sortedTasks.length === 0 ? (
                <div
                  className="p-4 text-center space-y-1"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <p className="text-xs font-semibold">No quests queued yet</p>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    Add your top 3 priorities above to start earning Life XP.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {sortedTasks.slice(0, 4).map((task) => {
                    const pColor =
                      task.priority === 'high'
                        ? 'var(--era-danger)'
                        : task.priority === 'medium'
                          ? 'var(--era-warning)'
                          : 'var(--era-text-muted)';
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => {
                          playThemeTapSound();
                          void toggleTaskComplete(task);
                        }}
                        className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors"
                        style={{
                          backgroundColor: task.completed
                            ? 'var(--era-accent-soft)'
                            : 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                            style={{
                              backgroundColor: task.completed ? 'var(--era-accent)' : 'transparent',
                              borderColor: task.completed
                                ? 'var(--era-accent)'
                                : 'var(--era-border-strong)',
                              color: 'var(--era-accent-text)',
                            }}
                          >
                            {task.completed && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={`text-xs font-medium truncate ${
                              task.completed ? 'line-through opacity-70' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <span
                          className="text-[11px] font-bold era-mono tabular-nums shrink-0"
                          style={{ color: pColor }}
                        >
                          +{task.xpReward} XP
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Streak Banner */}
            <div
              className="px-3 py-1.5 flex items-center justify-between text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                color: 'var(--era-text-primary)',
                borderRadius: 'var(--era-radius-input)',
                border: '1px solid var(--era-border)',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                {topStreak}d {theme.vocabulary.streakUnit}
              </span>
              <span className="era-mono tabular-nums" style={{ color: 'var(--era-accent)' }}>
                {taskProgressPct}% Done
              </span>
            </div>
          </article>
        );
      }

      case 'money': {
        const isOverBudget = remainingBudget < 0;
        const alertLabel = isOverBudget
          ? '100% Budget Exceeded'
          : budgetUsedPct >= 80
            ? '80% Alert Threshold'
            : budgetUsedPct >= 50
              ? '50% Budget Reached'
              : null;

        return (
          <article
            key="money"
            className={`p-5 flex flex-col justify-between gap-3.5 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                  >
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">
                      {theme.vocabulary.budgetLabel}
                    </h2>
                    <p className="text-xs truncate" style={{ color: 'var(--era-text-muted)' }}>
                      Manual Finance · {currentMonthKey}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('money')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 3-Column Financial Snapshot: Income / Expenses / Remaining */}
              <div
                className="p-3 space-y-2.5"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-input)',
                  border: '1px solid var(--era-border)',
                }}
              >
                <div className="grid grid-cols-3 gap-2 text-left">
                  <div className="min-w-0">
                    <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                      Income
                    </p>
                    <p className="text-xs sm:text-sm font-extrabold era-mono tabular-nums truncate" style={{ color: 'var(--era-success)' }}>
                      {formatMoney(monthlyIncomeTotal, currency)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                      Expenses
                    </p>
                    <p className="text-xs sm:text-sm font-extrabold era-mono tabular-nums truncate" style={{ color: 'var(--era-danger)' }}>
                      {formatMoney(spentMonth, currency)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                      Remaining
                    </p>
                    <p
                      className="text-xs sm:text-sm font-extrabold era-mono tabular-nums truncate"
                      style={{ color: isOverBudget ? 'var(--era-danger)' : 'var(--era-text-primary)' }}
                    >
                      {formatMoney(remainingBudget, currency)}
                    </p>
                  </div>
                </div>

                {/* Theme-specific Budget Visualizer (Swiss Cheese / Cassette / Pixel Bar / Sparkline) */}
                <ThemeBudgetGauge
                  universeId={theme.id}
                  usedPct={budgetUsedPct}
                  isOverBudget={isOverBudget}
                  sparklinePoints={moneySparklinePoints}
                />

                <div className="flex items-center justify-between gap-2 text-[10px] era-mono tabular-nums">
                  <span style={{ color: 'var(--era-text-muted)' }}>
                    Today: {formatMoney(spentToday, currency)} · {budgetUsedPct}% of {formatMoney(monthlyBudget, currency)}
                  </span>
                  {alertLabel && (
                    <span
                      className="inline-flex items-center gap-1 font-bold shrink-0"
                      style={{ color: isOverBudget ? 'var(--era-danger)' : 'var(--era-warning)' }}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {alertLabel}
                    </span>
                  )}
                </div>
              </div>

              {expenseFormOpen ? (
                <form onSubmit={handleQuickExpenseSubmit} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Coffee, lunch, bus..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-24 px-2.5 py-1.5 text-xs era-mono tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value)}
                      className="px-2.5 py-1.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpenseFormOpen(false)}
                        className="px-2.5 py-1.5 text-xs font-medium"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className={`px-3 py-1.5 text-xs font-semibold ${buttonClass}`}
                        style={{
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                expenses.length > 0 && (
                  <div className="space-y-1">
                    {expenses.slice(0, 1).map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <span className="truncate font-medium">
                          Recent: {ex.title}{' '}
                          <span style={{ color: 'var(--era-text-muted)' }}>· {ex.category}</span>
                        </span>
                        <span className="era-mono tabular-nums font-semibold shrink-0">
                          -{formatMoney(ex.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>

            {!expenseFormOpen && (
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setExpenseFormOpen(true);
                }}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                + Add Expense
              </button>
            )}
          </article>
        );
      }

      case 'education': {
        const cue = getThemeAttendanceCue(theme.id, overallAttendance, targetPct);
        const statusColor =
          overallAttendance.status === 'danger'
            ? 'var(--era-danger)'
            : overallAttendance.status === 'caution'
              ? 'var(--era-warning)'
              : 'var(--era-success)';

        return (
          <article
            key="education"
            className={`p-5 flex flex-col justify-between gap-3.5 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                  >
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">My Education</h2>
                    <p className="text-xs truncate" style={{ color: 'var(--era-text-muted)' }}>
                      {theme.vocabulary.attendanceLabel} ·{' '}
                      <strong className="era-mono tabular-nums" style={{ color: statusColor }}>
                        {overallAttendance.totalHeld > 0
                          ? `${overallAttendance.currentPct.toFixed(1)}%`
                          : '—'}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('education')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Exam Countdown + Attendance Cue */}
              <div
                className="px-3 py-2 text-[11px] leading-snug space-y-1"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-input)',
                  color: 'var(--era-text-secondary)',
                  border:
                    overallAttendance.status === 'danger'
                      ? '1px solid var(--era-danger)'
                      : '1px solid var(--era-border)',
                }}
              >
                {profile?.nextExamName && examDaysLeft !== null && (
                  <p className="font-bold flex items-center gap-1.5" style={{ color: 'var(--era-accent)' }}>
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    Exam Countdown: {profile.nextExamName} ({examDaysLeft >= 0 ? `${examDaysLeft}d left` : 'Completed'})
                  </p>
                )}
                <p>{cue}</p>
              </div>

              {/* Today's scheduled classes */}
              {todayClasses.length === 0 ? (
                <div
                  className="p-3 text-center space-y-1.5"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <p className="text-xs font-semibold">No classes scheduled today</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('education')}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    Upload timetable or add subjects →
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {todayClasses.slice(0, 3).map((slot) => {
                    const subj = subjects.find((s) => s.id === slot.subjectId);
                    const existing = attendanceLogs.find(
                      (l) =>
                        l.subjectId === slot.subjectId &&
                        l.slotId === slot.id &&
                        l.dateKey === todayKey
                    );
                    return (
                      <div
                        key={slot.id}
                        className="px-2.5 py-2 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{slot.subjectName}</p>
                          <p className="text-[10px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                            {slot.startTime}–{slot.endTime}
                            {slot.room ? ` · ${slot.room}` : ''}
                          </p>
                        </div>
                        {subj && (
                          <div className="flex items-center gap-1 shrink-0">
                            {(['attended', 'bunked', 'cancelled'] as const).map((st) => {
                              const active = existing?.status === st;
                              const shortLabel = st === 'attended' ? 'Att' : st === 'bunked' ? 'Bunk' : 'Canc';
                              const activeBg =
                                st === 'attended'
                                  ? 'var(--era-success)'
                                  : st === 'bunked'
                                    ? 'var(--era-danger)'
                                    : 'var(--era-text-muted)';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => {
                                    playThemeTapSound();
                                    void markAttendance(subj, st, slot.id);
                                  }}
                                  className="px-1.5 py-1 text-[10px] font-bold transition-colors"
                                  style={{
                                    backgroundColor: active ? activeBg : 'var(--era-surface)',
                                    color: active ? '#FFFFFF' : 'var(--era-text-secondary)',
                                    borderRadius: '4px',
                                    border: '1px solid var(--era-border)',
                                  }}
                                >
                                  {shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Focus Timer Bar + Ambient Soundscape Mixer */}
            <div className="space-y-2">
              <div
                className="px-3 py-2 flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-input)',
                  border: '1px solid var(--era-border)',
                }}
              >
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                  <span className="text-xs font-semibold">Focus Timer</span>
                  <span className="text-sm font-extrabold era-mono tabular-nums">
                    {formatTimer(focusSeconds)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      setFocusRunning((r) => !r);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold ${buttonClass}`}
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {focusRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {focusRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusRunning(false);
                      setFocusSeconds(25 * 60);
                    }}
                    aria-label="Reset focus timer"
                    className="p-1.5 rounded"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      color: 'var(--era-text-muted)',
                    }}
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <AmbientSoundscapeMixer compact />
            </div>
          </article>
        );
      }

      case 'wellness': {
        return (
          <article
            key="wellness"
            className={`p-5 flex flex-col justify-between gap-3 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                  >
                    <HeartPulse className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">
                      My Wellness &amp; Meds
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {activeTodayMedSlots.length > 0
                        ? `${takenMedsCount} of ${activeTodayMedSlots.length} meds taken today`
                        : 'Daily vitals & medicine checklist'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('wellness')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {lowStockMeds.length > 0 && (
                <div
                  className="flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                    color: 'var(--era-warning)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Refill alert: {lowStockMeds[0].name} ({lowStockMeds[0].remainingPills} left)
                  </span>
                </div>
              )}

              {/* Today's Medicine Checklist */}
              {activeTodayMedSlots.length === 0 ? (
                <div
                  className="px-3 py-2 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <span className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                    Track prescriptions or supplements
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('wellness')}
                    className="text-xs font-semibold whitespace-nowrap"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    + Add Med
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeTodayMedSlots.slice(0, 2).map(({ med, slotLabel, status }) => (
                    <div
                      key={`${med.id}-${slotLabel}`}
                      className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Pill className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--era-accent)' }} />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{med.name}</p>
                          <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                            {slotLabel} · {med.dosage}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            void markMedicationDose(med, slotLabel, 'taken');
                          }}
                          className="px-2 py-1 text-[10px] font-bold"
                          style={{
                            backgroundColor:
                              status === 'taken' ? 'var(--era-success)' : 'var(--era-surface)',
                            color: status === 'taken' ? '#FFFFFF' : 'var(--era-text-secondary)',
                            borderRadius: '4px',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            void markMedicationDose(med, slotLabel, 'skipped');
                          }}
                          className="px-2 py-1 text-[10px] font-bold"
                          style={{
                            backgroundColor:
                              status === 'skipped' ? 'var(--era-warning)' : 'var(--era-surface)',
                            color: status === 'skipped' ? '#111827' : 'var(--era-text-secondary)',
                            borderRadius: '4px',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          Skip
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive Hydration Flasks/Glasses + Sleep + Mood/Energy/Focus Sliders */}
            <div
              className="pt-2.5 border-t space-y-2"
              style={{ borderColor: 'var(--era-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                  <Moon className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                  <span>Sleep:</span>
                  <strong className="era-mono tabular-nums">{todayWellness.sleepHours}h</strong>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Decrease sleep"
                    onClick={() =>
                      void updateTodayWellness({
                        sleepHours: Math.max(0, Number((todayWellness.sleepHours - 0.5).toFixed(1))),
                      })
                    }
                    className="w-5 h-5 text-xs font-bold rounded"
                    style={{ backgroundColor: 'var(--era-surface-alt)' }}
                  >
                    -
                  </button>
                  <button
                    type="button"
                    aria-label="Increase sleep"
                    onClick={() =>
                      void updateTodayWellness({
                        sleepHours: Math.min(16, Number((todayWellness.sleepHours + 0.5).toFixed(1))),
                      })
                    }
                    className="w-5 h-5 text-xs font-bold rounded"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                    }}
                  >
                    +
                  </button>
                </div>
              </div>

              <ThemeHydrationVisual
                universeId={theme.id}
                glasses={todayWellness.waterGlasses}
                target={todayWellness.waterTarget}
                onSelectCount={(nextCount) => {
                  playThemeTapSound();
                  void updateTodayWellness({ waterGlasses: nextCount });
                }}
                onChangeTarget={(nextTarget) => {
                  playThemeTapSound();
                  void updateTodayWellness({ waterTarget: nextTarget });
                }}
              />

              {/* Mood, Energy & Focus Sliders (all persisted to Firestore) */}
              <div className="grid grid-cols-1 gap-1.5 pt-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bento-mood-slider"
                    className="w-24 text-[11px] font-medium whitespace-nowrap"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Mood: <strong style={{ color: 'var(--era-text-primary)' }}>{MOOD_LABELS[todayWellness.mood] || 'Steady'}</strong>
                  </label>
                  <input
                    id="bento-mood-slider"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={todayWellness.mood}
                    onChange={(e) => void updateTodayWellness({ mood: Number(e.target.value) })}
                    className="flex-1"
                    style={{ accentColor: 'var(--era-accent)' }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bento-energy-slider"
                    className="w-24 text-[11px] font-medium whitespace-nowrap"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Energy: <strong className="era-mono tabular-nums" style={{ color: 'var(--era-text-primary)' }}>{todayDailyLog.energy * 20}%</strong>
                  </label>
                  <input
                    id="bento-energy-slider"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={todayDailyLog.energy}
                    onChange={(e) => void saveDailyLog(todayKey, { energy: Number(e.target.value) })}
                    className="flex-1"
                    style={{ accentColor: 'var(--era-secondary)' }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bento-focus-slider"
                    className="w-24 text-[11px] font-medium whitespace-nowrap"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Focus: <strong className="era-mono tabular-nums" style={{ color: 'var(--era-text-primary)' }}>{todayDailyLog.focus * 20}%</strong>
                  </label>
                  <input
                    id="bento-focus-slider"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={todayDailyLog.focus}
                    onChange={(e) => void saveDailyLog(todayKey, { focus: Number(e.target.value) })}
                    className="flex-1"
                    style={{ accentColor: 'var(--era-success)' }}
                  />
                </div>
              </div>
            </div>
          </article>
        );
      }

      case 'habits': {
        const doneCount = habitsWithLiveStreak.filter((h) => h.doneToday).length;
        return (
          <article
            key="habits"
            className={`p-5 flex flex-col justify-between gap-3.5 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                  >
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">
                      Active {theme.vocabulary.habits}
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {doneCount}/{habits.length} checked today
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {habitsWithLiveStreak.length === 0 ? (
                <div
                  className="p-4 text-center space-y-2"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <p className="text-xs font-semibold">{theme.vocabulary.emptyHabitsTitle}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('habits')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold ${buttonClass}`}
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Habit
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {habitsWithLiveStreak.slice(0, 5).map((h, idx) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        void toggleHabitForDate(h);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors"
                      style={{
                        backgroundColor: h.doneToday
                          ? 'var(--era-accent-soft)'
                          : 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ThemeHabitBadge universeId={theme.id} index={idx} done={h.doneToday} />
                        <span
                          className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                          style={{
                            backgroundColor: h.doneToday ? 'var(--era-accent)' : 'transparent',
                            borderColor: h.doneToday
                              ? 'var(--era-accent)'
                              : 'var(--era-border-strong)',
                            color: 'var(--era-accent-text)',
                          }}
                        >
                          {h.doneToday && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={`text-xs font-medium truncate ${
                            h.doneToday ? 'line-through opacity-70' : ''
                          }`}
                        >
                          {h.title}
                        </span>
                      </div>
                      <span
                        className="text-[11px] font-bold era-mono tabular-nums shrink-0"
                        style={{ color: h.liveStreak > 0 ? 'var(--era-accent)' : 'var(--era-text-muted)' }}
                      >
                        {h.liveStreak}d
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </article>
        );
      }

      case 'notes': {
        return (
          <article
            key="notes"
            className={`p-5 flex flex-col justify-between gap-3.5 min-h-[320px] ${effectiveCardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                  >
                    <StickyNote className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold era-display truncate">
                      Quick Notes &amp; Voice
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {notes.length} saved brain dump{notes.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('diary')}
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline whitespace-nowrap"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full View
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleQuickNoteSubmit} className="space-y-2">
                <textarea
                  rows={2}
                  maxLength={800}
                  value={noteInput}
                  onChange={(e) => {
                    setNoteInput(e.target.value);
                    if (noteSource === 'voice' && !quickVoiceRecorder.isActive) {
                      setNoteSource('text');
                    }
                  }}
                  placeholder={
                    quickVoiceRecorder.isRecording
                      ? 'Recording... pause anytime and resume into this note'
                      : quickVoiceRecorder.isPaused
                        ? 'Paused — click Resume to keep talking'
                        : 'Voice note or type anything...'
                  }
                  className="w-full px-3 py-2 text-xs outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: quickVoiceRecorder.isRecording
                      ? '1px solid var(--era-danger)'
                      : quickVoiceRecorder.isPaused
                        ? '1px solid #D97706'
                        : '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <VoiceNoteControls
                    compact
                    status={quickVoiceRecorder.status}
                    formattedTime={quickVoiceRecorder.formattedTime}
                    idleLabel="Voice Input"
                    stopLabel="Stop & Save"
                    onStart={() => {
                      playThemeTapSound();
                      quickVoiceRecorder.start();
                    }}
                    onPause={() => {
                      playThemeTapSound();
                      quickVoiceRecorder.pause();
                    }}
                    onResume={() => {
                      playThemeTapSound();
                      quickVoiceRecorder.resume();
                    }}
                    onStopAndSave={() => {
                      playThemeTapSound();
                      void quickVoiceRecorder.stopAndSave();
                    }}
                    onDiscard={() => {
                      playThemeTapSound();
                      quickVoiceRecorder.discard();
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!noteInput.trim()}
                    className={`px-3.5 py-1.5 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    + Save Note
                  </button>
                </div>
              </form>

              {notes.length > 0 && (
                <div
                  className={
                    theme.id === 'pastel-scrapbook'
                      ? 'grid grid-cols-2 gap-2'
                      : 'space-y-1.5'
                  }
                >
                  {notes.slice(0, 2).map((n, idx) => (
                    <div
                      key={n.id}
                      className="px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor:
                          theme.id === 'pastel-scrapbook'
                            ? idx === 0
                              ? '#fef4c7'
                              : '#e6f4ea'
                            : theme.id === 'retro-arcade'
                              ? 'rgba(250, 204, 21, 0.14)'
                              : 'var(--era-surface-alt)',
                        color: theme.id === 'pastel-scrapbook' ? '#362925' : 'var(--era-text-primary)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <p className="line-clamp-2 font-medium">{n.content}</p>
                      <p
                        className="text-[10px] mt-0.5"
                        style={{
                          color: theme.id === 'pastel-scrapbook' ? '#6d574f' : 'var(--era-text-muted)',
                        }}
                      >
                        {n.source === 'voice' ? 'Voice' : 'Note'} · {n.dateKey}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Dashboard Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="px-3 py-1.5 inline-flex items-center gap-2"
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          <span className="text-xs font-extrabold era-display">{theme.name}</span>
          <span className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
            · {theme.eraLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'projects', label: 'Projects' },
              { id: 'goals', label: 'Dreams' },
              { id: 'memories', label: 'Memories' },
              { id: 'rewards', label: 'Rewards & XP' },
            ] as const
          ).map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                onNavigate(w.id);
              }}
              className="px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {w.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setCustomizeOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize Grid
          </button>
        </div>
      </div>

      {/* Pinned Achievements Row on MY HOME (up to 6 exact cropped active-theme badges) */}
      {(() => {
        const pinnedIds = (profile?.gamification?.pinnedBadges || []).slice(0, 6);
        const pinnedBadges = pinnedIds
          .map((id) => OFFICIAL_ACHIEVEMENT_META.find((b) => b.id === id))
          .filter((b): b is (typeof OFFICIAL_ACHIEVEMENT_META)[number] => Boolean(b));
        if (pinnedBadges.length === 0) return null;

        return (
          <section
            aria-label="Pinned Achievements"
            className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="shrink-0 pr-1">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Pinned Achievements
                </p>
                <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                  {pinnedBadges.length}/6 · {theme.name}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pinnedBadges.map((badge) => (
                  <div
                    key={badge.id}
                    className="group relative inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border-strong)',
                    }}
                  >
                    <ThemeBadgeImage
                      universeId={theme.id}
                      slotIndex={badge.slotIndex}
                      alt={`${badge.title} — ${theme.name}`}
                      size={38}
                    />
                    <div className="min-w-0 pr-1">
                      <p className="text-xs font-bold leading-tight whitespace-nowrap">
                        {badge.title}
                      </p>
                      <p
                        className="text-[10px] era-mono font-semibold leading-tight"
                        style={{ color: 'var(--era-accent)' }}
                      >
                        +{badge.xpReward.toLocaleString()} XP
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        void togglePinnedBadge(badge.id, badge.title);
                      }}
                      title={`Unpin ${badge.title}`}
                      aria-label={`Unpin ${badge.title} from MY HOME`}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                      }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                onNavigate('rewards');
              }}
              className="text-xs font-semibold hover:underline whitespace-nowrap self-start sm:self-center shrink-0"
              style={{ color: 'var(--era-accent)' }}
            >
              Manage Badges
            </button>
          </section>
        );
      })()}

      {/* Equipped Theme Collectibles Shelf (renders when pinned) */}
      {(() => {
        const currentLevel = computeLevelFromXp(profile?.lifeXp ?? 0).level;
        const equippedIds = new Set(profile?.gamification?.equippedDecorations || []);
        const pinned = THEME_COLLECTIBLES.filter(
          (c) => c.universeId === theme.id && c.requiredLevel <= currentLevel && equippedIds.has(c.id)
        );
        if (pinned.length === 0) return null;
        return (
          <div
            className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                {theme.name} Showcase
              </span>
              {pinned.map((item) => (
                <div key={item.id} className="inline-flex items-center gap-2">
                  <CollectibleSymbol
                    symbolKey={item.symbolKey}
                    color={item.accentColor}
                    size={18}
                  />
                  <span className="text-xs font-semibold">{item.name}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                onNavigate('rewards');
              }}
              className="text-xs font-semibold hover:underline whitespace-nowrap"
              style={{ color: 'var(--era-accent)' }}
            >
              Manage Collectibles
            </button>
          </div>
        );
      })()}

      {/* Side-by-Side 2x3 Bento Grid (stacks cleanly to 1 column on mobile) */}
      {visibleWidgets.length === 0 ? (
        <div
          className={`p-8 text-center space-y-3 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <Sparkles className="w-6 h-6 mx-auto" style={{ color: 'var(--era-accent)' }} />
          <p className="text-sm font-bold">All home widgets are currently hidden</p>
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className={`px-4 py-2 text-xs font-semibold ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            Restore Widgets
          </button>
        </div>
      ) : (
        <section
          aria-label="MY HOME Bento Grid"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch"
        >
          {visibleWidgets.map((id) => renderWidget(id))}
        </section>
      )}

      {/* Customize Bento Widgets Modal */}
      <AnimatePresence>
        {customizeOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Customize Home Bento Widgets"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCustomizeOpen(false)}
              className="absolute inset-0 bg-black/60"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`relative w-full max-w-md p-6 space-y-4 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold era-display">Customize Bento Grid</h2>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Reorder or hide cards on MY HOME. Synced to your account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(false)}
                  aria-label="Close widget customizer"
                  className="p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {draftLayout.map((id, index) => {
                  const isHidden = draftHidden.includes(id);
                  return (
                    <div
                      key={id}
                      className="px-3 py-2.5 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        opacity: isHidden ? 0.55 : 1,
                      }}
                    >
                      <span className="text-xs font-semibold">
                        {index + 1}. {WIDGET_META[id].title}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveDraftWidget(index, -1)}
                          aria-label={`Move ${WIDGET_META[id].title} up`}
                          className="p-1.5 rounded disabled:opacity-35"
                          style={{ backgroundColor: 'var(--era-surface)' }}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === draftLayout.length - 1}
                          onClick={() => moveDraftWidget(index, 1)}
                          aria-label={`Move ${WIDGET_META[id].title} down`}
                          className="p-1.5 rounded disabled:opacity-35"
                          style={{ backgroundColor: 'var(--era-surface)' }}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleDraftHidden(id)}
                          aria-label={
                            isHidden
                              ? `Show ${WIDGET_META[id].title}`
                              : `Hide ${WIDGET_META[id].title}`
                          }
                          className="p-1.5 rounded"
                          style={{
                            backgroundColor: isHidden
                              ? 'var(--era-surface)'
                              : 'var(--era-accent-soft)',
                            color: isHidden ? 'var(--era-text-muted)' : 'var(--era-accent)',
                          }}
                        >
                          {isHidden ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftLayout([...DEFAULT_BENTO_LAYOUT]);
                    setDraftHidden([]);
                  }}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  Reset Default 2×3
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(false)}
                    className="px-3.5 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingLayout}
                    onClick={() => void handleSaveLayout()}
                    className={`px-4 py-2 text-xs font-semibold disabled:opacity-50 ${buttonClass}`}
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {savingLayout ? 'Saving...' : 'Save Layout'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
