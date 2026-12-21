import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Bell,
  Droplets,
  Footprints,
  HeartPulse,
  Lock,
  Moon,
  Save,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { getPastDateKeys } from '../utils/lifeMath';
import type { CyclePhase, HealthLog } from '../types';

interface WellnessExtrasPanelProps {
  mode: 'health' | 'cycle';
  cardClass: string;
  buttonClass: string;
}

const WORKOUT_TYPES = ['', 'Walk', 'Running', 'Strength', 'Yoga', 'Cycling', 'HIIT', 'Swimming', 'Stretching'];
const CYCLE_PHASES: Array<{ id: CyclePhase; label: string; cue: string }> = [
  { id: 'menstrual', label: 'Menstrual', cue: 'Rest, hydration, gentle warmth' },
  { id: 'follicular', label: 'Follicular', cue: 'Rising energy & creative focus' },
  { id: 'ovulation', label: 'Ovulation', cue: 'Peak energy & social momentum' },
  { id: 'luteal', label: 'Luteal', cue: 'Steady pacing & wind-down care' },
];

export const WellnessExtrasPanel: React.FC<WellnessExtrasPanelProps> = ({
  mode,
  cardClass,
  buttonClass,
}) => {
  const { profile } = useAuth();
  const { playThemeTapSound, notify } = useTheme();
  const { todayKey, updateTodayWellness } = useDailyData();
  const { healthLogs, todayHealthLog, saveHealthLog } = usePhase4Data();

  const tz = profile?.timezone || 'UTC';
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const isToday = selectedDate === todayKey;

  const activeLog = useMemo<HealthLog>(() => {
    const found = healthLogs.find((h) => h.dateKey === selectedDate);
    if (found) return found;
    if (isToday) return todayHealthLog;
    return {
      ...todayHealthLog,
      id: selectedDate,
      dateKey: selectedDate,
      workoutMinutes: 0,
      workoutType: '',
      steps: 0,
      activityMinutes: 0,
      cyclePhase: '',
      cycleDay: 0,
      cycleNotes: '',
    };
  }, [healthLogs, selectedDate, isToday, todayHealthLog]);

  // Local draft fields
  const [sleepHours, setSleepHours] = useState(activeLog.sleepHours);
  const [waterGlasses, setWaterGlasses] = useState(activeLog.waterGlasses);
  const [waterTarget, setWaterTarget] = useState(activeLog.waterTarget);
  const [workoutMinutes, setWorkoutMinutes] = useState(activeLog.workoutMinutes);
  const [workoutType, setWorkoutType] = useState(activeLog.workoutType);
  const [steps, setSteps] = useState(activeLog.steps);
  const [activityMinutes, setActivityMinutes] = useState(activeLog.activityMinutes);
  const [mood, setMood] = useState(activeLog.mood);
  const [energy, setEnergy] = useState(activeLog.energy);
  const [stress, setStress] = useState(activeLog.stress);
  const [wellnessGoal, setWellnessGoal] = useState(activeLog.wellnessGoal);
  const [healthReminder, setHealthReminder] = useState(activeLog.healthReminder);

  // Strictly private cycle tracker draft
  const [cycleEnabled, setCycleEnabled] = useState(activeLog.cycleTrackingEnabled);
  const [cyclePhase, setCyclePhase] = useState<CyclePhase>(activeLog.cyclePhase);
  const [cycleDay, setCycleDay] = useState(activeLog.cycleDay);
  const [cycleNotes, setCycleNotes] = useState(activeLog.cycleNotes);
  const [saving, setSaving] = useState(false);

  const loadedRef = useRef('');
  useEffect(() => {
    const sig = `${selectedDate}:${activeLog.updatedAt ? activeLog.updatedAt.seconds : 'init'}`;
    if (loadedRef.current !== sig) {
      loadedRef.current = sig;
      setSleepHours(activeLog.sleepHours);
      setWaterGlasses(activeLog.waterGlasses);
      setWaterTarget(activeLog.waterTarget);
      setWorkoutMinutes(activeLog.workoutMinutes);
      setWorkoutType(activeLog.workoutType);
      setSteps(activeLog.steps);
      setActivityMinutes(activeLog.activityMinutes);
      setMood(activeLog.mood);
      setEnergy(activeLog.energy);
      setStress(activeLog.stress);
      setWellnessGoal(activeLog.wellnessGoal);
      setHealthReminder(activeLog.healthReminder);
      setCycleEnabled(activeLog.cycleTrackingEnabled);
      setCyclePhase(activeLog.cyclePhase);
      setCycleDay(activeLog.cycleDay);
      setCycleNotes(activeLog.cycleNotes);
    }
  }, [selectedDate, activeLog]);

  const handleSaveHealth = async (e?: React.FormEvent) => {
    e?.preventDefault();
    playThemeTapSound();
    setSaving(true);
    try {
      await saveHealthLog(selectedDate, {
        sleepHours,
        waterGlasses,
        waterTarget,
        workoutMinutes,
        workoutType,
        steps,
        activityMinutes,
        mood,
        energy,
        stress,
        wellnessGoal: wellnessGoal.trim(),
        healthReminder: healthReminder.trim(),
      });
      if (isToday) {
        await updateTodayWellness({
          sleepHours,
          waterGlasses,
          waterTarget,
          mood,
        });
      }
      notify('Wellness log saved', selectedDate, 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCycle = async (e?: React.FormEvent) => {
    e?.preventDefault();
    playThemeTapSound();
    setSaving(true);
    try {
      await saveHealthLog(selectedDate, {
        cycleTrackingEnabled: cycleEnabled,
        cyclePhase,
        cycleDay,
        cycleNotes: cycleNotes.trim(),
      });
      notify('Private cycle log saved', 'Stored exclusively in your private Firestore document.', 'success');
    } finally {
      setSaving(false);
    }
  };

  // 7-day Sleep & Steps trend chart
  const last7Keys = useMemo(() => getPastDateKeys(tz, 7), [tz]);
  const trendData = useMemo(() => {
    return last7Keys.map((dk) => {
      const found = healthLogs.find((h) => h.dateKey === dk);
      return {
        day: dk.slice(5),
        sleep: found?.sleepHours ?? 0,
        stepsK: Number(((found?.steps ?? 0) / 1000).toFixed(1)),
      };
    });
  }, [last7Keys, healthLogs]);

  const cycleHistory = useMemo(
    () =>
      healthLogs
        .filter((h) => h.cyclePhase || h.cycleDay > 0 || h.cycleNotes)
        .slice(0, 10),
    [healthLogs]
  );

  // ================= MODE: STRICTLY PRIVATE CYCLE TRACKER =================
  if (mode === 'cycle') {
    return (
      <div className="space-y-5">
        {/* Strict Privacy Notice */}
        <div
          className="p-4 flex items-start gap-3 text-xs"
          style={{
            backgroundColor: 'var(--era-accent-soft)',
            border: '1px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--era-accent)' }} />
          <div className="space-y-1">
            <p className="font-bold flex items-center gap-1.5" style={{ color: 'var(--era-accent)' }}>
              <Lock className="w-3.5 h-3.5" />
              Strictly Private — Isolated from AI Companion
            </p>
            <p style={{ color: 'var(--era-text-secondary)' }}>
              Your cycle entries are stored solely inside your private Firestore user space and are
              never sent to Gemini AI or included in any AI coaching context.
            </p>
          </div>
        </div>

        <section
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold era-display">Private Cycle Tracker</h2>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Optional toggle — enable only if you want to log cycle phases &amp; personal comfort notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !cycleEnabled;
                setCycleEnabled(next);
                void saveHealthLog(selectedDate, { cycleTrackingEnabled: next });
              }}
              className="px-4 py-2 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: cycleEnabled ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                color: cycleEnabled ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {cycleEnabled ? 'Cycle Tracker: Enabled' : 'Enable Private Tracker'}
            </button>
          </div>

          {cycleEnabled && (
            <form onSubmit={handleSaveCycle} className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs space-y-1">
                  <span style={{ color: 'var(--era-text-muted)' }}>Log Date</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                    className="block px-3 py-2 text-xs era-mono outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                </label>

                <label className="text-xs space-y-1">
                  <span style={{ color: 'var(--era-text-muted)' }}>Cycle Day (1–45)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={cycleDay}
                    onChange={(e) => setCycleDay(Math.max(0, Math.min(60, Number(e.target.value))))}
                    className="block w-28 px-3 py-2 text-xs era-mono outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {CYCLE_PHASES.map((ph) => {
                  const active = cyclePhase === ph.id;
                  return (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => setCyclePhase(active ? '' : ph.id)}
                      className="p-3 text-left transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      <p className="text-xs font-bold">{ph.label}</p>
                      <p className="text-[11px] opacity-80 mt-0.5">{ph.cue}</p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Private Symptoms &amp; Comfort Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={cycleNotes}
                  onChange={(e) => setCycleNotes(e.target.value)}
                  placeholder="Energy shifts, cramps, rest reminders, or personal notes..."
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
                  type="submit"
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Private Entry'}
                </button>
              </div>
            </form>
          )}
        </section>

        {cycleEnabled && cycleHistory.length > 0 && (
          <section
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h3 className="text-sm font-bold era-display">Recent Private Cycle Entries</h3>
            <div className="space-y-2">
              {cycleHistory.map((h) => (
                <div
                  key={h.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <div>
                    <span className="font-bold era-mono">{h.dateKey}</span>
                    {h.cyclePhase && <span className="ml-2 capitalize">· {h.cyclePhase}</span>}
                    {h.cycleDay > 0 && <span className="ml-2 era-mono">· Day {h.cycleDay}</span>}
                    {h.cycleNotes && (
                      <p className="text-[11px] mt-1" style={{ color: 'var(--era-text-muted)' }}>
                        {h.cycleNotes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ================= MODE: FULL HEALTH, SLEEP, WORKOUT, STEPS & WELLNESS GOALS =================
  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSaveHealth}
        className={`p-5 space-y-5 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold era-display">Daily Health, Fitness &amp; Vitals</h2>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Sleep, hydration, workouts, steps, mood/energy/stress, goals &amp; health reminders.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Vitals'}
            </button>
          </div>
        </div>

        {/* Numeric Vitals Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div
            className="p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Sleep (hours)
            </label>
            <input
              type="number"
              step={0.5}
              min={0}
              max={24}
              value={sleepHours}
              onChange={(e) => setSleepHours(Math.max(0, Math.min(24, Number(e.target.value))))}
              className="w-full px-2.5 py-1.5 text-sm font-bold era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: '6px',
              }}
            />
          </div>

          <div
            className="p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Water / Target (glasses)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={30}
                value={waterGlasses}
                onChange={(e) => setWaterGlasses(Math.max(0, Number(e.target.value)))}
                className="w-1/2 px-2 py-1.5 text-sm font-bold era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
              <span className="text-xs">/</span>
              <input
                type="number"
                min={1}
                max={30}
                value={waterTarget}
                onChange={(e) => setWaterTarget(Math.max(1, Number(e.target.value)))}
                className="w-1/2 px-2 py-1.5 text-sm font-bold era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
            </div>
          </div>

          <div
            className="p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Daily Steps
            </label>
            <input
              type="number"
              step={250}
              min={0}
              max={100000}
              value={steps}
              onChange={(e) => setSteps(Math.max(0, Number(e.target.value)))}
              className="w-full px-2.5 py-1.5 text-sm font-bold era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: '6px',
              }}
            />
          </div>

          <div
            className="p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Active Minutes
            </label>
            <input
              type="number"
              min={0}
              max={720}
              value={activityMinutes}
              onChange={(e) => setActivityMinutes(Math.max(0, Number(e.target.value)))}
              className="w-full px-2.5 py-1.5 text-sm font-bold era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: '6px',
              }}
            />
          </div>
        </div>

        {/* Workout Log + Sliders */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="p-4 space-y-3"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Workout Log
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={workoutType}
                onChange={(e) => setWorkoutType(e.target.value)}
                className="px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              >
                {WORKOUT_TYPES.map((t) => (
                  <option key={t || 'none'} value={t}>
                    {t || 'Select workout type'}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                max={600}
                value={workoutMinutes}
                onChange={(e) => setWorkoutMinutes(Math.max(0, Number(e.target.value)))}
                placeholder="Minutes"
                className="px-2.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="text-xs flex items-center gap-1.5 font-semibold">
                <Target className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                Personal Wellness Goal
              </label>
              <input
                type="text"
                maxLength={200}
                value={wellnessGoal}
                onChange={(e) => setWellnessGoal(e.target.value)}
                placeholder="e.g. Sleep 8h consistently & hit 8,000 steps"
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
            </div>
          </div>

          <div
            className="p-4 space-y-3"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <h3 className="text-xs font-bold">Mood, Energy &amp; Stress</h3>
            {[
              { label: 'Mood', val: mood, set: setMood },
              { label: 'Energy', val: energy, set: setEnergy },
              { label: 'Stress', val: stress, set: setStress },
            ].map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--era-text-muted)' }}>{s.label}</span>
                  <span className="font-bold era-mono">{s.val}/5</span>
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

            <div className="space-y-1 pt-1">
              <label className="text-xs flex items-center gap-1.5 font-semibold">
                <Bell className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                Health Reminder
              </label>
              <input
                type="text"
                maxLength={200}
                value={healthReminder}
                onChange={(e) => setHealthReminder(e.target.value)}
                placeholder="e.g. Posture check at 3 PM, refill water bottle"
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
            </div>
          </div>
        </div>
      </form>

      {/* 7-Day Sleep & Steps Trend */}
      <section
        className={`p-5 space-y-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <h3 className="text-base font-bold era-display">7-Day Sleep (hrs) &amp; Steps (k) Trend</h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--era-border)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--era-surface)',
                  borderColor: 'var(--era-border-strong)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="sleep"
                name="Sleep (h)"
                stroke="var(--era-accent)"
                fill="var(--era-accent-soft)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="stepsK"
                name="Steps (k)"
                stroke="var(--era-success)"
                fill="transparent"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
