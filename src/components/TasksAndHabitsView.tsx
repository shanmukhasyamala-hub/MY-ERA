import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Edit3, Flame, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import {
  computeHabitStreak,
  DAY_NAMES_SHORT,
  getPastDateKeys,
  isHabitScheduledForDay,
} from '../utils/lifeMath';
import type { UserHabit, UserTask } from '../types';

interface ViewStyleProps {
  cardClass: string;
  buttonClass: string;
}

const LIFE_AREAS = [
  'Academics & Learning',
  'Career & Projects',
  'Health & Fitness',
  'Finances & Budget',
  'Daily Habits',
  'Personal',
];

// ================= TASKS FULL VIEW =================

export const TasksView: React.FC<ViewStyleProps> = ({ cardClass, buttonClass }) => {
  const { theme, playThemeTapSound } = useTheme();
  const {
    todayKey,
    tasks,
    events,
    addTask,
    editTask,
    toggleTaskComplete,
    removeTask,
    addEvent,
    removeEvent,
  } = useDailyData();

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [dueDate, setDueDate] = useState(todayKey);
  const [lifeArea, setLifeArea] = useState('Personal');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [busy, setBusy] = useState(false);

  // Scheduled events & study blocks quick-create state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(todayKey);
  const [eventStart, setEventStart] = useState('16:00');
  const [eventEnd, setEventEnd] = useState('17:00');
  const [eventArea, setEventArea] = useState('Academics & Learning');
  const [eventBusy, setEventBusy] = useState(false);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || eventBusy) return;
    playThemeTapSound();
    setEventBusy(true);
    try {
      await addEvent({
        title: eventTitle.trim(),
        dateKey: eventDate || todayKey,
        startTime: eventStart || '16:00',
        endTime: eventEnd || '17:00',
        lifeArea: eventArea,
      });
      setEventTitle('');
    } finally {
      setEventBusy(false);
    }
  };

  const startEdit = (task: UserTask) => {
    playThemeTapSound();
    setEditingId(task.id);
    setTitle(task.title);
    setPriority(task.priority);
    setDueDate(task.dueDate || todayKey);
    setLifeArea(task.lifeArea || 'Personal');
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setPriority('high');
    setDueDate(todayKey);
    setLifeArea('Personal');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    playThemeTapSound();
    setBusy(true);
    try {
      if (editingId) {
        await editTask(editingId, {
          title: title.trim(),
          priority,
          dueDate,
          lifeArea,
        });
      } else {
        await addTask({
          title: title.trim(),
          priority,
          dueDate,
          lifeArea,
        });
      }
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  const filteredTasks = useMemo(() => {
    const weight = { high: 0, medium: 1, low: 2 };
    return tasks
      .filter((t) => {
        if (filter === 'active' && t.completed) return false;
        if (filter === 'completed' && !t.completed) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return weight[a.priority] - weight[b.priority];
      });
  }, [tasks, filter, priorityFilter]);

  const doneCount = tasks.filter((t) => t.completed).length;
  const pct = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            {theme.vocabulary.tasks}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Create, prioritize, edit, and complete daily tasks to earn Life XP.
          </p>
        </div>
        <div
          className="px-4 py-2 text-xs font-bold era-mono tabular-nums whitespace-nowrap"
          style={{
            backgroundColor: 'var(--era-accent-soft)',
            color: 'var(--era-accent)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          {doneCount}/{tasks.length} completed ({pct}%)
        </div>
      </div>

      {/* Create / Edit Task Form */}
      <form
        onSubmit={handleSubmit}
        className={`p-5 space-y-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold era-display">
            {editingId ? 'Edit Task' : 'New Task'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--era-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to get done?"
            className="sm:col-span-5 px-3.5 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'high' | 'medium' | 'low')}
            className="sm:col-span-2 px-3 py-2.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <option value="high">High (+40 XP)</option>
            <option value="medium">Medium (+25 XP)</option>
            <option value="low">Low (+15 XP)</option>
          </select>
          <select
            value={lifeArea}
            onChange={(e) => setLifeArea(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            {LIFE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="sm:col-span-2 px-2.5 py-2.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className={`sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Save' : 'Add'}
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['all', 'active', 'completed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 text-xs font-semibold capitalize"
              style={{
                backgroundColor: filter === f ? 'var(--era-accent)' : 'var(--era-surface)',
                color: filter === f ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                borderRadius: 'var(--era-radius-button)',
                border: '1px solid var(--era-border)',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          {(['all', 'high', 'medium', 'low'] as const).map((pf) => (
            <button
              key={pf}
              type="button"
              onClick={() => setPriorityFilter(pf)}
              className="px-2.5 py-1.5 text-xs font-semibold capitalize"
              style={{
                backgroundColor:
                  priorityFilter === pf ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                color: priorityFilter === pf ? 'var(--era-accent)' : 'var(--era-text-muted)',
                borderRadius: 'var(--era-radius-button)',
                border: '1px solid var(--era-border)',
              }}
            >
              {pf === 'all' ? 'All Priorities' : pf}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div
          className={`p-8 text-center ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <p className="text-sm font-bold">No matching tasks</p>
          <p className="text-xs mt-1" style={{ color: 'var(--era-text-muted)' }}>
            Add a new task above or adjust your filters.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const pColor =
              task.priority === 'high'
                ? 'var(--era-danger)'
                : task.priority === 'medium'
                  ? 'var(--era-warning)'
                  : 'var(--era-text-muted)';
            return (
              <div
                key={task.id}
                className={`p-4 flex items-center justify-between gap-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    void toggleTaskComplete(task);
                  }}
                  className="flex items-center gap-3 text-left flex-1 min-w-0"
                >
                  <span
                    className="w-5 h-5 rounded flex items-center justify-center shrink-0 border-2"
                    style={{
                      backgroundColor: task.completed ? 'var(--era-accent)' : 'transparent',
                      borderColor: task.completed
                        ? 'var(--era-accent)'
                        : 'var(--era-border-strong)',
                      color: 'var(--era-accent-text)',
                    }}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        task.completed ? 'line-through opacity-65' : ''
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      <span className="font-semibold capitalize" style={{ color: pColor }}>
                        {task.priority}
                      </span>{' '}
                      · {task.lifeArea}
                      {task.dueDate ? ` · Due ${task.dueDate}` : ''} · +{task.xpReward} XP
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(task)}
                    aria-label="Edit task"
                    className="p-2"
                    style={{ color: 'var(--era-text-secondary)' }}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeTask(task)}
                    aria-label="Delete task"
                    className="p-2"
                    style={{ color: 'var(--era-danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Scheduled Events & Study Blocks (confirmed from AI Companion or added manually) */}
      <section className="pt-4 space-y-4 border-t" style={{ borderColor: 'var(--era-border)' }}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold era-display flex items-center gap-2">
              <Calendar className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Scheduled Events &amp; Study Blocks
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
              Time-blocked sessions scheduled manually or confirmed from your AI Companion.
            </p>
          </div>
          <span
            className="text-xs font-bold era-mono px-3 py-1 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-secondary)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            {events.length} scheduled
          </span>
        </div>

        <form
          onSubmit={handleAddEvent}
          className={`p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <input
            type="text"
            required
            maxLength={140}
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="Deep work block, exam revision, meeting..."
            className="sm:col-span-4 px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="sm:col-span-2 px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <input
            type="time"
            value={eventStart}
            onChange={(e) => setEventStart(e.target.value)}
            aria-label="Event start time"
            className="sm:col-span-2 px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <input
            type="time"
            value={eventEnd}
            onChange={(e) => setEventEnd(e.target.value)}
            aria-label="Event end time"
            className="sm:col-span-2 px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <select
            value={eventArea}
            onChange={(e) => setEventArea(e.target.value)}
            className="sm:col-span-1 px-2 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            {LIFE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={eventBusy || !eventTitle.trim()}
            className={`sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>

        {events.length === 0 ? (
          <div
            className={`p-6 text-center ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <p className="text-xs font-semibold">No scheduled events yet</p>
            <p className="text-xs mt-1" style={{ color: 'var(--era-text-muted)' }}>
              Add a block above or ask your AI Companion in Planner or Study mode to build a
              schedule for you.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`p-4 flex items-start justify-between gap-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold truncate">{ev.title}</p>
                  <p
                    className="text-xs flex items-center flex-wrap gap-2 era-mono"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {ev.dateKey}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {ev.startTime}–{ev.endTime}
                    </span>
                  </p>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    {ev.lifeArea}
                    {ev.notes ? ` · ${ev.notes}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeEvent(ev.id)}
                  aria-label={`Delete ${ev.title}`}
                  className="p-2 shrink-0"
                  style={{ color: 'var(--era-danger)' }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

// ================= HABITS FULL VIEW (DAILY / WEEKLY / CUSTOM + 14-DAY CALENDAR + ANALYTICS) =================

export const HabitsView: React.FC<ViewStyleProps> = ({ cardClass, buttonClass }) => {
  const { profile, habits, removeHabit } = useAuth();
  const { theme, playThemeTapSound } = useTheme();
  const { todayKey, habitLogs, addCustomHabit, editHabit, toggleHabitForDate } = useDailyData();

  const tz = profile?.timezone || 'UTC';
  const past14Keys = useMemo(() => getPastDateKeys(tz, 14), [tz]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [cadence, setCadence] = useState<UserHabit['cadence']>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCadence('daily');
    setCustomDays([1, 3, 5]);
  };

  const startEdit = (h: UserHabit) => {
    playThemeTapSound();
    setEditingId(h.id);
    setTitle(h.title);
    setCadence(h.cadence);
    setCustomDays(h.customDays && h.customDays.length > 0 ? h.customDays : [1, 3, 5]);
  };

  const toggleCustomDay = (dayIdx: number) => {
    setCustomDays((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    playThemeTapSound();
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        cadence,
        customDays: cadence === 'custom' ? customDays : [],
      };
      if (editingId) {
        await editHabit(editingId, payload);
      } else {
        await addCustomHabit(payload);
      }
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  // Analytics across all habits for past 14 days
  const analytics = useMemo(() => {
    let totalCheckIns = 0;
    let totalScheduled = 0;
    let bestStreak = 0;

    const perHabit = habits.map((h) => {
      const completedSet = new Set(
        habitLogs.filter((l) => l.habitId === h.id && l.completed).map((l) => l.dateKey)
      );
      if (h.completedToday && h.lastCompletedDate === todayKey) {
        completedSet.add(todayKey);
      }
      const streak = computeHabitStreak(h, habitLogs, tz);
      bestStreak = Math.max(bestStreak, streak);

      let scheduled14 = 0;
      let done14 = 0;
      for (const dk of past14Keys) {
        const dow = new Date(`${dk}T12:00:00Z`).getUTCDay();
        if (isHabitScheduledForDay(h, dow)) {
          scheduled14 += 1;
          if (completedSet.has(dk)) done14 += 1;
        } else if (completedSet.has(dk)) {
          done14 += 1;
        }
      }
      totalCheckIns += done14;
      totalScheduled += Math.max(1, scheduled14);
      const ratePct = Math.min(100, Math.round((done14 / Math.max(1, scheduled14)) * 100));
      return {
        habit: h,
        completedSet,
        streak,
        doneToday: completedSet.has(todayKey),
        ratePct,
      };
    });

    const overallRate =
      habits.length === 0
        ? 0
        : Math.min(100, Math.round((totalCheckIns / Math.max(1, totalScheduled)) * 100));

    return { perHabit, totalCheckIns, bestStreak, overallRate };
  }, [habits, habitLogs, todayKey, tz, past14Keys]);

  return (
    <div className="space-y-6">
      {/* Header + Analytics */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            {theme.vocabulary.habits} &amp; Streaks
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Timezone-accurate streaks ({tz}), custom frequencies, and interactive 14-day habit
            calendar.
          </p>
        </div>
      </div>

      {/* Analytics KPI Row */}
      <div className="grid grid-cols-3 gap-3.5">
        {[
          { label: '14-Day Consistency', value: `${analytics.overallRate}%` },
          { label: '14-Day Check-Ins', value: String(analytics.totalCheckIns) },
          { label: `Top ${theme.vocabulary.streakUnit}`, value: `${analytics.bestStreak}d` },
        ].map((k) => (
          <div
            key={k.label}
            className={`p-4 space-y-1 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              {k.label}
            </p>
            <p className="text-2xl font-extrabold era-mono tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Add / Edit Habit Form */}
      <form
        onSubmit={handleSubmit}
        className={`p-5 space-y-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold era-display">
            {editingId ? 'Edit Habit' : `New ${theme.vocabulary.habitSingular}`}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--era-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Morning run, read 20 pages, meditate..."
            className="sm:col-span-7 px-3.5 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <select
            value={cadence}
            onChange={(e) => setCadence(e.target.value as UserHabit['cadence'])}
            className="sm:col-span-3 px-3 py-2.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <option value="daily">Daily</option>
            <option value="weekdays">Weekdays (Mon–Fri)</option>
            <option value="weekly">Weekly</option>
            <option value="custom">Custom Days</option>
          </select>
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className={`sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Save' : 'Add'}
          </button>
        </div>

        {cadence === 'custom' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs mr-1" style={{ color: 'var(--era-text-muted)' }}>
              Active days:
            </span>
            {DAY_NAMES_SHORT.map((label, idx) => {
              const active = customDays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleCustomDay(idx)}
                  className="px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                    color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    borderRadius: '6px',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </form>

      {/* Habits List with Interactive 14-Day Calendar */}
      {analytics.perHabit.length === 0 ? (
        <div
          className={`p-10 text-center space-y-2 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <p className="text-base font-bold">{theme.vocabulary.emptyHabitsTitle}</p>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--era-text-secondary)' }}>
            {theme.vocabulary.emptyHabitsBody}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {analytics.perHabit.map(({ habit, completedSet, streak, doneToday, ratePct }) => (
            <div
              key={habit.id}
              className={`p-5 space-y-3.5 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      void toggleHabitForDate(habit, todayKey);
                    }}
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 border-2"
                    style={{
                      backgroundColor: doneToday ? 'var(--era-accent)' : 'transparent',
                      borderColor: doneToday ? 'var(--era-accent)' : 'var(--era-border-strong)',
                      color: 'var(--era-accent-text)',
                    }}
                    aria-label={`Check off ${habit.title} for today`}
                  >
                    {doneToday && <Check className="w-4 h-4" />}
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold truncate">{habit.title}</h3>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {habit.cadence === 'custom' && habit.customDays?.length
                        ? `Custom (${habit.customDays.map((d) => DAY_NAMES_SHORT[d]).join(', ')})`
                        : habit.cadence}{' '}
                      · 14d rate: <span className="era-mono font-semibold">{ratePct}%</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold era-mono"
                    style={{
                      backgroundColor: 'var(--era-accent-soft)',
                      color: 'var(--era-accent)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    {streak}d
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(habit)}
                    aria-label={`Edit ${habit.title}`}
                    className="p-2"
                    style={{ color: 'var(--era-text-secondary)' }}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeHabit(habit.id)}
                    aria-label={`Delete ${habit.title}`}
                    className="p-2"
                    style={{ color: 'var(--era-danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Interactive 14-day habit heatmap/calendar */}
              <div className="space-y-1">
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  Last 14 days (click any date to toggle)
                </p>
                <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                  {past14Keys.map((dk) => {
                    const checked = completedSet.has(dk);
                    const isToday = dk === todayKey;
                    return (
                      <button
                        key={dk}
                        type="button"
                        onClick={() => {
                          playThemeTapSound();
                          void toggleHabitForDate(habit, dk);
                        }}
                        title={`${dk}${checked ? ' — Completed' : ' — Not logged'}`}
                        className="py-1.5 text-[10px] font-bold era-mono transition-colors"
                        style={{
                          backgroundColor: checked
                            ? 'var(--era-accent)'
                            : 'var(--era-surface-alt)',
                          color: checked ? 'var(--era-accent-text)' : 'var(--era-text-muted)',
                          borderRadius: '6px',
                          border: isToday
                            ? '1.5px solid var(--era-text-primary)'
                            : '1px solid var(--era-border)',
                        }}
                      >
                        {dk.slice(8, 10)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
