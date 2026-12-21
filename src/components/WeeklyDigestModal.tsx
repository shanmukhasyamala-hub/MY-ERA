import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookmarkCheck,
  Camera,
  GraduationCap,
  HeartPulse,
  Loader2,
  Sparkles,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { useFinanceData } from '../hooks/useFinanceData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { CompanionAvatar } from './CompanionAvatar';
import {
  buildHonestFallbackDigestNote,
  generateWeeklyDigestCompanionNote,
} from '../services/geminiService';
import {
  computeAttendanceStats,
  computeLevelFromXp,
  getPastDateKeys,
} from '../utils/lifeMath';

interface WeeklyDigestModalProps {
  open: boolean;
  onClose: () => void;
  cardClass: string;
  buttonClass: string;
}

export function getSundayEveningTriggerInfo(timezone?: string): {
  isSundayEvening: boolean;
  weekKey: string;
} {
  const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const now = new Date();
  let weekday = '';
  let hour = 0;
  let year = '';
  let month = '';
  let day = '';
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      hour: '2-digit',
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    weekday = get('weekday');
    hour = Number(get('hour')) || 0;
    year = get('year');
    month = get('month');
    day = get('day');
  } catch {
    weekday = now.getDay() === 0 ? 'Sun' : '';
    hour = now.getHours();
    year = String(now.getFullYear());
    month = String(now.getMonth() + 1).padStart(2, '0');
    day = String(now.getDate()).padStart(2, '0');
  }
  const weekKey = `${year}-${month}-${day}`;
  return {
    isSundayEvening: weekday === 'Sun' && hour >= 18,
    weekKey,
  };
}

function formatCurrency(amount: number, currency: string): string {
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

export const WeeklyDigestModal: React.FC<WeeklyDigestModalProps> = ({
  open,
  onClose,
  cardClass,
  buttonClass,
}) => {
  const { profile } = useAuth();
  const { theme, companion, triggerWow, playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    currentMonthKey,
    tasks,
    habitLogs,
    subjects,
    attendanceLogs,
    medications,
    medicationLogs,
  } = useDailyData();
  const { unifiedTransactions, monthlySpentTotal } = useFinanceData();
  const { studySessions, addMemory } = usePhase4Data();

  const tz = profile?.timezone || 'UTC';
  const currency = profile?.currency || 'INR';
  const monthlyBudget = profile?.monthlyBudget ?? 0;
  const targetPct = profile?.attendanceTarget ?? 75;

  const past7Keys = useMemo(() => getPastDateKeys(tz, 7), [tz]);
  const past7Set = useMemo(() => new Set(past7Keys), [past7Keys]);

  // Compute live 7-day Firestore metrics
  const digest = useMemo(() => {
    const xpStats = computeLevelFromXp(profile?.lifeXp ?? 0);

    // Tasks completed in past 7 days
    const tasksCompletedWeek = tasks.filter((t) => {
      if (!t.completed) return false;
      const compDate = t.updatedAt
        ? new Date(t.updatedAt.toMillis()).toISOString().slice(0, 10)
        : t.dueDate || todayKey;
      return past7Set.has(compDate) || compDate === todayKey;
    });
    const taskXp = tasksCompletedWeek.reduce((s, t) => s + (t.xpReward || 25), 0);

    // Habit logs completed in past 7 days
    const habitsDoneWeek = habitLogs.filter((l) => l.completed && past7Set.has(l.dateKey)).length;
    const habitXp = habitsDoneWeek * 15;

    // Attendance overall & past 7 days
    const totalAttended = subjects.reduce((s, sub) => s + sub.attendedCount, 0);
    const totalBunked = subjects.reduce((s, sub) => s + sub.bunkedCount, 0);
    const overallAtt = computeAttendanceStats(totalAttended, totalBunked, targetPct);
    const weekAttended = attendanceLogs.filter(
      (l) => past7Set.has(l.dateKey) && l.status === 'attended'
    ).length;
    const weekBunked = attendanceLogs.filter(
      (l) => past7Set.has(l.dateKey) && l.status === 'bunked'
    ).length;
    const attXp = weekAttended * 20;

    // Medication streak over past 7 days (consecutive days ending today/yesterday with all/any taken doses)
    const medsTakenWeek = medicationLogs.filter(
      (l) => past7Set.has(l.dateKey) && l.status === 'taken'
    ).length;
    const medXp = medsTakenWeek * 15;

    const scheduledSlotsPerDay = medications.reduce((s, m) => s + m.schedule.length, 0);
    let medStreakDays = 0;
    const reversedKeys = [...past7Keys].reverse();
    for (let i = 0; i < reversedKeys.length; i++) {
      const dk = reversedKeys[i];
      const takenThatDay = medicationLogs.filter(
        (l) => l.dateKey === dk && l.status === 'taken'
      ).length;
      const metDay =
        scheduledSlotsPerDay > 0
          ? takenThatDay >= scheduledSlotsPerDay
          : takenThatDay > 0;
      if (metDay) {
        medStreakDays += 1;
      } else if (i === 0) {
        // Allow today still in progress without breaking streak from yesterday
        continue;
      } else {
        break;
      }
    }

    // Study sessions logged in past 7 days
    const weekStudyMinutes = studySessions
      .filter((s) => s.kind === 'pomodoro' && past7Set.has(s.dateKey))
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const studyXp = Math.round(weekStudyMinutes / 15) * 10;

    const xpEarnedWeek = taskXp + habitXp + attXp + medXp + studyXp;

    // Money summary (past 7 days & month vs budget)
    const spentWeek = unifiedTransactions
      .filter((tx) => tx.type === 'expense' && past7Set.has(tx.dateKey))
      .reduce((sum, tx) => sum + tx.amount, 0);
    const incomeWeek = unifiedTransactions
      .filter((tx) => tx.type === 'income' && past7Set.has(tx.dateKey))
      .reduce((sum, tx) => sum + tx.amount, 0);
    const budgetPct =
      monthlyBudget > 0 ? Math.round((monthlySpentTotal / monthlyBudget) * 100) : 0;

    return {
      xpStats,
      xpEarnedWeek,
      tasksCompletedCount: tasksCompletedWeek.length,
      habitsDoneWeek,
      weekStudyMinutes,
      overallAtt,
      totalAttended,
      totalBunked,
      weekAttended,
      weekBunked,
      medStreakDays,
      medsTakenWeek,
      spentWeek,
      incomeWeek,
      spentMonth: monthlySpentTotal,
      budgetPct,
      rangeLabel: `${past7Keys[0]} → ${past7Keys[past7Keys.length - 1]}`,
    };
  }, [
    profile?.lifeXp,
    tasks,
    habitLogs,
    subjects,
    attendanceLogs,
    medications,
    medicationLogs,
    studySessions,
    unifiedTransactions,
    monthlySpentTotal,
    monthlyBudget,
    targetPct,
    past7Keys,
    past7Set,
    todayKey,
  ]);

  const [companionNote, setCompanionNote] = useState<string>('');
  const [noteLoading, setNoteLoading] = useState(false);
  const [notePoweredByAi, setNotePoweredByAi] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);
  const [savedToMemories, setSavedToMemories] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSavedToMemories(false);

    const noteInput = {
      companionName: companion.name,
      companionRole: companion.role,
      universeName: theme.name,
      displayName: profile?.displayName || 'Explorer',
      xpEarnedWeek: digest.xpEarnedWeek,
      level: digest.xpStats.level,
      attendancePct:
        digest.overallAtt.totalHeld > 0
          ? Math.round(digest.overallAtt.currentPct * 10) / 10
          : null,
      attendedCount: digest.totalAttended,
      bunkedCount: digest.totalBunked,
      medStreakDays: digest.medStreakDays,
      medsTakenWeek: digest.medsTakenWeek,
      spentWeek: Math.round(digest.spentWeek),
      spentMonth: Math.round(digest.spentMonth),
      monthlyBudget,
      currency,
      tasksCompletedWeek: digest.tasksCompletedCount,
      habitsDoneWeek: digest.habitsDoneWeek,
    };

    setCompanionNote(buildHonestFallbackDigestNote(noteInput));
    setNoteLoading(true);
    let active = true;

    generateWeeklyDigestCompanionNote(noteInput)
      .then((res) => {
        if (!active) return;
        setCompanionNote(res.note);
        setNotePoweredByAi(res.poweredByAi);
      })
      .finally(() => {
        if (active) setNoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    open,
    companion.name,
    companion.role,
    theme.name,
    profile?.displayName,
    digest,
    monthlyBudget,
    currency,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSaveToMemories = async () => {
    if (savingMemory || savedToMemories) return;
    playThemeTapSound();
    setSavingMemory(true);
    try {
      const attLine =
        digest.overallAtt.totalHeld > 0
          ? `Attendance: ${digest.overallAtt.currentPct.toFixed(1)}% (${digest.totalAttended} attended, ${digest.totalBunked} bunked)`
          : 'Attendance: No classes logged yet';
      const medLine = `Medication Streak: ${digest.medStreakDays} day${digest.medStreakDays === 1 ? '' : 's'} (${digest.medsTakenWeek} doses logged this week)`;
      const moneyLine = `Money: Spent ${formatCurrency(digest.spentWeek, currency)} this week · ${formatCurrency(digest.spentMonth, currency)} in ${currentMonthKey}${monthlyBudget > 0 ? ` (${digest.budgetPct}% of ${formatCurrency(monthlyBudget, currency)} budget)` : ''}`;

      const caption = [
        `Time Capsule (${digest.rangeLabel}) · ${theme.name}`,
        `• Life XP Earned: +${digest.xpEarnedWeek} XP (Level ${digest.xpStats.level} · ${digest.tasksCompletedCount} tasks, ${digest.habitsDoneWeek} habit check-ins)`,
        `• ${attLine}`,
        `• ${medLine}`,
        `• ${moneyLine}`,
        '',
        `${companion.name}'s Note: ${companionNote}`,
      ]
        .join('\n')
        .slice(0, 1950);

      await addMemory({
        title: `Weekly Time Capsule · ${past7Keys[past7Keys.length - 1]}`.slice(0, 130),
        caption,
        dateKey: todayKey,
        category: 'milestone',
        mood: 5,
        tags: ['time-capsule', 'weekly-recap', theme.id.slice(0, 28)],
        highlight: true,
      });

      setSavedToMemories(true);
      triggerWow('Time Capsule Archived!', 'Saved to My Memories.');
    } catch (err) {
      notify(
        'Could not save memory',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setSavingMemory(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Weekly Time Capsule Digest"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: '0 28px 70px rgba(0, 0, 0, 0.45)',
            }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--era-accent)' }}>
                  <Sparkles className="w-4 h-4" />
                  <span>TIME CAPSULE · SUNDAY WEEKLY DIGEST</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold era-display">
                  Your Week in {theme.name}
                </h2>
                <p className="text-xs era-mono" style={{ color: 'var(--era-text-muted)' }}>
                  {digest.rangeLabel} · Live Firestore Snapshot
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close weekly digest"
                className="p-2 rounded-lg shrink-0"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-muted)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4 Live 7-Day Stat Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. XP Earned & Level Progress */}
              <div
                className="p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5">
                    <Trophy className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    XP Earned This Week
                  </span>
                  <span className="text-[11px] font-bold era-mono" style={{ color: 'var(--era-accent)' }}>
                    Lvl {digest.xpStats.level}
                  </span>
                </div>
                <p className="text-2xl font-extrabold era-mono tabular-nums">
                  +{digest.xpEarnedWeek} XP
                </p>
                <div
                  className="h-2 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--era-surface)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, digest.xpStats.progressPct)}%`,
                      backgroundColor: 'var(--era-accent)',
                    }}
                  />
                </div>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  {digest.tasksCompletedCount} tasks · {digest.habitsDoneWeek} habit check-ins ·{' '}
                  {digest.xpStats.totalXp.toLocaleString()} total XP
                </p>
              </div>

              {/* 2. Attendance Health */}
              <div
                className="p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Attendance Health
                  </span>
                  <span
                    className="text-[11px] font-bold era-mono"
                    style={{
                      color:
                        digest.overallAtt.status === 'danger'
                          ? 'var(--era-danger)'
                          : digest.overallAtt.status === 'caution'
                            ? 'var(--era-warning)'
                            : 'var(--era-success)',
                    }}
                  >
                    Target {targetPct}%
                  </span>
                </div>
                <p className="text-2xl font-extrabold era-mono tabular-nums">
                  {digest.overallAtt.totalHeld > 0
                    ? `${digest.overallAtt.currentPct.toFixed(1)}%`
                    : '—'}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                  Overall: <strong>{digest.totalAttended}</strong> attended ·{' '}
                  <strong>{digest.totalBunked}</strong> bunked
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  Past 7 days: {digest.weekAttended} attended, {digest.weekBunked} bunked
                </p>
              </div>

              {/* 3. Medication Streak */}
              <div
                className="p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Medication Streak
                  </span>
                  <span className="text-[11px] font-bold era-mono" style={{ color: 'var(--era-text-muted)' }}>
                    {medications.length} active
                  </span>
                </div>
                <p className="text-2xl font-extrabold era-mono tabular-nums">
                  {digest.medStreakDays} {digest.medStreakDays === 1 ? 'Day' : 'Days'}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                  {digest.medsTakenWeek} dose{digest.medsTakenWeek === 1 ? '' : 's'} checked off over the past 7 days.
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  Steady care — zero guilt on missed days.
                </p>
              </div>

              {/* 4. Money Summary */}
              <div
                className="p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5">
                    <Wallet className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Money Summary
                  </span>
                  {monthlyBudget > 0 && (
                    <span
                      className="text-[11px] font-bold era-mono"
                      style={{
                        color:
                          digest.budgetPct >= 100
                            ? 'var(--era-danger)'
                            : digest.budgetPct >= 80
                              ? 'var(--era-warning)'
                              : 'var(--era-success)',
                      }}
                    >
                      {digest.budgetPct}% of budget
                    </span>
                  )}
                </div>
                <p className="text-2xl font-extrabold era-mono tabular-nums">
                  {formatCurrency(digest.spentWeek, currency)}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                  Spent this week · Month total: {formatCurrency(digest.spentMonth, currency)}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                  {monthlyBudget > 0
                    ? `Monthly limit: ${formatCurrency(monthlyBudget, currency)}`
                    : 'Set a monthly budget in My Money'}
                </p>
              </div>
            </div>

            {/* AI Companion Note */}
            <div
              className="p-4 flex items-start gap-3"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <CompanionAvatar companionId={companion.id} size={44} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">
                    Note from {companion.name} · {companion.role}
                  </p>
                  {noteLoading ? (
                    <span
                      className="inline-flex items-center gap-1 text-[10px]"
                      style={{ color: 'var(--era-text-muted)' }}
                    >
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Writing...
                    </span>
                  ) : notePoweredByAi ? (
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-accent)',
                      }}
                    >
                      Gemini AI
                    </span>
                  ) : null}
                </div>
                <p className="text-xs sm:text-sm leading-relaxed">
                  {companionNote}
                </p>
              </div>
            </div>

            {/* Footer Actions */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t"
              style={{ borderColor: 'var(--era-border)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-secondary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Close
              </button>

              <button
                type="button"
                disabled={savingMemory || savedToMemories}
                onClick={() => void handleSaveToMemories()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-65 ${buttonClass}`}
                style={{
                  backgroundColor: savedToMemories ? 'var(--era-success)' : 'var(--era-accent)',
                  color: savedToMemories ? '#ffffff' : 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {savingMemory ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : savedToMemories ? (
                  <BookmarkCheck className="w-3.5 h-3.5" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                {savedToMemories ? 'Saved to Memories' : 'Save to Memories'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
