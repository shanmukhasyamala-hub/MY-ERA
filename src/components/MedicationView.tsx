import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Activity,
  Bell,
  BellOff,
  Calendar,
  Check,
  Droplets,
  Edit3,
  HeartPulse,
  Lock,
  Moon,
  Pill,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { getPastDateKeys } from '../utils/lifeMath';
import { WellnessExtrasPanel } from './WellnessExtrasPanel';
import type { Medication } from '../types';

interface MedicationViewProps {
  cardClass: string;
  buttonClass: string;
}

const PRESET_SLOTS = ['Morning', 'Afternoon', 'Night'];
const MOOD_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Energized',
};

function formatTimeIso(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const MedicationView: React.FC<MedicationViewProps> = ({ cardClass, buttonClass }) => {
  const { profile } = useAuth();
  const { playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    medications,
    medicationLogs,
    todayWellness,
    addMedication,
    editMedication,
    removeMedication,
    markMedicationDose,
    updateTodayWellness,
  } = useDailyData();

  const tz = profile?.timezone || 'UTC';
  const past14Keys = useMemo(() => getPastDateKeys(tz, 14), [tz]);
  const [wellnessTab, setWellnessTab] = useState<'meds' | 'health' | 'cycle'>('meds');

  // Add / Edit Medication Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [schedule, setSchedule] = useState<string[]>(['Morning']);
  const [customTime, setCustomTime] = useState('08:30');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [remainingPills, setRemainingPills] = useState(30);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDosage('');
    setSchedule(['Morning']);
    setStartDate('');
    setEndDate('');
    setRemainingPills(30);
    setLowStockThreshold(5);
    setRemindersEnabled(false);
    setNotes('');
  };

  const startEdit = (med: Medication) => {
    playThemeTapSound();
    setEditingId(med.id);
    setName(med.name);
    setDosage(med.dosage);
    setSchedule(med.schedule.length > 0 ? med.schedule : ['Morning']);
    setStartDate(med.startDate || '');
    setEndDate(med.endDate || '');
    setRemainingPills(med.remainingPills);
    setLowStockThreshold(med.lowStockThreshold);
    setRemindersEnabled(med.remindersEnabled);
    setNotes(med.notes || '');
  };

  const toggleSlot = (slot: string) => {
    setSchedule((prev) =>
      prev.includes(slot)
        ? prev.length > 1
          ? prev.filter((s) => s !== slot)
          : prev
        : [...prev, slot].slice(0, 8)
    );
  };

  const addCustomTimeSlot = () => {
    if (!customTime || schedule.includes(customTime)) return;
    setSchedule((prev) => [...prev, customTime].slice(0, 8));
  };

  const handleToggleReminderPref = async () => {
    const next = !remindersEnabled;
    if (next && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // ignore
        }
      }
      if (Notification.permission === 'denied') {
        notify(
          'Browser notifications blocked',
          'Reminder flag saved; enable browser notifications to receive desktop alerts.',
          'warning'
        );
      }
    }
    setRemindersEnabled(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        dosage: dosage.trim() || '1 tablet',
        schedule: schedule.length > 0 ? schedule : ['Morning'],
        startDate,
        endDate,
        remainingPills: Math.max(0, remainingPills),
        lowStockThreshold: Math.max(1, lowStockThreshold),
        remindersEnabled,
        notes: notes.trim(),
      };
      if (editingId) {
        await editMedication(editingId, payload);
      } else {
        await addMedication(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  // Today's active checklist
  const todayChecklist = useMemo(() => {
    const rows: Array<{
      med: Medication;
      slotLabel: string;
      status: 'taken' | 'skipped' | null;
      loggedAtIso?: string;
    }> = [];
    for (const med of medications) {
      if (med.startDate && todayKey < med.startDate) continue;
      if (med.endDate && todayKey > med.endDate) continue;
      for (const slotLabel of med.schedule) {
        const log = medicationLogs.find(
          (l) =>
            l.medicationId === med.id && l.dateKey === todayKey && l.slotLabel === slotLabel
        );
        rows.push({
          med,
          slotLabel,
          status: log ? log.status : null,
          loggedAtIso: log?.loggedAtIso,
        });
      }
    }
    return rows;
  }, [medications, medicationLogs, todayKey]);

  const takenTodayCount = todayChecklist.filter((r) => r.status === 'taken').length;
  const totalTodayCount = todayChecklist.length;

  // Low-stock medications
  const lowStockMeds = useMemo(
    () => medications.filter((m) => m.remainingPills <= m.lowStockThreshold),
    [medications]
  );

  // 14-day adherence calendar & streak
  const adherenceDays = useMemo(() => {
    const totalExpectedPerDay = medications.reduce((acc, m) => acc + m.schedule.length, 0);
    return past14Keys.map((dateKey) => {
      const takenForDay = medicationLogs.filter(
        (l) => l.dateKey === dateKey && l.status === 'taken'
      ).length;
      const pct =
        totalExpectedPerDay > 0
          ? Math.min(100, Math.round((takenForDay / totalExpectedPerDay) * 100))
          : 0;
      return { dateKey, takenForDay, totalExpectedPerDay, pct };
    });
  }, [past14Keys, medications, medicationLogs]);

  const adherenceStreak = useMemo(() => {
    let streak = 0;
    for (let i = adherenceDays.length - 1; i >= 0; i--) {
      const day = adherenceDays[i];
      if (day.takenForDay > 0) {
        streak += 1;
      } else if (day.dateKey === todayKey) {
        continue;
      } else {
        break;
      }
    }
    return streak;
  }, [adherenceDays, todayKey]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            Daily Medication &amp; Wellness Tracker
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Log prescriptions and supplements with 1-tap Taken / Skipped tracking, low-stock refill
            alerts, and daily adherence history.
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
          {takenTodayCount} of {totalTodayCount} taken today · {adherenceStreak}d streak
        </div>
      </div>

      {/* Phase 4 Wellness Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'meds', label: 'Medications & Adherence', icon: Pill },
            { id: 'health', label: 'Sleep, Fitness & Wellness Goals', icon: Activity },
            { id: 'cycle', label: 'Private Cycle Tracker', icon: Lock },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = wellnessTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setWellnessTab(t.id);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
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

      {wellnessTab !== 'meds' ? (
        <WellnessExtrasPanel
          mode={wellnessTab}
          cardClass={cardClass}
          buttonClass={buttonClass}
        />
      ) : (
        <>
      {/* Low-Stock Refill Alert Banner */}
      {lowStockMeds.length > 0 && (
        <div
          className="p-4 flex items-start gap-3 text-xs"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid var(--era-warning)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-0.5"
            style={{ color: 'var(--era-warning)' }}
          />
          <div className="space-y-1">
            <p className="font-bold">Low-Stock Refill Alerts</p>
            <p style={{ color: 'var(--era-text-secondary)' }}>
              {lowStockMeds
                .map((m) => `${m.name}: ${m.remainingPills} left`)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Two-column layout: Today's Checklist + Wellness Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Checklist */}
        <section
          className={`lg:col-span-7 p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold era-display">Today&apos;s Checklist · {todayKey}</h2>
            <span className="text-xs era-mono tabular-nums" style={{ color: 'var(--era-text-muted)' }}>
              {takenTodayCount}/{totalTodayCount} done
            </span>
          </div>

          {todayChecklist.length === 0 ? (
            <div
              className="p-6 text-center space-y-1.5"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <Pill className="w-6 h-6 mx-auto opacity-60" />
              <p className="text-sm font-semibold">No doses scheduled for today</p>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Add a medication or supplement below to build your daily checklist.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayChecklist.map(({ med, slotLabel, status, loggedAtIso }) => (
                <div
                  key={`${med.id}-${slotLabel}`}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold truncate">{med.name}</span>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          color: 'var(--era-text-muted)',
                        }}
                      >
                        {slotLabel}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                      {med.dosage} · {med.remainingPills} left
                      {status && loggedAtIso ? ` · ${status} at ${formatTimeIso(loggedAtIso)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        void markMedicationDose(med, slotLabel, 'taken');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor:
                          status === 'taken' ? 'var(--era-success)' : 'var(--era-surface)',
                        color: status === 'taken' ? '#FFFFFF' : 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        void markMedicationDose(med, slotLabel, 'skipped');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor:
                          status === 'skipped' ? 'var(--era-warning)' : 'var(--era-surface)',
                        color: status === 'skipped' ? '#111827' : 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      Skipped
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Adherence Calendar + Daily Wellness */}
        <div className="lg:col-span-5 space-y-5">
          {/* 14-Day Adherence History */}
          <section
            className={`p-5 space-y-3.5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
                <Calendar className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                14-Day Adherence Calendar
              </h2>
              <span className="text-xs font-bold era-mono" style={{ color: 'var(--era-accent)' }}>
                {adherenceStreak}d streak
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {adherenceDays.map((day) => {
                const dayNum = day.dateKey.slice(8, 10);
                const bg =
                  day.pct >= 100
                    ? 'var(--era-success)'
                    : day.pct > 0
                      ? 'var(--era-warning)'
                      : 'var(--era-surface-alt)';
                const textColor =
                  day.pct >= 100
                    ? '#FFFFFF'
                    : day.pct > 0
                      ? '#111827'
                      : 'var(--era-text-muted)';
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.dateKey}: ${day.takenForDay}/${day.totalExpectedPerDay} taken (${day.pct}%)`}
                    className="p-2 text-center"
                    style={{
                      backgroundColor: bg,
                      color: textColor,
                      borderRadius: 'var(--era-radius-input)',
                      border:
                        day.dateKey === todayKey
                          ? '2px solid var(--era-accent)'
                          : '1px solid var(--era-border)',
                    }}
                  >
                    <span className="block text-[11px] font-bold era-mono">{dayNum}</span>
                    <span className="block text-[9px] era-mono">{day.pct}%</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Daily Wellness Snapshot */}
          <section
            className={`p-5 space-y-3.5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
              <HeartPulse className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Today&apos;s Wellness Vitals
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div
                className="p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {(() => {
                  const safeTarget = Math.max(1, Math.min(24, todayWellness.waterTarget || 8));
                  const glasses = todayWellness.waterGlasses;
                  const capped = Math.min(glasses, safeTarget);
                  const bonus = Math.max(0, glasses - safeTarget);
                  const goalComplete = glasses >= safeTarget;
                  const pct = Math.min(100, Math.round((glasses / safeTarget) * 100));
                  return (
                    <>
                      <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <Droplets
                            className="w-3.5 h-3.5"
                            style={{ color: goalComplete ? 'var(--era-success)' : 'var(--era-accent)' }}
                          />
                          Water Intake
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
                            {bonus > 0 ? `+${bonus} extra` : 'Goal!'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-bold era-mono tabular-nums">
                          {capped}/{safeTarget}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void updateTodayWellness({
                                waterGlasses: Math.max(0, glasses - 1),
                              })
                            }
                            aria-label="Decrease water glasses"
                            className="w-6 h-6 text-xs font-bold rounded"
                            style={{ backgroundColor: 'var(--era-surface)' }}
                          >
                            −
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updateTodayWellness({
                                waterGlasses: Math.min(30, glasses + 1),
                              })
                            }
                            aria-label="Increase water glasses"
                            className="w-6 h-6 text-xs font-bold rounded"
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
                        style={{ backgroundColor: 'var(--era-surface)' }}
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
                        <span>Goal</span>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void updateTodayWellness({
                                waterTarget: Math.max(1, safeTarget - 1),
                              })
                            }
                            aria-label="Decrease daily water target"
                            className="px-1.5 py-0.5 font-bold era-mono"
                            style={{
                              backgroundColor: 'var(--era-surface)',
                              border: '1px solid var(--era-border)',
                              borderRadius: '4px',
                            }}
                          >
                            −
                          </button>
                          <span className="era-mono font-bold px-0.5" style={{ color: 'var(--era-text-primary)' }}>
                            {safeTarget}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void updateTodayWellness({
                                waterTarget: Math.min(24, safeTarget + 1),
                              })
                            }
                            aria-label="Increase daily water target"
                            className="px-1.5 py-0.5 font-bold era-mono"
                            style={{
                              backgroundColor: 'var(--era-surface)',
                              border: '1px solid var(--era-border)',
                              borderRadius: '4px',
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div
                className="p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Moon className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                  Sleep Hours
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold era-mono tabular-nums">
                    {todayWellness.sleepHours}h
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void updateTodayWellness({
                          sleepHours: Math.max(
                            0,
                            Number((todayWellness.sleepHours - 0.5).toFixed(1))
                          ),
                        })
                      }
                      className="w-6 h-6 text-xs font-bold rounded"
                      style={{ backgroundColor: 'var(--era-surface)' }}
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateTodayWellness({
                          sleepHours: Math.min(
                            16,
                            Number((todayWellness.sleepHours + 0.5).toFixed(1))
                          ),
                        })
                      }
                      className="w-6 h-6 text-xs font-bold rounded"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--era-text-muted)' }}>Daily Mood</span>
                <strong>{MOOD_LABELS[todayWellness.mood] || 'Steady'}</strong>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={todayWellness.mood}
                onChange={(e) => void updateTodayWellness({ mood: Number(e.target.value) })}
                className="w-full"
                style={{ accentColor: 'var(--era-accent)' }}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Add / Edit Medication Form */}
      <form
        onSubmit={handleSubmit}
        className={`p-5 space-y-4 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold era-display">
            {editingId ? 'Edit Medication / Supplement' : 'Add Medication or Supplement'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--era-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Medicine / supplement name"
            className="px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <input
            type="text"
            maxLength={60}
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            placeholder="Dosage (e.g. 500mg, 1 cap)"
            className="px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <label className="flex items-center gap-2 text-xs">
            <span className="whitespace-nowrap" style={{ color: 'var(--era-text-muted)' }}>
              Pills left:
            </span>
            <input
              type="number"
              min={0}
              max={1000}
              value={remainingPills}
              onChange={(e) => setRemainingPills(Math.max(0, Number(e.target.value)))}
              className="w-full px-2.5 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <span className="whitespace-nowrap" style={{ color: 'var(--era-text-muted)' }}>
              Alert at:
            </span>
            <input
              type="number"
              min={1}
              max={100}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(Math.max(1, Number(e.target.value)))}
              className="w-full px-2.5 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </label>
        </div>

        {/* Schedule Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold mr-1">Schedule:</span>
          {PRESET_SLOTS.map((slot) => {
            const active = schedule.includes(slot);
            return (
              <button
                key={slot}
                type="button"
                onClick={() => toggleSlot(slot)}
                className="px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                  color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                  borderRadius: 'var(--era-radius-button)',
                  border: '1px solid var(--era-border)',
                }}
              >
                {slot}
              </button>
            );
          })}
          {schedule
            .filter((s) => !PRESET_SLOTS.includes(s))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                onClick={() => toggleSlot(custom)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold era-mono"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {custom}
                <X className="w-3 h-3" />
              </button>
            ))}

          <div className="flex items-center gap-1 ml-auto">
            <input
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="px-2 py-1 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: '6px',
              }}
            />
            <button
              type="button"
              onClick={addCustomTimeSlot}
              className="px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: '6px',
              }}
            >
              + Time
            </button>
          </div>
        </div>

        {/* Optional Dates, Notes & Reminders */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <label className="text-xs space-y-1">
            <span style={{ color: 'var(--era-text-muted)' }}>Start Date (optional)</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </label>
          <label className="text-xs space-y-1">
            <span style={{ color: 'var(--era-text-muted)' }}>End Date (optional)</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </label>
          <input
            type="text"
            maxLength={140}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Take with food, notes..."
            className="px-3 py-2 text-xs outline-none mt-4 sm:mt-0"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleToggleReminderPref()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: remindersEnabled
                  ? 'var(--era-accent-soft)'
                  : 'var(--era-surface-alt)',
                color: remindersEnabled ? 'var(--era-accent)' : 'var(--era-text-muted)',
                borderRadius: 'var(--era-radius-button)',
                border: '1px solid var(--era-border)',
              }}
            >
              {remindersEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              {remindersEnabled ? 'Reminders On' : 'Reminders Off'}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className={`inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              {editingId ? 'Save' : 'Add'}
            </button>
          </div>
        </div>
      </form>

      {/* Full Medications Cabinet List */}
      {medications.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold era-display">Your Cabinet ({medications.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {medications.map((med) => {
              const isLow = med.remainingPills <= med.lowStockThreshold;
              return (
                <div
                  key={med.id}
                  className={`p-4 flex items-start justify-between gap-3 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    border: isLow ? '1.5px solid var(--era-warning)' : '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold truncate">{med.name}</h3>
                      <span className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        · {med.dosage}
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                      Schedule: {med.schedule.join(', ')}
                    </p>
                    <p
                      className="text-xs font-semibold era-mono"
                      style={{ color: isLow ? 'var(--era-warning)' : 'var(--era-text-muted)' }}
                    >
                      {med.remainingPills} tablets left
                      {isLow ? ' — refill soon' : ''}
                      {med.remindersEnabled ? ' · Reminders on' : ''}
                    </p>
                    {med.notes && (
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {med.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(med)}
                      aria-label={`Edit ${med.name}`}
                      className="p-2"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeMedication(med.id)}
                      aria-label={`Delete ${med.name}`}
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
        </section>
      )}
        </>
      )}
    </div>
  );
};
