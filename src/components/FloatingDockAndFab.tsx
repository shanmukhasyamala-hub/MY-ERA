import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckSquare,
  Compass,
  GraduationCap,
  LayoutGrid,
  Pill,
  Plus,
  Sparkles,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import type { WorkspaceView } from '../types';

interface FloatingDockAndFabProps {
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  onOpenCompanion: () => void;
}

type QuickTab = 'task' | 'expense' | 'class' | 'med';

const JOURNEY_VIEWS: WorkspaceView[] = [
  'day',
  'journey',
  'tasks',
  'education',
  'wellness',
  'habits',
  'projects',
  'goals',
  'memories',
];
const CATEGORIES = ['Food', 'Transport', 'Study', 'Health', 'Fun', 'Other'];

export const FloatingDockAndFab: React.FC<FloatingDockAndFabProps> = ({
  activeView,
  onNavigate,
  onOpenCompanion,
}) => {
  const { theme, playThemeTapSound } = useTheme();
  const {
    todayKey,
    todayDow,
    subjects,
    timetable,
    medications,
    addTask,
    addExpense,
    markAttendance,
    markMedicationDose,
  } = useDailyData();

  const [fabOpen, setFabOpen] = useState(false);
  const [tab, setTab] = useState<QuickTab>('task');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!fabOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFabOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fabOpen]);

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('high');

  // Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('Food');

  // Class form
  const [selectedSubjectId, setSelectedSubjectId] = useState('');

  // Med form
  const [selectedMedKey, setSelectedMedKey] = useState('');

  const isJourneyActive = JOURNEY_VIEWS.includes(activeView);

  const todaySlots = timetable.filter((s) => s.dayOfWeek === todayDow);
  const medSlots = medications.flatMap((m) =>
    m.schedule.map((slot) => ({
      key: `${m.id}::${slot}`,
      med: m,
      slot,
    }))
  );

  const handleQuickTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || busy) return;
    setBusy(true);
    try {
      await addTask({ title: taskTitle.trim(), priority: taskPriority, dueDate: todayKey });
      setTaskTitle('');
      setFabOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(expAmount);
    if (!expTitle.trim() || Number.isNaN(num) || num <= 0 || busy) return;
    setBusy(true);
    try {
      await addExpense({ title: expTitle.trim(), amount: num, category: expCategory });
      setExpTitle('');
      setExpAmount('');
      setFabOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickClass = async (status: 'attended' | 'bunked' | 'cancelled') => {
    const subj = subjects.find((s) => s.id === (selectedSubjectId || subjects[0]?.id));
    if (!subj || busy) return;
    setBusy(true);
    try {
      const matchedSlot = todaySlots.find((sl) => sl.subjectId === subj.id);
      await markAttendance(subj, status, matchedSlot?.id || 'adhoc');
      setFabOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickMed = async (status: 'taken' | 'skipped') => {
    const picked = medSlots.find((m) => m.key === (selectedMedKey || medSlots[0]?.key));
    if (!picked || busy) return;
    setBusy(true);
    try {
      await markMedicationDose(picked.med, picked.slot, status);
      setFabOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const dockItems = [
    {
      id: 'home',
      label: 'Home Deck',
      icon: LayoutGrid,
      active: activeView === 'overview',
      onClick: () => onNavigate('overview'),
    },
    {
      id: 'journey',
      label: 'Journey',
      icon: Compass,
      active: isJourneyActive && activeView !== 'education',
      onClick: () => onNavigate(isJourneyActive && activeView !== 'education' ? activeView : 'journey'),
    },
    {
      id: 'money',
      label: 'Money',
      icon: Wallet,
      active: activeView === 'money',
      onClick: () => onNavigate('money'),
    },
    {
      id: 'education',
      label: 'Education',
      icon: GraduationCap,
      active: activeView === 'education',
      onClick: () => onNavigate('education'),
    },
    {
      id: 'diary',
      label: 'Secret Diary',
      icon: BookOpen,
      active: activeView === 'diary',
      onClick: () => onNavigate('diary'),
    },
    {
      id: 'companion',
      label: 'AI Companion',
      icon: Sparkles,
      active: false,
      onClick: onOpenCompanion,
    },
    {
      id: 'badges',
      label: 'Badges',
      icon: Trophy,
      active: activeView === 'rewards',
      onClick: () => onNavigate('rewards'),
    },
  ];

  const isSharpDock = theme.id === 'retro-arcade' || theme.id === 'comic-heroes';

  return (
    <>
      {/* Single Floating Themed Bottom Dock (Mobile & Tablet only) */}
      <nav
        aria-label="Primary bottom dock"
        className="lg:hidden fixed bottom-3.5 left-1/2 -translate-x-1/2 z-40 px-2 py-1.5 flex items-center gap-1 max-w-[95vw] overflow-x-auto"
        style={{
          backgroundColor: 'var(--era-dock-bg)',
          border: theme.id === 'comic-heroes' ? '3px solid var(--era-dock-border)' : '2px solid var(--era-dock-border)',
          borderRadius: isSharpDock ? '8px' : '9999px',
          boxShadow:
            theme.id === 'comic-heroes'
              ? '4px 4px 0px #0f172a'
              : '0 14px 36px rgba(0, 0, 0, 0.34)',
        }}
      >
        {dockItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-current={item.active ? 'page' : undefined}
              onClick={() => {
                playThemeTapSound();
                item.onClick();
              }}
              className="flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[38px] px-2.5 md:px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap"
              style={{
                backgroundColor: item.active ? 'var(--era-accent)' : 'transparent',
                color: item.active ? 'var(--era-accent-text)' : 'var(--era-dock-text)',
                borderRadius: isSharpDock ? '5px' : '9999px',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Universal Quick-Add "+" Floating Action Button */}
      <button
        type="button"
        onClick={() => {
          playThemeTapSound();
          setFabOpen(true);
        }}
        aria-label="Universal Quick Add"
        title="Quick Add task, expense, class attendance, or medication"
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 w-13 h-13 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
        style={{
          backgroundColor: 'var(--era-accent)',
          color: 'var(--era-accent-text)',
          borderRadius: '9999px',
          boxShadow: '0 12px 28px rgba(0, 0, 0, 0.3)',
          border: '2px solid var(--era-surface)',
        }}
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Quick-Add Universal Modal */}
      <AnimatePresence>
        {fabOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Universal Quick Add"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFabOpen(false)}
              className="absolute inset-0 bg-black/60"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="relative w-full max-w-md p-5 space-y-4"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-card)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold era-display">Quick Add</h2>
                <button
                  type="button"
                  onClick={() => setFabOpen(false)}
                  aria-label="Close Quick Add"
                  className="p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 4 Quick Action Tabs */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'task', label: 'Task', icon: CheckSquare },
                    { id: 'expense', label: 'Expense', icon: Wallet },
                    { id: 'class', label: 'Class', icon: GraduationCap },
                    { id: 'med', label: 'Med', icon: Pill },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        setTab(t.id);
                      }}
                      className="flex flex-col items-center gap-1 py-2 px-2 text-[11px] font-semibold"
                      style={{
                        backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {tab === 'task' && (
                <form onSubmit={handleQuickTask} className="space-y-3">
                  <input
                    type="text"
                    required
                    maxLength={140}
                    autoFocus
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder={`New ${theme.vocabulary.tasks.toLowerCase()} item...`}
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {(['high', 'medium', 'low'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setTaskPriority(p)}
                          className="px-3 py-1.5 text-xs font-semibold capitalize"
                          style={{
                            backgroundColor:
                              taskPriority === p ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                            color:
                              taskPriority === p
                                ? 'var(--era-accent-text)'
                                : 'var(--era-text-secondary)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !taskTitle.trim()}
                      className="px-4 py-2 text-xs font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      Add Task
                    </button>
                  </div>
                </form>
              )}

              {tab === 'expense' && (
                <form onSubmit={handleQuickExpense} className="space-y-3">
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="What did you spend on?"
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="Amount"
                      className="px-3.5 py-2.5 text-sm era-mono tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value)}
                      className="px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy || !expTitle.trim() || !expAmount}
                      className="px-4 py-2 text-xs font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--era-accent)',
                        color: 'var(--era-accent-text)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      Log Expense
                    </button>
                  </div>
                </form>
              )}

              {tab === 'class' && (
                <div className="space-y-3">
                  {subjects.length === 0 ? (
                    <div className="text-center py-4 space-y-2">
                      <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                        Add a subject or upload your timetable first to log attendance.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFabOpen(false);
                          onNavigate('education');
                        }}
                        className="px-4 py-2 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        Open Timetable Tracker
                      </button>
                    </div>
                  ) : (
                    <>
                      <select
                        value={selectedSubjectId || subjects[0].id}
                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.attendedCount}/{s.attendedCount + s.bunkedCount})
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickClass('attended')}
                          className="py-2.5 text-xs font-bold text-white"
                          style={{
                            backgroundColor: 'var(--era-success)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Attended
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickClass('bunked')}
                          className="py-2.5 text-xs font-bold text-white"
                          style={{
                            backgroundColor: 'var(--era-danger)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Bunked
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickClass('cancelled')}
                          className="py-2.5 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Cancelled
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === 'med' && (
                <div className="space-y-3">
                  {medSlots.length === 0 ? (
                    <div className="text-center py-4 space-y-2">
                      <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                        No medications added yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFabOpen(false);
                          onNavigate('wellness');
                        }}
                        className="px-4 py-2 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        Open Medication Tracker
                      </button>
                    </div>
                  ) : (
                    <>
                      <select
                        value={selectedMedKey || medSlots[0].key}
                        onChange={(e) => setSelectedMedKey(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        {medSlots.map((item) => (
                          <option key={item.key} value={item.key}>
                            {item.med.name} ({item.slot}) · {item.med.dosage}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickMed('taken')}
                          className="py-2.5 text-xs font-bold text-white"
                          style={{
                            backgroundColor: 'var(--era-success)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Mark Taken
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQuickMed('skipped')}
                          className="py-2.5 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--era-warning)',
                            color: '#111827',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          Mark Skipped
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
