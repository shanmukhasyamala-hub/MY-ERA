import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Timestamp } from 'firebase/firestore';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  Compass,
  Flame,
  GraduationCap,
  HeartPulse,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useDailyData } from '../hooks/useDailyData';
import { CompanionAvatar } from './CompanionAvatar';
import {
  COACH_MODES,
  clearAiConversations,
  listAiConversations,
  requestCompanionReply,
  saveAiConversationMessage,
  updateAiProposalStatus,
} from '../services/aiCompanionService';
import { MissingGeminiKeyError } from '../services/geminiService';
import { generateSafeId } from '../services/userService';
import { computeAttendanceStats, getPastDateKeys } from '../utils/lifeMath';
import type { AiConversationMessage, CoachMode, ProposedAiAction } from '../types';

interface CompanionChatDrawerProps {
  onClose: () => void;
  onOpenThemeSwitcher: () => void;
  onOpenSettings?: () => void;
  onSelectArchetype?: (archetypeId: string) => void;
}

const COACH_ICONS: Record<CoachMode, React.FC<{ className?: string }>> = {
  planner: CalendarClock,
  study: GraduationCap,
  finance: Wallet,
  wellness: HeartPulse,
  habit: Flame,
  growth: Compass,
};

export const CompanionChatDrawer: React.FC<CompanionChatDrawerProps> = ({
  onClose,
  onOpenThemeSwitcher,
  onOpenSettings,
  onSelectArchetype,
}) => {
  const { theme, companion, setCompanionArchetype, triggerWow, notify, playThemeTapSound } =
    useTheme();
  const { user, profile, goals, habits, addGoal } = useAuth();
  const {
    todayKey,
    todayDow,
    currentMonthKey,
    tasks,
    habitLogs,
    subjects,
    timetable,
    medications,
    medicationLogs,
    expenses,
    todayWellness,
    events,
    addTask,
    addEvent,
  } = useDailyData();

  const [coachMode, setCoachMode] = useState<CoachMode>('planner');
  const [messages, setMessages] = useState<AiConversationMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempt, setFailedAttempt] = useState<{
    coachMode: CoachMode;
    messageText: string;
    error: string;
    isMissingKey?: boolean;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [applyingMsgId, setApplyingMsgId] = useState<string | null>(null);
  // Track checked action IDs per assistant messageId
  const [selectedActionIds, setSelectedActionIds] = useState<Record<string, Record<string, boolean>>>(
    {}
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const loadedUidRef = useRef<string | null>(null);

  const activeCoach = useMemo(
    () => COACH_MODES.find((m) => m.id === coachMode) || COACH_MODES[0],
    [coachMode]
  );

  // Hydrate persisted conversation history from users/{uid}/aiConversations
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setMessages([]);
      setLoadingHistory(false);
      return;
    }
    if (loadedUidRef.current === uid) return;
    loadedUidRef.current = uid;

    let cancelled = false;
    setLoadingHistory(true);
    listAiConversations(uid)
      .then((loaded) => {
        if (cancelled) return;
        setMessages(loaded);
        // Initialize all pending proposals as checked by default
        const defaults: Record<string, Record<string, boolean>> = {};
        loaded.forEach((m) => {
          if (m.proposalStatus === 'pending' && m.proposedActions.length > 0) {
            const map: Record<string, boolean> = {};
            m.proposedActions.forEach((a) => {
              map[a.id] = true;
            });
            defaults[m.id] = map;
          }
        });
        setSelectedActionIds((prev) => ({ ...defaults, ...prev }));
      })
      .catch((err) => {
        console.warn('Could not load earlier AI conversations:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const modeMessages = useMemo(
    () => messages.filter((m) => m.coachMode === coachMode),
    [messages, coachMode]
  );

  const modeCounts = useMemo(() => {
    const counts: Record<CoachMode, number> = {
      planner: 0,
      study: 0,
      finance: 0,
      wellness: 0,
      habit: 0,
      growth: 0,
    };
    messages.forEach((m) => {
      if (counts[m.coachMode] !== undefined) {
        counts[m.coachMode] += 1;
      }
    });
    return counts;
  }, [messages]);

  // Auto-scroll to newest message or error bubble
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [modeMessages.length, sending, failedAttempt, coachMode]);

  // Dismiss sidebar on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Build strict non-secret workspace snapshot (Secret Diary & private notes are NEVER included)
  const buildSafeWorkspaceContext = () => {
    const tz = profile?.timezone || 'UTC';
    const past14 = new Set(getPastDateKeys(tz, 14));

    const monthExpenses = expenses.filter((e) => e.dateKey.startsWith(currentMonthKey));
    const spentMonth = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const spentToday = expenses
      .filter((e) => e.dateKey === todayKey)
      .reduce((sum, e) => sum + e.amount, 0);

    const catTotals = new Map<string, number>();
    monthExpenses.forEach((e) => {
      catTotals.set(e.category, (catTotals.get(e.category) || 0) + e.amount);
    });
    const expenseCategories = Array.from(catTotals.entries())
      .map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    const todayClasses = timetable
      .filter((s) => s.dayOfWeek === todayDow)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((s) => ({
        subjectName: s.subjectName,
        startTime: s.startTime,
        endTime: s.endTime,
      }));

    const subjectSummaries = subjects.slice(0, 15).map((sub) => {
      const stats = computeAttendanceStats(sub.attendedCount, sub.bunkedCount, sub.targetPercentage);
      return {
        name: sub.name,
        attended: sub.attendedCount,
        bunked: sub.bunkedCount,
        targetPct: sub.targetPercentage,
        currentPct: Math.round(stats.currentPct * 10) / 10,
        safeToBunk: stats.safeToBunk,
        neededToRecover: stats.neededToRecover,
      };
    });

    const habitSummaries = habits.slice(0, 15).map((h) => {
      const doneIn14 = habitLogs.filter(
        (l) => l.habitId === h.id && l.completed && past14.has(l.dateKey)
      ).length;
      const doneToday = habitLogs.some(
        (l) => l.habitId === h.id && l.dateKey === todayKey && l.completed
      );
      return {
        title: h.title,
        cadence: h.cadence,
        streak: h.streak,
        doneToday: doneToday || h.completedToday,
        rate14dPct: Math.round((doneIn14 / 14) * 100),
      };
    });

    const totalAttended = subjects.reduce((sum, s) => sum + s.attendedCount, 0);
    const totalConducted = subjects.reduce((sum, s) => sum + s.attendedCount + s.bunkedCount, 0);
    const overallAttendancePct =
      totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 1000) / 10 : null;

    const medsScheduledToday = medications.reduce((sum, m) => sum + m.schedule.length, 0);
    const medsTakenToday = medicationLogs.filter(
      (l) => l.dateKey === todayKey && l.status === 'taken'
    ).length;
    const medsPendingToday = Math.max(0, medsScheduledToday - medsTakenToday);
    const lowStockMeds = medications
      .filter((m) => m.remainingPills <= m.lowStockThreshold)
      .map((m) => `${m.name} (${m.remainingPills} left)`);

    const upcomingEvents = events
      .filter((ev) => ev.dateKey >= todayKey)
      .slice(0, 10)
      .map((ev) => ({
        title: ev.title,
        dateKey: ev.dateKey,
        startTime: ev.startTime,
        endTime: ev.endTime,
      }));

    return {
      todayKey,
      timezone: tz,
      displayName: profile?.displayName || 'Explorer',
      currency: profile?.currency || 'USD',
      monthlyBudget: profile?.monthlyBudget ?? 0,
      spentMonth: Math.round(spentMonth * 100) / 100,
      spentToday: Math.round(spentToday * 100) / 100,
      attendanceTarget: profile?.attendanceTarget ?? 75,
      overallAttendancePct,
      nextExamName: profile?.nextExamName || '',
      nextExamDate: profile?.nextExamDate || '',
      lifeXp: profile?.lifeXp ?? 0,
      tasks: tasks.slice(0, 20).map((t) => ({
        title: t.title,
        priority: t.priority,
        completed: t.completed,
        dueDate: t.dueDate,
      })),
      goals: goals.slice(0, 15).map((g) => ({
        title: g.title,
        lifeArea: g.lifeArea,
        progress: g.progress,
        status: g.status,
        targetDate: g.targetDate || '',
      })),
      habits: habitSummaries,
      subjects: subjectSummaries,
      todayClasses,
      expenseCategories,
      wellnessSummary: {
        waterGlasses: todayWellness.waterGlasses,
        waterTarget: todayWellness.waterTarget,
        sleepHours: todayWellness.sleepHours,
        mood: todayWellness.mood,
        medsScheduledToday,
        medsTakenToday,
        medsPendingToday,
        lowStockMeds,
      },
      upcomingEvents,
    };
  };

  const handleSend = async (overrideText?: string, isRetry = false) => {
    const uid = user?.uid;
    const text = (overrideText ?? inputText).trim();
    if (!uid || !text || sending) return;

    playThemeTapSound();
    setErrorMsg(null);
    setFailedAttempt(null);
    setConfirmClear(false);
    if (!overrideText && !isRetry) setInputText('');
    setSending(true);

    // Build history before appending this turn (avoid duplicating the retried user prompt)
    const recentHistory = (
      isRetry && modeMessages.length > 0 && modeMessages[modeMessages.length - 1].role === 'user'
        ? modeMessages.slice(0, -1)
        : modeMessages
    )
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    if (!isRetry) {
      const userMsgId = generateSafeId('aimsg');
      const nowTs = Timestamp.now();
      const optimisticUserMsg: AiConversationMessage = {
        id: userMsgId,
        uid,
        coachMode,
        companionId: companion.id,
        universeId: theme.id,
        role: 'user',
        content: text,
        disclaimer: '',
        proposedActions: [],
        proposalStatus: 'none',
        followUpPrompts: [],
        createdAt: nowTs,
        updatedAt: nowTs,
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);

      // Persist user message to Firestore without blocking Gemini if Firestore has a transient error
      void saveAiConversationMessage(uid, {
        id: userMsgId,
        coachMode,
        companionId: companion.id,
        universeId: theme.id,
        role: 'user',
        content: text,
      }).catch((persistErr) => {
        console.warn('Could not persist user chat message to Firestore:', persistErr);
      });
    }

    try {
      // Call server-side Gemini endpoint with recent mode history + safe non-secret snapshot
      const replyData = await requestCompanionReply({
        message: text,
        coachMode,
        companion: {
          name: companion.name,
          role: companion.role,
          universeName: theme.name,
          vocabularyHint: `${theme.vocabulary.tasks}, ${theme.vocabulary.goals}, ${theme.vocabulary.habits}, ${theme.vocabulary.keywords.join(', ')}`,
        },
        history: recentHistory,
        context: buildSafeWorkspaceContext(),
      });

      const assistantMsgId = generateSafeId('aimsg');
      const assistantTs = Timestamp.now();
      const proposalStatus = replyData.proposedActions.length > 0 ? 'pending' : 'none';

      const assistantMsg: AiConversationMessage = {
        id: assistantMsgId,
        uid,
        coachMode,
        companionId: companion.id,
        universeId: theme.id,
        role: 'assistant',
        content: replyData.reply,
        disclaimer: replyData.disclaimer,
        proposedActions: replyData.proposedActions,
        proposalStatus,
        followUpPrompts: replyData.followUpPrompts,
        createdAt: assistantTs,
        updatedAt: assistantTs,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      if (assistantMsg.proposedActions.length > 0) {
        const checkedMap: Record<string, boolean> = {};
        assistantMsg.proposedActions.forEach((a) => {
          checkedMap[a.id] = true;
        });
        setSelectedActionIds((prev) => ({ ...prev, [assistantMsg.id]: checkedMap }));
      }

      // Persist assistant reply to Firestore (never blocks rendering the reply)
      void saveAiConversationMessage(uid, {
        id: assistantMsgId,
        coachMode,
        companionId: companion.id,
        universeId: theme.id,
        role: 'assistant',
        content: replyData.reply,
        disclaimer: replyData.disclaimer,
        proposedActions: replyData.proposedActions,
        proposalStatus,
        followUpPrompts: replyData.followUpPrompts,
      }).catch((persistErr) => {
        console.warn('Could not persist assistant reply to Firestore:', persistErr);
      });
    } catch (err) {
      const isMissingKey =
        err instanceof MissingGeminiKeyError ||
        (err instanceof Error &&
          (err.message.toLowerCase().includes('api key') ||
            err.message.toLowerCase().includes('unlock live ai chat')));
      const msg = isMissingKey
        ? 'Add your free Gemini API key in Settings to unlock live AI chat!'
        : err instanceof Error && err.message
          ? err.message
          : 'Something went wrong reaching your AI companion.';
      setFailedAttempt({
        coachMode,
        messageText: text,
        error: msg,
        isMissingKey,
      });
    } finally {
      setSending(false);
    }
  };

  const toggleActionSelection = (messageId: string, actionId: string) => {
    setSelectedActionIds((prev) => {
      const current = prev[messageId] || {};
      const nextVal = current[actionId] === false ? true : false;
      return {
        ...prev,
        [messageId]: {
          ...current,
          [actionId]: nextVal,
        },
      };
    });
  };

  const handleConfirmProposal = async (msg: AiConversationMessage) => {
    const uid = user?.uid;
    if (!uid || msg.proposalStatus !== 'pending' || applyingMsgId) return;

    const map = selectedActionIds[msg.id] || {};
    const chosen = msg.proposedActions.filter((a) => map[a.id] !== false);
    if (chosen.length === 0) return;

    playThemeTapSound();
    setApplyingMsgId(msg.id);
    setErrorMsg(null);

    try {
      let tasksCreated = 0;
      let eventsCreated = 0;
      let goalsCreated = 0;

      for (const action of chosen) {
        if (action.kind === 'task') {
          await addTask({
            title: action.title,
            priority: action.priority,
            dueDate: action.date || todayKey,
            lifeArea: action.lifeArea || 'Personal',
          });
          tasksCreated += 1;
        } else if (action.kind === 'event') {
          await addEvent({
            title: action.title,
            dateKey: action.date || todayKey,
            startTime: action.startTime || '16:00',
            endTime: action.endTime || '17:00',
            lifeArea: action.lifeArea || 'Schedule',
            notes: action.details || '',
          });
          eventsCreated += 1;
        } else if (action.kind === 'goal') {
          await addGoal({
            title: action.title,
            lifeArea: action.lifeArea || 'Personal',
            targetDate: action.date || undefined,
          });
          goalsCreated += 1;
        }
      }

      await updateAiProposalStatus(uid, msg.id, 'applied');
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, proposalStatus: 'applied' } : m))
      );

      const parts: string[] = [];
      if (tasksCreated > 0) parts.push(`${tasksCreated} task${tasksCreated === 1 ? '' : 's'}`);
      if (eventsCreated > 0) parts.push(`${eventsCreated} event${eventsCreated === 1 ? '' : 's'}`);
      if (goalsCreated > 0) parts.push(`${goalsCreated} goal${goalsCreated === 1 ? '' : 's'}`);
      triggerWow('Plan Confirmed!');
      notify('Changes confirmed & saved', `Added ${parts.join(', ')} to your workspace.`, 'success');
    } catch (err) {
      const msgText = err instanceof Error ? err.message : 'Failed to save proposed changes.';
      setErrorMsg(msgText);
      notify('Save failed', msgText, 'warning');
    } finally {
      setApplyingMsgId(null);
    }
  };

  const handleDismissProposal = async (msg: AiConversationMessage) => {
    const uid = user?.uid;
    if (!uid || msg.proposalStatus !== 'pending' || applyingMsgId) return;

    playThemeTapSound();
    setApplyingMsgId(msg.id);
    try {
      await updateAiProposalStatus(uid, msg.id, 'dismissed');
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, proposalStatus: 'dismissed' } : m))
      );
      notify('Proposal dismissed', 'No changes were written to your workspace.', 'info');
    } catch (err) {
      console.error('Dismiss proposal failed:', err);
    } finally {
      setApplyingMsgId(null);
    }
  };

  const handleClearModeHistory = async () => {
    const uid = user?.uid;
    if (!uid || clearing) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setClearing(true);
    try {
      await clearAiConversations(uid, coachMode);
      setMessages((prev) => prev.filter((m) => m.coachMode !== coachMode));
      setConfirmClear(false);
      notify('Thread cleared', `Cleared ${activeCoach.label} conversation history.`, 'info');
    } catch (err) {
      console.error('Failed to clear history:', err);
      setErrorMsg('Unable to clear conversation history right now.');
    } finally {
      setClearing(false);
    }
  };

  const handleArchetypeSwitch = (id: string) => {
    playThemeTapSound();
    setCompanionArchetype(id);
    onSelectArchetype?.(id);
  };

  const renderActionKindIcon = (kind: ProposedAiAction['kind']) => {
    if (kind === 'event') return <Calendar className="w-3.5 h-3.5 shrink-0" />;
    if (kind === 'goal') return <Target className="w-3.5 h-3.5 shrink-0" />;
    return <CheckSquare className="w-3.5 h-3.5 shrink-0" />;
  };

  const drawerThemeClass =
    theme.id === 'retro-arcade'
      ? 'era-card-retro-3d'
      : theme.id === 'comic-heroes'
        ? 'era-card-comic-ink'
        : theme.id === 'alpine-chalet'
          ? 'era-card-chalet-slate'
          : theme.id === 'vinyl-shop'
            ? 'era-card-vinyl-sleeve'
            : theme.id === 'storybook-treehouse'
              ? 'era-card-wooden-sign'
              : theme.id === 'parisian-bakery'
                ? 'era-card-bakery-menu'
                : theme.id === 'cat-mouse-chase'
                  ? 'era-card-vintage-cel'
                  : '';

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Dismissible Backdrop Blur Overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] pointer-events-auto"
      />

      {/* Unified Fixed Sliding Right-Hand AI Companion Sidebar */}
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        aria-label={`${companion.name} AI Companion Sidebar`}
        className={`fixed right-0 top-0 bottom-0 z-50 w-[400px] max-w-[90vw] flex flex-col overflow-hidden pointer-events-auto ${drawerThemeClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          color: 'var(--era-text-primary)',
          borderLeft: '2px solid var(--era-border-strong)',
          borderTop: 'none',
          borderRight: 'none',
          borderBottom: 'none',
          borderRadius: 0,
          boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.28)',
        }}
      >
      {/* Top Companion Header */}
      <div
        className="px-4 py-3 border-b shrink-0"
        style={{
          borderColor: 'var(--era-border)',
          backgroundColor: 'var(--era-surface-alt)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <CompanionAvatar companionId={companion.id} size={38} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold truncate">{companion.name}</p>
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                  }}
                >
                  AI
                </span>
              </div>
              <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                {companion.role} · {theme.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {modeMessages.length > 0 && (
              <button
                type="button"
                onClick={handleClearModeHistory}
                disabled={clearing}
                className="px-2 py-1.5 text-[11px] font-medium inline-flex items-center gap-1 transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: confirmClear ? 'var(--era-danger)' : 'var(--era-surface)',
                  color: confirmClear ? '#ffffff' : 'var(--era-text-muted)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
                title={
                  confirmClear
                    ? 'Click again to permanently clear this coach thread'
                    : 'Clear this coach thread'
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmClear ? (clearing ? '...' : 'Confirm') : null}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenThemeSwitcher();
              }}
              aria-label="Switch universe theme"
              title="Switch universe theme"
              className="p-1.5 transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-secondary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Companion drawer"
              className="p-1.5 transition-opacity hover:opacity-80"
              style={{ color: 'var(--era-text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Selectable Archetypes (Comic Heroes & Cat & Mouse Chase) */}
        {theme.companions.length > 1 && (
          <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium mr-1" style={{ color: 'var(--era-text-muted)' }}>
              Voice:
            </span>
            {theme.companions.map((arch) => {
              const selected = arch.id === companion.id;
              return (
                <button
                  key={arch.id}
                  type="button"
                  onClick={() => handleArchetypeSwitch(arch.id)}
                  className="px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: selected ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: selected ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {arch.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 6 Specialist Coach Mode Selector */}
      <div className="px-3 py-2.5 border-b shrink-0" style={{ borderColor: 'var(--era-border)' }}>
        <div className="grid grid-cols-3 gap-1.5">
          {COACH_MODES.map((mode) => {
            const Icon = COACH_ICONS[mode.id];
            const active = mode.id === coachMode;
            const count = modeCounts[mode.id];
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setCoachMode(mode.id);
                  setConfirmClear(false);
                  setErrorMsg(null);
                }}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-semibold transition-all whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                  color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                  border: active
                    ? '1px solid transparent'
                    : '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{mode.shortLabel}</span>
                {count > 0 && !active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--era-accent)' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Coach Context & Privacy Line */}
        <div className="mt-2 flex items-start justify-between gap-2 text-[11px] leading-snug">
          <p style={{ color: 'var(--era-text-secondary)' }}>{activeCoach.tagline}</p>
        </div>
        <div className="mt-1.5 flex items-center flex-wrap gap-2 text-[10px]">
          <span
            className="inline-flex items-center gap-1 font-medium"
            style={{ color: 'var(--era-text-muted)' }}
          >
            <Lock className="w-3 h-3 shrink-0" />
            Secret Diary excluded
          </span>
          {activeCoach.safetyNote && (
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: 'var(--era-warning)' }}
            >
              <ShieldAlert className="w-3 h-3 shrink-0" />
              {activeCoach.safetyNote}
            </span>
          )}
        </div>
      </div>

      {/* Conversation Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3"
        style={{ backgroundColor: 'var(--era-bg)' }}
      >
        {loadingHistory ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 py-10">
            <Loader2
              className="w-5 h-5 animate-spin"
              style={{ color: 'var(--era-accent)' }}
            />
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Loading your {activeCoach.label} conversation...
            </p>
          </div>
        ) : modeMessages.length === 0 ? (
          <div className="space-y-3 py-2">
            <div
              className="p-3.5"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <CompanionAvatar companionId={companion.id} size={24} />
                <span className="text-xs font-bold">
                  {companion.name} · {activeCoach.label}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                {companion.greeting} I can review your real {theme.vocabulary.tasks.toLowerCase()},{' '}
                {theme.vocabulary.habits.toLowerCase()}, timetable, budget, or wellness check-ins —
                and any new tasks, schedule blocks, or goals will always appear in a preview card
                for your confirmation first.
              </p>
            </div>

            <div className="space-y-1.5">
              <p
                className="text-[11px] font-semibold uppercase tracking-wide px-0.5"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Try asking {companion.name}
              </p>
              {activeCoach.starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSend(prompt)}
                  className="w-full text-left px-3 py-2 text-xs leading-snug transition-transform hover:translate-x-0.5"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          modeMessages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLatest = idx === modeMessages.length - 1;
            const actionMap = selectedActionIds[msg.id] || {};
            const selectedCount = msg.proposedActions.filter(
              (a) => actionMap[a.id] !== false
            ).length;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className="max-w-[90%] px-3.5 py-2.5 text-xs leading-relaxed"
                  style={
                    isUser
                      ? {
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                          borderRadius: 'var(--era-radius-card)',
                        }
                      : {
                          backgroundColor: 'var(--era-surface)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-card)',
                        }
                  }
                >
                  {!isUser && (
                    <div className="flex items-center gap-1.5 mb-1">
                      <CompanionAvatar companionId={msg.companionId || companion.id} size={18} />
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {companion.name}
                      </span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>

                  {/* Explicit Safety / Medical Disclaimer Banner */}
                  {!isUser && msg.disclaimer && (
                    <div
                      className="mt-2.5 p-2 text-[11px] leading-snug flex items-start gap-1.5"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-secondary)',
                        borderLeft: '3px solid var(--era-warning)',
                        borderRadius: '6px',
                      }}
                    >
                      <ShieldAlert
                        className="w-3.5 h-3.5 shrink-0 mt-0.5"
                        style={{ color: 'var(--era-warning)' }}
                      />
                      <span>{msg.disclaimer}</span>
                    </div>
                  )}
                </div>

                {/* Structured Proposed Changes Preview Card (Mandatory Confirmation Before Firestore Write) */}
                {!isUser && msg.proposedActions.length > 0 && (
                  <div
                    className="mt-2 w-full max-w-[95%] p-3"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: '1.5px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <Sparkles
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--era-accent)' }}
                        />
                        <span className="text-xs font-bold">
                          Proposed Changes ({msg.proposedActions.length})
                        </span>
                      </div>
                      {msg.proposalStatus === 'pending' && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            color: 'var(--era-warning)',
                          }}
                        >
                          Review Required
                        </span>
                      )}
                      {msg.proposalStatus === 'applied' && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-semibold"
                          style={{ color: 'var(--era-success)' }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Saved
                        </span>
                      )}
                      {msg.proposalStatus === 'dismissed' && (
                        <span
                          className="text-[10px] font-medium"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          Dismissed
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {msg.proposedActions.map((act) => {
                        const checked = actionMap[act.id] !== false;
                        const isPending = msg.proposalStatus === 'pending';
                        return (
                          <label
                            key={act.id}
                            className={`flex items-start gap-2 p-2 text-xs transition-opacity ${
                              isPending ? 'cursor-pointer' : 'opacity-85'
                            }`}
                            style={{
                              backgroundColor: 'var(--era-surface-alt)',
                              border: '1px solid var(--era-border)',
                              borderRadius: 'var(--era-radius-button)',
                            }}
                          >
                            {isPending && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleActionSelection(msg.id, act.id)}
                                className="mt-0.5 accent-current shrink-0"
                                style={{ color: 'var(--era-accent)' }}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded"
                                  style={{
                                    backgroundColor: 'var(--era-surface)',
                                    color: 'var(--era-accent)',
                                  }}
                                >
                                  {renderActionKindIcon(act.kind)}
                                  {act.kind}
                                </span>
                                <span className="font-semibold break-words">{act.title}</span>
                              </div>
                              <div
                                className="mt-1 flex items-center flex-wrap gap-2 text-[10px]"
                                style={{ color: 'var(--era-text-muted)' }}
                              >
                                {act.kind === 'task' && (
                                  <span className="capitalize">Priority: {act.priority}</span>
                                )}
                                {act.date && <span>Date: {act.date}</span>}
                                {act.kind === 'event' && act.startTime && (
                                  <span>
                                    {act.startTime}
                                    {act.endTime ? `–${act.endTime}` : ''}
                                  </span>
                                )}
                                {act.lifeArea && <span>{act.lifeArea}</span>}
                              </div>
                              {act.details && (
                                <p
                                  className="mt-1 text-[11px] leading-snug"
                                  style={{ color: 'var(--era-text-secondary)' }}
                                >
                                  {act.details}
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {msg.proposalStatus === 'pending' && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={selectedCount === 0 || applyingMsgId === msg.id}
                          onClick={() => void handleConfirmProposal(msg)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--era-accent)',
                            color: 'var(--era-accent-text)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          {applyingMsgId === msg.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Confirm & Save ({selectedCount})
                        </button>
                        <button
                          type="button"
                          disabled={applyingMsgId === msg.id}
                          onClick={() => void handleDismissProposal(msg)}
                          className="px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            color: 'var(--era-text-secondary)',
                            border: '1px solid var(--era-border)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Quick Follow-Up Suggestions on Latest Assistant Turn */}
                {!isUser && isLatest && !sending && msg.followUpPrompts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.followUpPrompts.map((fp) => (
                      <button
                        key={fp}
                        type="button"
                        onClick={() => void handleSend(fp)}
                        className="px-2.5 py-1 text-[11px] font-medium text-left transition-opacity hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          color: 'var(--era-text-secondary)',
                          border: '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        {fp}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start">
            <div
              className="px-3.5 py-2.5 text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-secondary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--era-accent)' }} />
              <span>{companion.name} is thinking...</span>
            </div>
          </div>
        )}

        {/* Readable API Error Chat Bubble with Retry Button */}
        {failedAttempt && failedAttempt.coachMode === coachMode && !sending && (
          <div className="flex flex-col items-start">
            <div
              role="alert"
              className="max-w-[92%] px-3.5 py-3 text-xs leading-relaxed space-y-2.5"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1.5px solid var(--era-danger)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CompanionAvatar companionId={companion.id} size={18} />
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--era-danger)' }} />
                  <span className="text-[11px] font-bold" style={{ color: 'var(--era-danger)' }}>
                    {companion.name} couldn&apos;t reply
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFailedAttempt(null)}
                  aria-label="Dismiss error bubble"
                  className="opacity-70 hover:opacity-100"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="whitespace-pre-wrap break-words" style={{ color: 'var(--era-text-secondary)' }}>
                {failedAttempt.error}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {failedAttempt.isMissingKey && onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      onClose();
                      onOpenSettings();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Open Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSend(failedAttempt.messageText, true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor:
                      failedAttempt.isMissingKey && onOpenSettings
                        ? 'var(--era-surface-alt)'
                        : 'var(--era-accent)',
                    color:
                      failedAttempt.isMissingKey && onOpenSettings
                        ? 'var(--era-text-primary)'
                        : 'var(--era-accent-text)',
                    border:
                      failedAttempt.isMissingKey && onOpenSettings
                        ? '1px solid var(--era-border-strong)'
                        : 'none',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            className="p-2.5 text-xs flex items-start justify-between gap-2"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-danger)',
              border: '1px solid var(--era-danger)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="shrink-0 opacity-80 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Composer Footer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 border-t shrink-0"
        style={{
          borderColor: 'var(--era-border)',
          backgroundColor: 'var(--era-surface)',
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`Ask ${companion.name} (${activeCoach.shortLabel}) or paste a brain dump...`}
            maxLength={1800}
            className="flex-1 resize-none px-3 py-2 text-xs leading-snug focus:outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-button)',
            }}
          />
          <button
            type="submit"
            disabled={!inputText.trim() || sending}
            aria-label="Send message to AI Companion"
            className="p-2.5 shrink-0 transition-opacity hover:opacity-90 disabled:opacity-45"
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
      </motion.aside>
    </div>
  );
};
