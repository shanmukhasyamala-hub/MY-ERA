import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Droplets,
  Feather,
  Flame,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { DAY_NAMES_FULL, isHabitScheduledForDay } from '../utils/lifeMath';
import type { CheckItem, DailyLog, UserTask } from '../types';

interface MyDayViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate?: (view: 'journey' | 'tasks' | 'wellness') => void;
}

const MOOD_LABELS = ['', 'Drained', 'Low', 'Steady', 'Good', 'Radiant'];
const ENERGY_LABELS = ['', 'Depleted', 'Tired', 'Balanced', 'Charged', 'Peak'];
const FOCUS_LABELS = ['', 'Scattered', 'Foggy', 'Present', 'Sharp', 'Deep Flow'];
const STRESS_LABELS = ['', 'Calm', 'Light', 'Moderate', 'Elevated', 'Overloaded'];

function getDayOfWeekFromDateKey(dateKey: string): number {
  const dt = new Date(`${dateKey}T12:00:00Z`);
  return Number.isNaN(dt.getTime()) ? 0 : dt.getUTCDay();
}

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MyDayView: React.FC<MyDayViewProps> = ({ cardClass, buttonClass, onNavigate }) => {
  const { profile, habits } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    tasks,
    habitLogs,
    timetable,
    events,
    todayWellness,
    addTask,
    toggleTaskComplete,
    removeTask,
    toggleHabitForDate,
    updateTodayWellness,
  } = useDailyData();
  const { dailyLogs, todayDailyLog, saveDailyLog } = usePhase4Data();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const isToday = selectedDate === todayKey;
  const selectedDow = useMemo(() => getDayOfWeekFromDateKey(selectedDate), [selectedDate]);

  const activeLog = useMemo<DailyLog>(() => {
    const found = dailyLogs.find((d) => d.dateKey === selectedDate);
    if (found) return found;
    if (isToday) return todayDailyLog;
    return {
      id: selectedDate,
      uid: profile?.uid || '',
      dateKey: selectedDate,
      brainDump: '',
      personalNotes: '',
      mood: 3,
      energy: 3,
      focus: 3,
      stress: 2,
      waterGlasses: 0,
      workoutMinutes: 0,
      activitySummary: '',
      minimumMode: false,
      sideQuests: [],
      createdAt: null,
      updatedAt: null,
    };
  }, [dailyLogs, selectedDate, isToday, todayDailyLog, profile?.uid]);

  // Local draft fields to prevent excessive Firestore writes on keystrokes/slider drags
  const [brainDump, setBrainDump] = useState(activeLog.brainDump);
  const [personalNotes, setPersonalNotes] = useState(activeLog.personalNotes);
  const [mood, setMood] = useState(activeLog.mood);
  const [energy, setEnergy] = useState(activeLog.energy);
  const [focus, setFocus] = useState(activeLog.focus);
  const [stress, setStress] = useState(activeLog.stress);
  const [activitySummary, setActivitySummary] = useState(activeLog.activitySummary);
  const [savingDraft, setSavingDraft] = useState(false);

  // Sync draft when switching selectedDate or when Firestore data loads initially
  const loadedKeyRef = useRef<string>('');
  useEffect(() => {
    const sig = `${selectedDate}:${activeLog.updatedAt ? activeLog.updatedAt.seconds : 'init'}`;
    if (loadedKeyRef.current !== sig) {
      loadedKeyRef.current = sig;
      setBrainDump(activeLog.brainDump);
      setPersonalNotes(activeLog.personalNotes);
      setMood(activeLog.mood);
      setEnergy(activeLog.energy);
      setFocus(activeLog.focus);
      setStress(activeLog.stress);
      setActivitySummary(activeLog.activitySummary);
    }
  }, [selectedDate, activeLog]);

  // Voice-to-text state
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<unknown>(null);

  const toggleVoiceInput = () => {
    playThemeTapSound();
    if (listening) {
      const rec = recognitionRef.current as { stop?: () => void } | null;
      rec?.stop?.();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify(
        'Voice dictation unavailable',
        'Your browser does not support Web Speech Recognition. Type freely in the brain dump box.',
        'warning'
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = profile?.language === 'en' ? 'en-US' : profile?.language || 'en-US';
      rec.onresult = (event) => {
        let added = '';
        for (let i = 0; i < event.results.length; i++) {
          added += event.results[i][0]?.transcript || '';
        }
        if (added.trim()) {
          setBrainDump((prev) => (prev ? `${prev.trim()}\n${added.trim()}` : added.trim()));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current as { stop?: () => void } | null;
      rec?.stop?.();
    };
  }, []);

  // Quick Task add
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'high' | 'medium' | 'low'>('high');

  // Side Quest add
  const [newSideQuest, setNewSideQuest] = useState('');

  // Workout Timer state
  const [workoutSeconds, setWorkoutSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setWorkoutSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Day's Tasks (scheduled for selectedDate or incomplete overdue tasks if viewing today)
  const dayTasks = useMemo<UserTask[]>(() => {
    return tasks
      .filter((t) => {
        if (t.dueDate === selectedDate) return true;
        if (isToday && !t.completed && (!t.dueDate || t.dueDate < todayKey)) return true;
        return false;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pRank = { high: 0, medium: 1, low: 2 };
        return pRank[a.priority] - pRank[b.priority];
      });
  }, [tasks, selectedDate, isToday, todayKey]);

  const visibleTasks = activeLog.minimumMode ? dayTasks.slice(0, 3) : dayTasks;

  // Day's Habits
  const scheduledHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledForDay(h, selectedDow)),
    [habits, selectedDow]
  );

  const isHabitDoneOnDate = (habitId: string, fallbackToday: boolean) => {
    const log = habitLogs.find((l) => l.habitId === habitId && l.dateKey === selectedDate);
    if (log) return log.completed;
    return isToday ? fallbackToday : false;
  };

  // Daily Progress Ring computation
  const progressStats = useMemo(() => {
    const taskTotal = visibleTasks.length;
    const taskDone = visibleTasks.filter((t) => t.completed).length;

    const habitTotal = activeLog.minimumMode ? 0 : scheduledHabits.length;
    const habitDone = activeLog.minimumMode
      ? 0
      : scheduledHabits.filter((h) => isHabitDoneOnDate(h.id, h.completedToday)).length;

    const questTotal = activeLog.minimumMode ? 0 : activeLog.sideQuests.length;
    const questDone = activeLog.minimumMode
      ? 0
      : activeLog.sideQuests.filter((q) => q.done).length;

    const total = taskTotal + habitTotal + questTotal;
    const done = taskDone + habitDone + questDone;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct, taskDone, taskTotal };
  }, [visibleTasks, scheduledHabits, habitLogs, selectedDate, isToday, activeLog]);

  // Daily Timeline: chronological merge of classes + events
  const timelineItems = useMemo(() => {
    const items: Array<{
      id: string;
      time: string;
      endTime?: string;
      title: string;
      subtitle: string;
      kind: 'class' | 'event';
    }> = [];

    for (const slot of timetable) {
      if (slot.dayOfWeek === selectedDow) {
        items.push({
          id: `cls-${slot.id}`,
          time: slot.startTime,
          endTime: slot.endTime,
          title: slot.subjectName,
          subtitle: [slot.room, slot.faculty].filter(Boolean).join(' · ') || 'Class',
          kind: 'class',
        });
      }
    }

    for (const ev of events) {
      if (ev.dateKey === selectedDate) {
        items.push({
          id: `ev-${ev.id}`,
          time: ev.startTime || '09:00',
          endTime: ev.endTime,
          title: ev.title,
          subtitle: ev.lifeArea || ev.eventType || 'Scheduled',
          kind: 'event',
        });
      }
    }

    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [timetable, events, selectedDow, selectedDate]);

  // Handlers
  const handleSaveLog = async (silent = false) => {
    setSavingDraft(true);
    try {
      await saveDailyLog(selectedDate, {
        brainDump,
        personalNotes,
        mood,
        energy,
        focus,
        stress,
        activitySummary,
      });
      if (isToday && mood !== todayWellness.mood) {
        await updateTodayWellness({ mood });
      }
      if (!silent) {
        notify('Daily log saved', selectedDate, 'success');
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleToggleMinimumMode = async () => {
    playThemeTapSound();
    const next = !activeLog.minimumMode;
    await saveDailyLog(selectedDate, { minimumMode: next });
    notify(
      next ? 'Minimum Mode enabled' : 'Standard Day Mode restored',
      next ? 'Focused strictly on your top 3 essentials and gentle recovery.' : undefined,
      'info'
    );
  };

  const handleAdjustWater = async (delta: number) => {
    playThemeTapSound();
    const next = Math.max(0, Math.min(20, activeLog.waterGlasses + delta));
    await saveDailyLog(selectedDate, { waterGlasses: next });
    if (isToday) {
      await updateTodayWellness({ waterGlasses: next });
    }
  };

  const handleLogWorkoutTimer = async () => {
    const mins = Math.max(1, Math.round(workoutSeconds / 60));
    playThemeTapSound();
    setTimerRunning(false);
    const nextMins = activeLog.workoutMinutes + mins;
    await saveDailyLog(selectedDate, {
      workoutMinutes: nextMins,
      activitySummary: activitySummary.trim() || `Logged ${mins}m workout`,
    });
    setWorkoutSeconds(0);
    notify('Workout logged', `+${mins} min (Total: ${nextMins}m)`, 'success');
  };

  const handleAddQuickTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    playThemeTapSound();
    await addTask({
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      dueDate: selectedDate,
    });
    setNewTaskTitle('');
  };

  const handleBrainDumpToTask = async () => {
    const firstLine = brainDump
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean);
    if (!firstLine) return;
    playThemeTapSound();
    await addTask({
      title: firstLine.slice(0, 140),
      priority: 'medium',
      dueDate: selectedDate,
    });
  };

  const handleAddSideQuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSideQuest.trim()) return;
    playThemeTapSound();
    const item: CheckItem = {
      id: `sq-${Date.now()}`,
      title: newSideQuest.trim().slice(0, 120),
      done: false,
    };
    const nextQuests = [...activeLog.sideQuests, item].slice(0, 20);
    setNewSideQuest('');
    await saveDailyLog(selectedDate, { sideQuests: nextQuests });
  };

  const handleToggleSideQuest = async (id: string) => {
    playThemeTapSound();
    const nextQuests = activeLog.sideQuests.map((q) =>
      q.id === id ? { ...q, done: !q.done } : q
    );
    await saveDailyLog(selectedDate, { sideQuests: nextQuests });
  };

  const handleRemoveSideQuest = async (id: string) => {
    const nextQuests = activeLog.sideQuests.filter((q) => q.id !== id);
    await saveDailyLog(selectedDate, { sideQuests: nextQuests });
  };

  // Ring geometry
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (progressStats.pct / 100) * ringCirc;

  return (
    <div className="space-y-6">
      {/* Header + Date Switcher + Minimum Mode Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">MY DAY</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            {DAY_NAMES_FULL[selectedDow]} · {selectedDate}
            {isToday ? ' · Today' : ''} · {theme.vocabulary.mechanicTitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Select date for MY DAY"
            className="px-3 py-2 text-xs era-mono outline-none"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          />

          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="px-3 py-2 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Jump to Today
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleToggleMinimumMode()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: activeLog.minimumMode
                ? 'var(--era-accent)'
                : 'var(--era-surface)',
              color: activeLog.minimumMode
                ? 'var(--era-accent-text)'
                : 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Feather className="w-3.5 h-3.5" />
            {activeLog.minimumMode ? 'Minimum Mode: ON' : 'Minimum Mode'}
          </button>

          <button
            type="button"
            disabled={savingDraft}
            onClick={() => void handleSaveLog(false)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Save className="w-3.5 h-3.5" />
            {savingDraft ? 'Saving...' : 'Save Day'}
          </button>
        </div>
      </div>

      {/* Minimum Mode Banner */}
      {activeLog.minimumMode && (
        <div
          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: 'var(--era-accent-soft)',
            border: '1px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="space-y-0.5">
            <p className="font-bold" style={{ color: 'var(--era-accent)' }}>
              Minimum Mode Active — Low-Energy Protection
            </p>
            <p style={{ color: 'var(--era-text-secondary)' }}>
              Showing only your top 3 priorities, gentle hydration, check-in sliders, and brain dump.
              Small steps count on tough days.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleMinimumMode()}
            className="px-3 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            Show Full Day
          </button>
        </div>
      )}

      {/* Top Row: Progress Ring + Check-In Sliders + Hydration/Workout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Progress Ring Card */}
        <section
          className={`lg:col-span-4 p-5 flex items-center gap-5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="var(--era-surface-alt)"
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="var(--era-accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-extrabold era-mono tabular-nums">
                {progressStats.pct}%
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-1.5">
            <h2 className="text-base font-bold era-display">Daily Completion</h2>
            <p className="text-xs era-mono tabular-nums" style={{ color: 'var(--era-text-secondary)' }}>
              {progressStats.done} / {progressStats.total} items completed
            </p>
            <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
              {activeLog.minimumMode
                ? 'Top 3 essentials only'
                : `${progressStats.taskDone}/${progressStats.taskTotal} quests · ${scheduledHabits.length} habits · ${activeLog.sideQuests.length} side quests`}
            </p>
          </div>
        </section>

        {/* Mood / Energy / Focus / Stress Sliders */}
        <section
          className={`lg:col-span-5 p-5 space-y-3 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Mind &amp; Energy Check-In</h2>
            <button
              type="button"
              onClick={() => void handleSaveLog(false)}
              className="text-xs font-semibold"
              style={{ color: 'var(--era-accent)' }}
            >
              Sync Check-In
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
            {(
              [
                { label: 'Mood', val: mood, set: setMood, words: MOOD_LABELS },
                { label: 'Energy', val: energy, set: setEnergy, words: ENERGY_LABELS },
                { label: 'Focus', val: focus, set: setFocus, words: FOCUS_LABELS },
                { label: 'Stress', val: stress, set: setStress, words: STRESS_LABELS },
              ] as const
            ).map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--era-text-muted)' }}>{s.label}</span>
                  <span className="font-semibold era-mono tabular-nums">
                    {s.val}/5 · {s.words[s.val]}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full"
                  style={{ accentColor: 'var(--era-accent)' }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Hydration & Workout Timer */}
        <section
          className={`lg:col-span-3 p-5 space-y-3.5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          {/* Water */}
          {(() => {
            const safeTarget = Math.max(1, Math.min(24, todayWellness.waterTarget || 8));
            const glasses = activeLog.waterGlasses;
            const capped = Math.min(glasses, safeTarget);
            const bonus = Math.max(0, glasses - safeTarget);
            const goalComplete = glasses >= safeTarget;
            const pct = Math.min(100, Math.round((glasses / safeTarget) * 100));
            return (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                    <Droplets
                      className="w-4 h-4"
                      style={{ color: goalComplete ? 'var(--era-success)' : 'var(--era-accent)' }}
                    />
                    <span className="era-mono tabular-nums">
                      Water ({capped}/{safeTarget})
                    </span>
                    {goalComplete && (
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-bold era-mono"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--era-success) 18%, var(--era-surface))',
                          color: 'var(--era-success)',
                          border: '1px solid color-mix(in srgb, var(--era-success) 45%, transparent)',
                          borderRadius: '4px',
                        }}
                      >
                        {bonus > 0 ? `+${bonus} bonus` : 'Goal!'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleAdjustWater(-1)}
                      aria-label="Decrease water glasses"
                      className="w-7 h-7 text-xs font-bold rounded"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdjustWater(1)}
                      aria-label="Increase water glasses"
                      className="w-7 h-7 text-xs font-bold rounded"
                      style={{
                        backgroundColor: goalComplete ? 'var(--era-success)' : 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--era-surface-alt)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: goalComplete ? 'var(--era-success)' : 'var(--era-accent)',
                      boxShadow: goalComplete
                        ? '0 0 8px color-mix(in srgb, var(--era-success) 55%, transparent)'
                        : 'none',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                  <span>Daily goal</span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void updateTodayWellness({ waterTarget: Math.max(1, safeTarget - 1) })
                      }
                      aria-label="Decrease water goal"
                      className="px-1.5 py-0.5 font-bold era-mono"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        border: '1px solid var(--era-border)',
                        borderRadius: '4px',
                      }}
                    >
                      −
                    </button>
                    <span className="era-mono font-semibold px-1" style={{ color: 'var(--era-text-primary)' }}>
                      {safeTarget}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateTodayWellness({ waterTarget: Math.min(24, safeTarget + 1) })
                      }
                      aria-label="Increase water goal"
                      className="px-1.5 py-0.5 font-bold era-mono"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        border: '1px solid var(--era-border)',
                        borderRadius: '4px',
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Workout Timer */}
          {!activeLog.minimumMode && (
            <div
              className="p-3 space-y-2"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Activity className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                  Workout Timer
                </span>
                <span className="era-mono tabular-nums" style={{ color: 'var(--era-text-muted)' }}>
                  {activeLog.workoutMinutes}m logged
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-extrabold era-mono tabular-nums">
                  {formatTimer(workoutSeconds)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      setTimerRunning((r) => !r);
                    }}
                    aria-label={timerRunning ? 'Pause workout timer' : 'Start workout timer'}
                    className="p-1.5 rounded"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                    }}
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setWorkoutSeconds(0);
                    }}
                    aria-label="Reset workout timer"
                    className="p-1.5 rounded"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  {workoutSeconds >= 10 && (
                    <button
                      type="button"
                      onClick={() => void handleLogWorkoutTimer()}
                      className="px-2 py-1 text-[11px] font-semibold rounded"
                      style={{
                        backgroundColor: 'var(--era-success)',
                        color: '#FFFFFF',
                      }}
                    >
                      Log
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Main Split: Left (Brain Dump + Tasks + Side Quests) / Right (Timeline + Habits + Activity & Personal Notes) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Brain Dump & Voice-to-Text */}
          <section
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold era-display">Brain Dump &amp; Voice Capture</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: listening ? 'var(--era-danger)' : 'var(--era-surface-alt)',
                    color: listening ? '#FFFFFF' : 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {listening ? 'Stop Dictation' : 'Voice Input'}
                </button>
                <button
                  type="button"
                  disabled={!brainDump.trim()}
                  onClick={() => void handleBrainDumpToTask()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  1st Line → Task
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              maxLength={4000}
              value={brainDump}
              onChange={(e) => setBrainDump(e.target.value)}
              placeholder="Pour out every floating thought, half-baked idea, or to-do..."
              className="w-full p-3 text-sm outline-none resize-y"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />

            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--era-text-muted)' }}>
                {listening ? 'Listening via microphone...' : `${brainDump.length} / 4000 chars`}
              </span>
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveLog(false)}
                className="px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Save Brain Dump
              </button>
            </div>
          </section>

          {/* Tasks & Priorities */}
          <section
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold era-display">
                {activeLog.minimumMode ? 'Top 3 Essential Tasks' : 'Tasks & Priorities'}
              </h2>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="text-xs font-semibold"
                  style={{ color: 'var(--era-accent)' }}
                >
                  All Tasks
                </button>
              )}
            </div>

            <form onSubmit={handleAddQuickTask} className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                maxLength={140}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={`Add a task for ${selectedDate}...`}
                className="flex-1 min-w-[180px] px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <select
                value={newTaskPriority}
                onChange={(e) =>
                  setNewTaskPriority(e.target.value as 'high' | 'medium' | 'low')
                }
                aria-label="Task priority"
                className="px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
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

            {visibleTasks.length === 0 ? (
              <p className="text-xs py-3 text-center" style={{ color: 'var(--era-text-muted)' }}>
                No tasks scheduled for {selectedDate} yet. Add one above!
              </p>
            ) : (
              <div className="space-y-2">
                {visibleTasks.map((task) => {
                  const pColor =
                    task.priority === 'high'
                      ? 'var(--era-danger)'
                      : task.priority === 'medium'
                        ? 'var(--era-warning)'
                        : 'var(--era-text-muted)';
                  return (
                    <div
                      key={task.id}
                      className="p-3 flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTaskComplete(task)}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                      >
                        {task.completed ? (
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--era-success)' }}
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--era-text-muted)' }}
                          />
                        )}
                        <span
                          className={`text-sm truncate ${task.completed ? 'line-through opacity-60' : 'font-medium'}`}
                        >
                          {task.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] era-mono">
                        <span style={{ color: pColor }}>{task.priority}</span>
                        <span style={{ color: 'var(--era-text-muted)' }}>+{task.xpReward} XP</span>
                        <button
                          type="button"
                          onClick={() => void removeTask(task)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1 opacity-70 hover:opacity-100"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Daily Side Quests (hidden in Minimum Mode) */}
          {!activeLog.minimumMode && (
            <section
              className={`p-5 space-y-3.5 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                  Daily Side Quests
                </h2>
                <span className="text-xs era-mono" style={{ color: 'var(--era-text-muted)' }}>
                  {activeLog.sideQuests.filter((q) => q.done).length}/{activeLog.sideQuests.length}
                </span>
              </div>

              <form onSubmit={handleAddSideQuest} className="flex gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={newSideQuest}
                  onChange={(e) => setNewSideQuest(e.target.value)}
                  placeholder="Optional bonus win (e.g. Call mom, 10m stretch, read 15 pages)..."
                  className="flex-1 px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!newSideQuest.trim()}
                  className="px-3.5 py-2 text-xs font-semibold disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Add
                </button>
              </form>

              {activeLog.sideQuests.length > 0 && (
                <div className="space-y-1.5">
                  {activeLog.sideQuests.map((q) => (
                    <div
                      key={q.id}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleSideQuest(q.id)}
                        className="flex items-center gap-2 text-xs text-left flex-1 min-w-0"
                      >
                        <span
                          className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: q.done ? 'var(--era-success)' : 'var(--era-surface)',
                            color: '#FFFFFF',
                            border: '1px solid var(--era-border-strong)',
                          }}
                        >
                          {q.done && <Check className="w-3 h-3" />}
                        </span>
                        <span className={q.done ? 'line-through opacity-60 truncate' : 'truncate'}>
                          {q.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSideQuest(q.id)}
                        aria-label="Remove side quest"
                        className="p-1"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Daily Timeline + Habits + Activity & Personal Notes */}
        <div className="lg:col-span-5 space-y-5">
          {/* Daily Timeline */}
          {!activeLog.minimumMode && (
            <section
              className={`p-5 space-y-3.5 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
                  <Clock className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                  Daily Timeline
                </h2>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('journey')}
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    MY JOURNEY
                  </button>
                )}
              </div>

              {timelineItems.length === 0 ? (
                <p className="text-xs py-3 text-center" style={{ color: 'var(--era-text-muted)' }}>
                  Open schedule on {selectedDate}. Add events in MY JOURNEY or upload your timetable.
                </p>
              ) : (
                <div className="space-y-2">
                  {timelineItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 flex items-start gap-3"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <span
                        className="text-xs font-bold era-mono tabular-nums shrink-0"
                        style={{ color: 'var(--era-accent)' }}
                      >
                        {item.time}
                        {item.endTime ? `–${item.endTime}` : ''}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{item.title}</p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                          {item.kind === 'class' ? 'Class' : 'Event'} · {item.subtitle}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Scheduled Habits */}
          {!activeLog.minimumMode && scheduledHabits.length > 0 && (
            <section
              className={`p-5 space-y-3 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
                <Flame className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Today&apos;s {theme.vocabulary.habits}
              </h2>
              <div className="space-y-2">
                {scheduledHabits.map((h) => {
                  const done = isHabitDoneOnDate(h.id, h.completedToday);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => void toggleHabitForDate(h, selectedDate)}
                      className="w-full p-2.5 flex items-center justify-between gap-2 text-left"
                      style={{
                        backgroundColor: done ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      <span className="text-xs font-semibold truncate">{h.title}</span>
                      <span
                        className="text-[11px] font-bold era-mono shrink-0"
                        style={{ color: done ? 'var(--era-success)' : 'var(--era-text-muted)' }}
                      >
                        {done ? 'Done' : `${h.streak}d`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Activity Tracking & Personal Notes */}
          <section
            className={`p-5 space-y-3.5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display">Activity &amp; Personal Notes</h2>

            {!activeLog.minimumMode && (
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Activity Summary ({activeLog.workoutMinutes} min movement)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={activitySummary}
                  onChange={(e) => setActivitySummary(e.target.value)}
                  placeholder="e.g. 30m brisk walk + upper body strength"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                Personal Notes &amp; Reflections
              </label>
              <textarea
                rows={4}
                maxLength={4000}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="What went well today? What deserves kindness or adjustment tomorrow?"
                className="w-full p-3 text-xs outline-none resize-y"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveLog(false)}
                className="px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Save Notes
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
