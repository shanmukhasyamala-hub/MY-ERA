import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Camera,
  CheckSquare,
  Command,
  CornerDownLeft,
  Flame,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  Home,
  Palette,
  Pill,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { useFinanceData } from '../hooks/useFinanceData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import type { AttendanceStatus, UniverseId, WorkspaceView } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  currentView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  onOpenWeeklyDigest: () => void;
  onOpenCompanion: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Quick Action' | 'Navigation' | 'Themes' | 'Search Results';
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ReactNode;
  run: () => Promise<void> | void;
}

function inferExpenseCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(tea|chai|coffee|cafe|lunch|dinner|breakfast|snack|food|pizza|burger|biryani|meal|grocer|maggi|canteen|mess|drink|juice|bakery)/.test(lower)) {
    return 'Food';
  }
  if (/(uber|ola|auto|cab|bus|metro|train|flight|petrol|fuel|taxi|ticket|travel|commute|rapido)/.test(lower)) {
    return 'Travel';
  }
  if (/(book|course|tuition|exam|fee|notes|stationery|pen|notebook|study|print|xerox|lab)/.test(lower)) {
    return 'Study';
  }
  if (/(netflix|spotify|prime|youtube|icloud|chatgpt|subscription|sub|plan|gym|membership)/.test(lower)) {
    return 'Subscriptions';
  }
  if (/(shirt|shoes|clothes|amazon|flipkart|myntra|shop|gift|bag|gadget|headphones|earphone)/.test(lower)) {
    return 'Shopping';
  }
  if (/(rent|wifi|internet|electric|water|bill|recharge|mobile|phone|broadband|gas)/.test(lower)) {
    return 'Bills';
  }
  return 'Other';
}

function inferIncomeCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(salary|paycheck|wage|internship)/.test(lower)) return 'Salary';
  if (/(stipend|allowance|pocket|parents|scholarship)/.test(lower)) return 'Allowance';
  if (/(freelance|gig|client|project|bounty)/.test(lower)) return 'Freelance';
  return 'Other';
}

function formatQuickMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount)}`;
  }
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  currentView,
  onNavigate,
  onOpenWeeklyDigest,
  onOpenCompanion,
}) => {
  const { profile, goals, habits, switchUniverseAndPersist } = useAuth();
  const { theme, companion, playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    tasks,
    subjects,
    medications,
    medicationLogs,
    notes,
    events,
    addTask,
    markAttendance,
    markMedicationDose,
  } = useDailyData();
  const { unifiedTransactions, addTransaction } = useFinanceData();
  const { projects, memories } = usePhase4Data();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currency = profile?.currency || 'INR';

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setExecutingId(null);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
    }
  }, [open]);

  const navigateWithUndo = (nextView: WorkspaceView, label: string) => {
    const prevView = currentView;
    onNavigate(nextView);
    if (prevView !== nextView) {
      notify(`Jumped to ${label}`, undefined, 'info', {
        label: 'Undo',
        onUndo: () => onNavigate(prevView),
      });
    }
  };

  const switchThemeWithUndo = async (nextId: UniverseId, nextName: string, nextCompanionId: string) => {
    const prevId = theme.id;
    const prevCompanionId = companion.id;
    await switchUniverseAndPersist(nextId, nextCompanionId);
    if (prevId !== nextId) {
      notify(`Switched to ${nextName}`, 'All your data remains safely synced.', 'success', {
        label: 'Undo',
        onUndo: async () => {
          await switchUniverseAndPersist(prevId, prevCompanionId);
        },
      });
    }
  };

  const pendingMedSlots = useMemo(() => {
    const rows: Array<{ med: (typeof medications)[number]; slotLabel: string }> = [];
    for (const med of medications) {
      if (med.startDate && todayKey < med.startDate) continue;
      if (med.endDate && todayKey > med.endDate) continue;
      for (const slotLabel of med.schedule) {
        const log = medicationLogs.find(
          (l) => l.medicationId === med.id && l.dateKey === todayKey && l.slotLabel === slotLabel
        );
        if (!log || log.status !== 'taken') {
          rows.push({ med, slotLabel });
        }
      }
    }
    return rows;
  }, [medications, medicationLogs, todayKey]);

  const items = useMemo<PaletteItem[]>(() => {
    const raw = query.trim();
    const lower = raw.toLowerCase();
    const list: PaletteItem[] = [];

    // 1. NATURAL-LANGUAGE QUICK ACTIONS
    if (raw.length > 0) {
      // 1A. Attendance: "bunk dbms", "attend math", "cancel ai"
      const attMatch = raw.match(/^(bunk|skip|miss|attend|attended|present|cancel|cancelled)\s+(.+)$/i);
      if (attMatch) {
        const verb = attMatch[1].toLowerCase();
        const subjectQuery = attMatch[2].trim().toLowerCase();
        const status: AttendanceStatus =
          verb === 'bunk' || verb === 'skip' || verb === 'miss'
            ? 'bunked'
            : verb === 'cancel' || verb === 'cancelled'
              ? 'cancelled'
              : 'attended';
        const statusVerb =
          status === 'bunked' ? 'Mark Bunked' : status === 'cancelled' ? 'Mark Cancelled' : 'Mark Attended';

        const matchedSubjects = subjects.filter(
          (s) =>
            s.name.toLowerCase().includes(subjectQuery) ||
            s.code.toLowerCase().includes(subjectQuery)
        );

        if (matchedSubjects.length > 0) {
          matchedSubjects.slice(0, 4).forEach((subj) => {
            list.push({
              id: `nl-att-${status}-${subj.id}`,
              group: 'Quick Action',
              title: `${statusVerb}: ${subj.name}`,
              subtitle: `Log today's ${subj.code || subj.name} class immediately · Undo supported`,
              badge: 'Attendance',
              icon: <GraduationCap className="w-4 h-4" />,
              run: async () => {
                await markAttendance(subj, status);
              },
            });
          });
        } else {
          list.push({
            id: 'nl-att-open-edu',
            group: 'Quick Action',
            title: `No subject matching "${attMatch[2].trim()}" — Open My Education`,
            subtitle: 'Add subjects or upload your timetable first',
            badge: 'Education',
            icon: <GraduationCap className="w-4 h-4" />,
            run: () => navigateWithUndo('education', 'My Education'),
          });
        }
      }

      // 1B. Money: "add 120 tea", "expense 500 books", "income 5000 stipend", "spent 80 coffee"
      const moneyMatch = raw.match(
        /^(add|expense|spend|spent|paid|buy|bought|income|earned|received|salary|stipend)\s+(?:₹|\$|€|£)?(\d+(?:\.\d{1,2})?)\s*(.*)$/i
      );
      if (moneyMatch) {
        const keyword = moneyMatch[1].toLowerCase();
        const amount = Number(moneyMatch[2]);
        const noteText = moneyMatch[3].trim();
        if (Number.isFinite(amount) && amount > 0) {
          const isIncome = ['income', 'earned', 'received', 'salary', 'stipend'].includes(keyword);
          const title =
            noteText ||
            (isIncome
              ? keyword === 'salary' || keyword === 'stipend'
                ? keyword.charAt(0).toUpperCase() + keyword.slice(1)
                : 'Manual Income'
              : 'Quick Expense');
          const category = isIncome ? inferIncomeCategory(`${keyword} ${noteText}`) : inferExpenseCategory(noteText);

          list.push({
            id: `nl-money-${isIncome ? 'inc' : 'exp'}-${amount}-${title}`,
            group: 'Quick Action',
            title: `${isIncome ? 'Log Income' : 'Log Expense'}: ${formatQuickMoney(amount, currency)} — ${title}`,
            subtitle: `Category: ${category} · Payment: UPI · Undo supported`,
            badge: 'My Money',
            icon: <Wallet className="w-4 h-4" />,
            run: async () => {
              await addTransaction({
                type: isIncome ? 'income' : 'expense',
                title,
                amount,
                category,
                paymentMethod: 'upi',
                notes: 'Logged via Command Palette',
              });
            },
          });
        }
      }

      // 1C. Medication: "meds taken", "take vitamin", "meds morning"
      const medTakenAll = /^(meds?\s+taken|take\s+(all\s+)?meds?|took\s+meds?|medication\s+taken)$/i.test(raw);
      const medNamedMatch = !medTakenAll ? raw.match(/^(?:take|took|med|meds)\s+(.+)$/i) : null;

      if (medTakenAll) {
        if (pendingMedSlots.length > 0) {
          list.push({
            id: 'nl-med-all-pending',
            group: 'Quick Action',
            title: `Check off ${pendingMedSlots.length} pending medication dose${pendingMedSlots.length === 1 ? '' : 's'}`,
            subtitle: pendingMedSlots
              .slice(0, 3)
              .map((r) => `${r.med.name} (${r.slotLabel})`)
              .join(', '),
            badge: 'Wellness',
            icon: <Pill className="w-4 h-4" />,
            run: async () => {
              for (const row of pendingMedSlots) {
                await markMedicationDose(row.med, row.slotLabel, 'taken');
              }
            },
          });
        } else {
          list.push({
            id: 'nl-med-none-pending',
            group: 'Quick Action',
            title:
              medications.length > 0
                ? 'All scheduled medications are already taken today!'
                : 'No medications scheduled yet — Open Wellness & Meds',
            subtitle: 'Open Wellness & Meds to view schedule or refill counts',
            badge: 'Wellness',
            icon: <Pill className="w-4 h-4" />,
            run: () => navigateWithUndo('wellness', 'Wellness & Meds'),
          });
        }
      } else if (medNamedMatch) {
        const medQ = medNamedMatch[1].trim().toLowerCase();
        const matches = pendingMedSlots.filter(
          (r) =>
            r.med.name.toLowerCase().includes(medQ) || r.slotLabel.toLowerCase().includes(medQ)
        );
        matches.slice(0, 4).forEach((row) => {
          list.push({
            id: `nl-med-single-${row.med.id}-${row.slotLabel}`,
            group: 'Quick Action',
            title: `Mark Taken: ${row.med.name} (${row.slotLabel})`,
            subtitle: `${row.med.dosage} · Undo supported`,
            badge: 'Medication',
            icon: <Pill className="w-4 h-4" />,
            run: async () => {
              await markMedicationDose(row.med, row.slotLabel, 'taken');
            },
          });
        });
      }

      // 1D. Quick Task: "task finish report", "todo buy groceries", "add task revise db"
      const taskMatch = raw.match(/^(?:task|todo|quest|add task)\s+(.+)$/i);
      if (taskMatch && taskMatch[1].trim().length > 0) {
        const taskTitle = taskMatch[1].trim();
        list.push({
          id: `nl-task-${taskTitle}`,
          group: 'Quick Action',
          title: `Add Task: "${taskTitle}"`,
          subtitle: `Adds to ${theme.vocabulary.tasks} with +25 XP reward · Undo supported`,
          badge: 'Task',
          icon: <Plus className="w-4 h-4" />,
          run: async () => {
            await addTask({ title: taskTitle, priority: 'medium' });
          },
        });
      }

      // 1E. Themes: "switch to vinyl", "theme alpine", "universe retro"
      const themeMatch = raw.match(/^(?:switch(?:\s+to)?|theme|universe)\s+(.+)$/i);
      if (themeMatch) {
        const tq = themeMatch[1].trim().toLowerCase();
        UNIVERSE_LIST.filter(
          (u) =>
            u.name.toLowerCase().includes(tq) ||
            u.id.toLowerCase().includes(tq) ||
            u.tagline.toLowerCase().includes(tq)
        ).forEach((u) => {
          list.push({
            id: `nl-theme-${u.id}`,
            group: 'Themes',
            title: `Switch Universe → ${u.name}`,
            subtitle: `${u.companions[0].name} · ${u.tagline} · Undo supported`,
            badge: u.id === theme.id ? 'Active' : 'Theme',
            icon: <Palette className="w-4 h-4" />,
            run: async () => {
              await switchThemeWithUndo(u.id, u.name, u.defaultCompanionId);
            },
          });
        });
      }
    }

    // 2. NAVIGATION COMMANDS
    const navEntries: Array<{
      id: WorkspaceView;
      label: string;
      keywords: string;
      icon: React.ReactNode;
    }> = [
      { id: 'overview', label: 'My Home', keywords: 'home dashboard bento overview', icon: <Home className="w-4 h-4" /> },
      { id: 'day', label: 'My Day', keywords: 'day today focus schedule', icon: <Sun className="w-4 h-4" /> },
      { id: 'journey', label: 'My Journey', keywords: 'journey calendar month week events', icon: <Calendar className="w-4 h-4" /> },
      { id: 'education', label: 'My Education', keywords: 'education attendance bunk timetable pomodoro classes exams', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'money', label: 'My Money', keywords: 'money finance budget expenses income savings transactions', icon: <Wallet className="w-4 h-4" /> },
      { id: 'diary', label: 'My Secret Diary', keywords: 'secret diary vault encrypted journal notes', icon: <BookOpen className="w-4 h-4" /> },
      { id: 'wellness', label: 'Wellness & Meds', keywords: 'wellness medications pills sleep water mood health', icon: <HeartPulse className="w-4 h-4" /> },
      { id: 'tasks', label: theme.vocabulary.tasks, keywords: 'tasks quests missions todos', icon: <CheckSquare className="w-4 h-4" /> },
      { id: 'habits', label: theme.vocabulary.habits, keywords: 'habits streaks routines', icon: <Flame className="w-4 h-4" /> },
      { id: 'projects', label: 'My Projects', keywords: 'projects kanban board', icon: <FolderKanban className="w-4 h-4" /> },
      { id: 'goals', label: 'My Dreams', keywords: 'dreams goals vision board', icon: <Target className="w-4 h-4" /> },
      { id: 'memories', label: 'Memories & Wrapped', keywords: 'memories wrapped time capsule photos', icon: <Camera className="w-4 h-4" /> },
      { id: 'rewards', label: 'Badges & Life XP', keywords: 'badges rewards xp level achievements', icon: <Trophy className="w-4 h-4" /> },
      { id: 'notifications', label: 'Notifications', keywords: 'notifications reminders alerts', icon: <Bell className="w-4 h-4" /> },
      { id: 'account', label: 'Settings & API Key', keywords: 'settings privacy gemini api key byok profile export', icon: <Settings className="w-4 h-4" /> },
    ];

    if (!raw) {
      // Helpful default starter suggestions when palette opens empty
      list.push({
        id: 'starter-recap',
        group: 'Quick Action',
        title: 'Open Weekly Sunday Time Capsule',
        subtitle: 'View your past 7 days XP, attendance, meds, budget & AI companion note',
        badge: 'Recap',
        icon: <Sparkles className="w-4 h-4" />,
        run: () => onOpenWeeklyDigest(),
      });
      list.push({
        id: 'starter-companion',
        group: 'Quick Action',
        title: `Chat with ${companion.name} (${theme.name})`,
        subtitle: 'Open your AI Companion drawer',
        badge: 'AI',
        icon: <Sparkles className="w-4 h-4" />,
        run: () => onOpenCompanion(),
      });
      if (pendingMedSlots.length > 0) {
        list.push({
          id: 'starter-meds',
          group: 'Quick Action',
          title: `Mark ${pendingMedSlots.length} pending medication${pendingMedSlots.length === 1 ? '' : 's'} taken`,
          subtitle: pendingMedSlots
            .slice(0, 2)
            .map((r) => `${r.med.name} (${r.slotLabel})`)
            .join(', '),
          badge: 'Meds',
          icon: <Pill className="w-4 h-4" />,
          run: async () => {
            for (const row of pendingMedSlots) {
              await markMedicationDose(row.med, row.slotLabel, 'taken');
            }
          },
        });
      }

      navEntries.slice(0, 7).forEach((n) => {
        list.push({
          id: `nav-${n.id}`,
          group: 'Navigation',
          title: n.label,
          subtitle: `Jump to ${n.label}`,
          icon: n.icon,
          run: () => navigateWithUndo(n.id, n.label),
        });
      });

      return list;
    }

    // Special action triggers on search text
    if ('weekly recap time capsule sunday digest'.includes(lower) || lower.includes('recap') || lower.includes('capsule') || lower.includes('digest')) {
      list.push({
        id: 'action-weekly-digest',
        group: 'Quick Action',
        title: 'Open Weekly Sunday Time Capsule',
        subtitle: 'View your 7-day recap and save it to Memories',
        badge: 'Recap',
        icon: <Sparkles className="w-4 h-4" />,
        run: () => onOpenWeeklyDigest(),
      });
    }

    // Matching navigation views
    navEntries.forEach((n) => {
      if (n.label.toLowerCase().includes(lower) || n.keywords.includes(lower)) {
        list.push({
          id: `nav-${n.id}`,
          group: 'Navigation',
          title: `Go to ${n.label}`,
          subtitle: `Open ${n.label} workspace`,
          icon: n.icon,
          run: () => navigateWithUndo(n.id, n.label),
        });
      }
    });

    // Direct theme name matching (even without typing "switch to")
    UNIVERSE_LIST.forEach((u) => {
      if (
        !list.some((item) => item.id === `nl-theme-${u.id}`) &&
        (u.name.toLowerCase().includes(lower) || u.id.toLowerCase().includes(lower))
      ) {
        list.push({
          id: `theme-direct-${u.id}`,
          group: 'Themes',
          title: `Switch to ${u.name}`,
          subtitle: `${u.companions[0].name} · ${u.tagline}`,
          badge: u.id === theme.id ? 'Active' : 'Theme',
          icon: <Palette className="w-4 h-4" />,
          run: async () => {
            await switchThemeWithUndo(u.id, u.name, u.defaultCompanionId);
          },
        });
      }
    });

    // 3. LIVE WORKSPACE ITEM SEARCH
    const searchItems: PaletteItem[] = [];
    for (const t of tasks) {
      if (t.title.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-t-${t.id}`,
          group: 'Search Results',
          title: t.title,
          subtitle: `Task · ${t.priority}${t.completed ? ' · Completed' : ''}`,
          icon: <CheckSquare className="w-4 h-4" />,
          run: () => navigateWithUndo('tasks', theme.vocabulary.tasks),
        });
      }
    }
    for (const s of subjects) {
      if (s.name.toLowerCase().includes(lower) || s.code.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-s-${s.id}`,
          group: 'Search Results',
          title: s.name,
          subtitle: `Subject · Attended ${s.attendedCount} / Bunked ${s.bunkedCount}`,
          icon: <GraduationCap className="w-4 h-4" />,
          run: () => navigateWithUndo('education', 'My Education'),
        });
      }
    }
    for (const m of medications) {
      if (m.name.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-m-${m.id}`,
          group: 'Search Results',
          title: m.name,
          subtitle: `Medication · ${m.dosage} · ${m.remainingPills} left`,
          icon: <Pill className="w-4 h-4" />,
          run: () => navigateWithUndo('wellness', 'Wellness & Meds'),
        });
      }
    }
    for (const tx of unifiedTransactions) {
      if (tx.title.toLowerCase().includes(lower) || tx.category.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-tx-${tx.id}`,
          group: 'Search Results',
          title: `${tx.title} (${formatQuickMoney(tx.amount, currency)})`,
          subtitle: `${tx.type === 'income' ? 'Income' : 'Expense'} · ${tx.category} · ${tx.dateKey}`,
          icon: <Wallet className="w-4 h-4" />,
          run: () => navigateWithUndo('money', 'My Money'),
        });
      }
    }
    for (const ev of events) {
      if (ev.title.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-ev-${ev.id}`,
          group: 'Search Results',
          title: ev.title,
          subtitle: `Event · ${ev.dateKey} ${ev.startTime}`,
          icon: <Calendar className="w-4 h-4" />,
          run: () => navigateWithUndo('journey', 'My Journey'),
        });
      }
    }
    for (const h of habits) {
      if (h.title.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-h-${h.id}`,
          group: 'Search Results',
          title: h.title,
          subtitle: `Habit · ${h.streak}d streak`,
          icon: <Flame className="w-4 h-4" />,
          run: () => navigateWithUndo('habits', theme.vocabulary.habits),
        });
      }
    }
    for (const g of goals) {
      if (g.title.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-g-${g.id}`,
          group: 'Search Results',
          title: g.title,
          subtitle: `Dream · ${g.progress}%`,
          icon: <Target className="w-4 h-4" />,
          run: () => navigateWithUndo('goals', 'My Dreams'),
        });
      }
    }
    for (const p of projects) {
      if (p.title.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-p-${p.id}`,
          group: 'Search Results',
          title: p.title,
          subtitle: `Project · ${p.progress}%`,
          icon: <FolderKanban className="w-4 h-4" />,
          run: () => navigateWithUndo('projects', 'My Projects'),
        });
      }
    }
    for (const mem of memories) {
      if (mem.title.toLowerCase().includes(lower) || mem.caption.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-mem-${mem.id}`,
          group: 'Search Results',
          title: mem.title,
          subtitle: `Memory · ${mem.dateKey}`,
          icon: <Camera className="w-4 h-4" />,
          run: () => navigateWithUndo('memories', 'Memories & Wrapped'),
        });
      }
    }
    for (const n of notes) {
      if (n.content.toLowerCase().includes(lower)) {
        searchItems.push({
          id: `sr-n-${n.id}`,
          group: 'Search Results',
          title: n.content.slice(0, 64),
          subtitle: `Quick Note · ${n.dateKey}`,
          icon: <BookOpen className="w-4 h-4" />,
          run: () => navigateWithUndo('diary', 'My Secret Diary'),
        });
      }
    }

    list.push(...searchItems.slice(0, 8));

    // Fallback quick-task creation if no natural-language command matched
    if (!list.some((i) => i.id.startsWith('nl-')) && raw.length >= 2) {
      list.push({
        id: `fallback-task-${raw}`,
        group: 'Quick Action',
        title: `Create Task: "${raw}"`,
        subtitle: `Add directly to ${theme.vocabulary.tasks} · Undo supported`,
        badge: 'Quick Add',
        icon: <Plus className="w-4 h-4" />,
        run: async () => {
          await addTask({ title: raw, priority: 'medium' });
        },
      });
    }

    return list.slice(0, 14);
  }, [
    query,
    subjects,
    currency,
    pendingMedSlots,
    medications.length,
    theme.id,
    theme.name,
    theme.vocabulary.tasks,
    theme.vocabulary.habits,
    companion.name,
    tasks,
    unifiedTransactions,
    events,
    habits,
    goals,
    projects,
    memories,
    notes,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = async (item: PaletteItem) => {
    if (executingId) return;
    playThemeTapSound();
    setExecutingId(item.id);
    try {
      await item.run();
      onClose();
    } catch (err) {
      notify(
        'Command failed',
        err instanceof Error ? err.message : 'Unable to run that quick action.',
        'danger'
      );
    } finally {
      setExecutingId(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (items.length > 0 ? (idx + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          items.length > 0 ? (idx - 1 + items.length) % items.length : 0
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        void executeItem(items[activeIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  const exampleHints = [
    'bunk dbms',
    'add 120 tea',
    'income 5000 stipend',
    'meds taken',
    'switch to vinyl',
    'task finish report',
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center pt-[10vh] sm:pt-[13vh] px-3 sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Palette"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Spotlight Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden"
            style={{
              backgroundColor: 'var(--card-bg, var(--era-surface))',
              color: 'var(--text-primary, var(--era-text-primary))',
              border: '2px solid var(--card-border, var(--era-border-strong))',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.42)',
            }}
          >
            {/* Input Bar */}
            <div
              className="flex items-center gap-2.5 px-4 py-3.5 border-b"
              style={{ borderColor: 'var(--card-border, var(--era-border))' }}
            >
              <Search
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--accent-primary, var(--era-accent))' }}
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Try "bunk dbms", "add 120 tea", "meds taken", "switch to vinyl", or jump to a page...'
                aria-label="Type a command or search"
                className="flex-1 bg-transparent text-sm outline-none"
                style={{
                  color: 'var(--text-primary, var(--era-text-primary))',
                  fontFamily: 'var(--font-body, inherit)',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear command query"
                  className="p-1 opacity-70 hover:opacity-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-2 py-0.5 text-[10px] font-bold era-mono shrink-0"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--text-muted, var(--era-text-muted))',
                  border: '1px solid var(--card-border, var(--era-border))',
                  borderRadius: '6px',
                }}
              >
                ESC
              </button>
            </div>

            {/* Quick Example Chips when input is empty */}
            {!query && (
              <div
                className="px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto"
                style={{
                  borderColor: 'var(--card-border, var(--era-border))',
                  backgroundColor: 'var(--era-surface-alt)',
                }}
              >
                <span
                  className="text-[10px] font-bold uppercase tracking-wide shrink-0 mr-1"
                  style={{ color: 'var(--text-muted, var(--era-text-muted))' }}
                >
                  Try:
                </span>
                {exampleHints.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setQuery(hint)}
                    className="px-2 py-0.5 text-[11px] font-semibold era-mono whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card-bg, var(--era-surface))',
                      color: 'var(--text-primary, var(--era-text-primary))',
                      border: '1px solid var(--card-border, var(--era-border))',
                      borderRadius: '6px',
                    }}
                  >
                    {hint}
                  </button>
                ))}
              </div>
            )}

            {/* Results List */}
            <div className="max-h-[54vh] overflow-y-auto py-2 px-2 space-y-1">
              {items.length === 0 ? (
                <p
                  className="px-4 py-8 text-center text-xs"
                  style={{ color: 'var(--text-muted, var(--era-text-muted))' }}
                >
                  No matching commands or workspace items.
                </p>
              ) : (
                items.map((item, idx) => {
                  const selected = idx === activeIndex;
                  const showGroupHeader =
                    idx === 0 || items[idx - 1].group !== item.group;
                  return (
                    <React.Fragment key={item.id}>
                      {showGroupHeader && (
                        <p
                          className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            color: 'var(--text-muted, var(--era-text-muted))',
                            fontFamily: 'var(--font-heading, inherit)',
                          }}
                        >
                          {item.group}
                        </p>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => void executeItem(item)}
                        disabled={Boolean(executingId)}
                        className="w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors"
                        style={{
                          backgroundColor: selected
                            ? 'var(--accent-primary, var(--era-accent))'
                            : 'transparent',
                          color: selected
                            ? 'var(--era-accent-text)'
                            : 'var(--text-primary, var(--era-text-primary))',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="shrink-0 opacity-90">{item.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p
                              className="text-xs font-bold truncate"
                              style={{ fontFamily: 'var(--font-heading, inherit)' }}
                            >
                              {item.title}
                            </p>
                            <p
                              className="text-[11px] truncate"
                              style={{
                                color: selected
                                  ? 'var(--era-accent-text)'
                                  : 'var(--text-muted, var(--era-text-muted))',
                                opacity: selected ? 0.88 : 1,
                              }}
                            >
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span
                              className="px-1.5 py-0.5 text-[10px] font-bold rounded"
                              style={{
                                backgroundColor: selected
                                  ? 'rgba(0,0,0,0.18)'
                                  : 'var(--era-surface-alt)',
                                color: selected
                                  ? 'var(--era-accent-text)'
                                  : 'var(--accent-primary, var(--era-accent))',
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                          {selected ? (
                            <CornerDownLeft className="w-3.5 h-3.5 opacity-90" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div
              className="px-4 py-2 border-t flex items-center justify-between gap-2 text-[10px]"
              style={{
                borderColor: 'var(--card-border, var(--era-border))',
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--text-muted, var(--era-text-muted))',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Command className="w-3 h-3" />
                <span>↑↓ Navigate · ↵ Run · Every action supports Undo</span>
              </span>
              <span className="era-mono font-semibold hidden sm:inline">Ctrl+K / ⌘K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
