import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../services/firebase';
import {
  createEnhancedHabit,
  createExpense,
  createMedication,
  createPlannedEvent,
  createQuickNote,
  createSubject,
  createTask,
  createTimetableSlot,
  deleteExpense,
  deleteMedication,
  deletePlannedEvent,
  deleteQuickNote,
  deleteSubjectAndSlots,
  deleteTask,
  deleteTimetableSlot,
  importReviewedTimetable,
  loadAllDailyCollections,
  recordAttendanceLog,
  recordMedicationDose,
  revertAttendanceLog,
  revertMedicationDose,
  setHabitLogForDate,
  updateHabitDetails,
  updateMedication,
  updatePlannedEvent,
  updateSubject,
  updateTask,
  upsertWellnessLog,
} from '../services/dailyService';
import { updateUserProfileDetails } from '../services/userService';
import { useAuth } from './useAuth';
import { useTheme } from './useTheme';
import {
  computeHabitStreak,
  getDateKeyInTimezone,
  getDayOfWeekInTimezone,
  getMonthKeyInTimezone,
} from '../utils/lifeMath';
import type {
  AttendanceLog,
  AttendanceStatus,
  BentoWidgetId,
  Expense,
  HabitLog,
  Medication,
  MedicationLog,
  MedicationLogStatus,
  ParsedTimetableDraftSlot,
  PlannedEvent,
  QuickNote,
  Subject,
  TimetableSlot,
  UserHabit,
  UserTask,
  WellnessLog,
} from '../types';

interface DailyDataContextValue {
  dailyLoading: boolean;
  todayKey: string;
  todayDow: number;
  currentMonthKey: string;
  tasks: UserTask[];
  habitLogs: HabitLog[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  attendanceLogs: AttendanceLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  expenses: Expense[];
  notes: QuickNote[];
  wellnessLogs: WellnessLog[];
  events: PlannedEvent[];
  todayWellness: WellnessLog;
  // Tasks
  addTask: (input: {
    title: string;
    priority: 'high' | 'medium' | 'low';
    dueDate?: string;
    lifeArea?: string;
  }) => Promise<void>;
  editTask: (
    taskId: string,
    updates: Partial<Pick<UserTask, 'title' | 'priority' | 'dueDate' | 'lifeArea'>>
  ) => Promise<void>;
  toggleTaskComplete: (task: UserTask) => Promise<void>;
  removeTask: (task: UserTask) => Promise<void>;
  // Habits (Phase 2 timezone-accurate)
  addCustomHabit: (input: {
    title: string;
    cadence: UserHabit['cadence'];
    customDays?: number[];
  }) => Promise<void>;
  editHabit: (
    habitId: string,
    updates: { title: string; cadence: UserHabit['cadence']; customDays?: number[] }
  ) => Promise<void>;
  toggleHabitForDate: (habit: UserHabit, dateKey?: string) => Promise<void>;
  // Subjects, Timetable & Attendance
  addSubject: (input: {
    name: string;
    code?: string;
    room?: string;
    faculty?: string;
    targetPercentage?: number;
    attendedCount?: number;
    bunkedCount?: number;
  }) => Promise<Subject | null>;
  editSubject: (
    subjectId: string,
    updates: Partial<
      Pick<
        Subject,
        'name' | 'code' | 'room' | 'faculty' | 'targetPercentage' | 'attendedCount' | 'bunkedCount'
      >
    >
  ) => Promise<void>;
  removeSubject: (subjectId: string) => Promise<void>;
  addTimetableSlot: (input: {
    subjectId: string;
    subjectName: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room?: string;
    faculty?: string;
  }) => Promise<void>;
  removeTimetableSlot: (slotId: string) => Promise<void>;
  saveParsedTimetable: (draftSlots: ParsedTimetableDraftSlot[]) => Promise<void>;
  markAttendance: (
    subject: Subject,
    status: AttendanceStatus,
    slotId?: string,
    dateKey?: string
  ) => Promise<void>;
  // Medications
  addMedication: (input: {
    name: string;
    dosage: string;
    schedule: string[];
    startDate?: string;
    endDate?: string;
    remainingPills: number;
    lowStockThreshold?: number;
    remindersEnabled?: boolean;
    notes?: string;
  }) => Promise<void>;
  editMedication: (
    medId: string,
    updates: Partial<
      Pick<
        Medication,
        | 'name'
        | 'dosage'
        | 'schedule'
        | 'startDate'
        | 'endDate'
        | 'remainingPills'
        | 'lowStockThreshold'
        | 'remindersEnabled'
        | 'notes'
      >
    >
  ) => Promise<void>;
  removeMedication: (medId: string) => Promise<void>;
  markMedicationDose: (
    med: Medication,
    slotLabel: string,
    status: MedicationLogStatus,
    dateKey?: string
  ) => Promise<void>;
  // Money
  addExpense: (input: {
    title: string;
    amount: number;
    category: string;
    dateKey?: string;
  }) => Promise<void>;
  removeExpense: (expense: Expense) => Promise<void>;
  // Notes & Voice Brain Dump
  addNote: (content: string, source: 'text' | 'voice') => Promise<void>;
  removeNote: (noteId: string) => Promise<void>;
  // Wellness
  updateTodayWellness: (updates: Partial<Pick<WellnessLog, 'waterGlasses' | 'waterTarget' | 'sleepHours' | 'mood'>>) => Promise<void>;
  // Planned Events
  addEvent: (input: {
    title: string;
    dateKey?: string;
    startTime?: string;
    endTime?: string;
    lifeArea?: string;
    notes?: string;
    recurrence?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
    reminderMinutes?: number;
    eventType?: 'event' | 'deadline' | 'reminder' | 'task';
    completed?: boolean;
  }) => Promise<void>;
  editEvent: (
    eventId: string,
    updates: Partial<
      Pick<
        PlannedEvent,
        | 'title'
        | 'dateKey'
        | 'startTime'
        | 'endTime'
        | 'lifeArea'
        | 'notes'
        | 'recurrence'
        | 'reminderMinutes'
        | 'eventType'
        | 'completed'
      >
    >
  ) => Promise<void>;
  removeEvent: (eventId: string) => Promise<void>;
  // Dashboard & Semester settings
  saveDashboardConfig: (layout: BentoWidgetId[], hidden: BentoWidgetId[]) => Promise<void>;
  saveSemesterConfig: (updates: {
    semesterStartDate?: string;
    semesterEndDate?: string;
    attendanceTarget?: number;
    nextExamName?: string;
    nextExamDate?: string;
  }) => Promise<void>;
}

const DailyDataContext = createContext<DailyDataContextValue | null>(null);

export function DailyDataProvider({ children }: { children: React.ReactNode }) {
  const {
    authReady,
    user,
    profile,
    habits,
    saveProfileChanges,
    refreshHabits,
    patchHabitLocal,
    awardLifeXp: awardProfileLifeXp,
  } = useAuth();
  const { notify, triggerWow } = useTheme();

  const [dailyLoading, setDailyLoading] = useState(false);
  const [tasks, setTasks] = useState<UserTask[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [medicationLogs, setMedicationLogs] = useState<MedicationLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [wellnessLogs, setWellnessLogs] = useState<WellnessLog[]>([]);
  const [events, setEvents] = useState<PlannedEvent[]>([]);

  const tz = profile?.timezone || 'UTC';
  const todayKey = useMemo(() => getDateKeyInTimezone(tz), [tz]);
  const todayDow = useMemo(() => getDayOfWeekInTimezone(tz), [tz]);
  const currentMonthKey = useMemo(() => getMonthKeyInTimezone(tz), [tz]);

  const hydratedUidRef = useRef<string | null>(null);
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const hasProfile = Boolean(profile?.uid);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !hasProfile) {
      if (!uid) {
        hydratedUidRef.current = null;
        setTasks([]);
        setHabitLogs([]);
        setSubjects([]);
        setTimetable([]);
        setAttendanceLogs([]);
        setMedications([]);
        setMedicationLogs([]);
        setExpenses([]);
        setNotes([]);
        setWellnessLogs([]);
        setEvents([]);
      }
      return;
    }

    if (hydratedUidRef.current === uid) {
      return;
    }

    let cancelled = false;
    setDailyLoading(true);
    loadAllDailyCollections(uid)
      .then((data) => {
        if (cancelled) return;
        hydratedUidRef.current = uid;
        setTasks(data.tasks);
        setHabitLogs(data.habitLogs);
        setSubjects(data.subjects);
        setTimetable(data.timetable);
        setAttendanceLogs(data.attendanceLogs);
        setMedications(data.medications);
        setMedicationLogs(data.medicationLogs);
        setExpenses(data.expenses);
        setNotes(data.notes);
        setWellnessLogs(data.wellnessLogs);
        setEvents(data.events);
      })
      .catch((err) => {
        console.error('Failed to load daily collections:', err);
      })
      .finally(() => {
        if (!cancelled) setDailyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, emailVerified, hasProfile]);

  const awardLifeXp = useCallback(
    async (delta: number, reason?: string) => {
      await awardProfileLifeXp(delta, reason);
    },
    [awardProfileLifeXp]
  );

  // ================= TASKS =================

  const addTask = useCallback(
    async (input: {
      title: string;
      priority: 'high' | 'medium' | 'low';
      dueDate?: string;
      lifeArea?: string;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createTask(uid, {
        ...input,
        dueDate: input.dueDate || todayKey,
      });
      setTasks((prev) => [created, ...prev]);
      notify('Quest added', created.title, 'success', {
        onUndo: async () => {
          await deleteTask(uid, created.id);
          setTasks((prev) => prev.filter((t) => t.id !== created.id));
        },
      });
    },
    [todayKey, notify]
  );

  const editTask = useCallback(
    async (
      taskId: string,
      updates: Partial<Pick<UserTask, 'title' | 'priority' | 'dueDate' | 'lifeArea'>>
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const xpReward =
        updates.priority === 'high'
          ? 40
          : updates.priority === 'medium'
            ? 25
            : updates.priority === 'low'
              ? 15
              : undefined;
      await updateTask(uid, taskId, { ...updates, ...(xpReward !== undefined ? { xpReward } : {}) });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, ...updates, ...(xpReward !== undefined ? { xpReward } : {}) } : t
        )
      );
      notify('Quest updated', undefined, 'info');
    },
    [notify]
  );

  const toggleTaskComplete = useCallback(
    async (task: UserTask) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const nextCompleted = !task.completed;
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: nextCompleted } : t))
      );
      await updateTask(uid, task.id, { completed: nextCompleted });
      if (nextCompleted) {
        void awardLifeXp(task.xpReward);
        triggerWow(`+${task.xpReward} XP`);
      } else {
        void awardLifeXp(-task.xpReward);
      }

      notify(
        nextCompleted ? `Quest completed (+${task.xpReward} XP)` : 'Quest marked active',
        task.title,
        nextCompleted ? 'success' : 'info',
        {
          onUndo: async () => {
            setTasks((prev) =>
              prev.map((t) => (t.id === task.id ? { ...t, completed: task.completed } : t))
            );
            await updateTask(uid, task.id, { completed: task.completed });
            void awardLifeXp(nextCompleted ? -task.xpReward : task.xpReward);
          },
        }
      );
    },
    [awardLifeXp, triggerWow, notify]
  );

  const removeTask = useCallback(
    async (task: UserTask) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      await deleteTask(uid, task.id);
      notify('Quest deleted', task.title, 'info');
    },
    [notify]
  );

  // ================= HABITS =================

  const addCustomHabit = useCallback(
    async (input: {
      title: string;
      cadence: UserHabit['cadence'];
      customDays?: number[];
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await createEnhancedHabit(uid, input);
      await refreshHabits();
      notify('Habit created', `${input.title} (${input.cadence})`, 'success');
    },
    [refreshHabits, notify]
  );

  const editHabit = useCallback(
    async (
      habitId: string,
      updates: { title: string; cadence: UserHabit['cadence']; customDays?: number[] }
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await updateHabitDetails(uid, habitId, updates);
      patchHabitLocal(habitId, updates);
      notify('Habit updated', updates.title, 'info');
    },
    [patchHabitLocal, notify]
  );

  const toggleHabitForDate = useCallback(
    async (habit: UserHabit, targetDateKey?: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const dateKey = targetDateKey || todayKey;
      const existingLog = habitLogs.find(
        (l) => l.habitId === habit.id && l.dateKey === dateKey
      );
      const prevCompleted = existingLog
        ? existingLog.completed
        : dateKey === todayKey
          ? habit.completedToday
          : false;
      const nextCompleted = !prevCompleted;

      const simulatedLogs: HabitLog[] = [
        ...habitLogs.filter((l) => !(l.habitId === habit.id && l.dateKey === dateKey)),
        {
          id: `${habit.id}_${dateKey}`,
          uid,
          habitId: habit.id,
          dateKey,
          completed: nextCompleted,
          createdAt: null,
          updatedAt: null,
        },
      ];
      const nextStreak = computeHabitStreak(habit, simulatedLogs, tz);
      const savedLog = await setHabitLogForDate(uid, habit.id, dateKey, nextCompleted, nextStreak);
      setHabitLogs((prev) => [
        savedLog,
        ...prev.filter((l) => !(l.habitId === habit.id && l.dateKey === dateKey)),
      ]);
      if (dateKey === todayKey) {
        patchHabitLocal(habit.id, { completedToday: nextCompleted, streak: nextStreak });
      } else {
        patchHabitLocal(habit.id, { streak: nextStreak });
      }

      if (nextCompleted) {
        void awardLifeXp(15);
        if (dateKey === todayKey) triggerWow();
      } else {
        void awardLifeXp(-15);
      }

      notify(
        nextCompleted ? 'Habit checked off (+15 XP)' : 'Habit unchecked',
        `${habit.title} · ${dateKey}`,
        nextCompleted ? 'success' : 'info',
        {
          onUndo: async () => {
            const revertedLogs: HabitLog[] = [
              ...simulatedLogs.filter((l) => !(l.habitId === habit.id && l.dateKey === dateKey)),
              {
                id: `${habit.id}_${dateKey}`,
                uid,
                habitId: habit.id,
                dateKey,
                completed: prevCompleted,
                createdAt: null,
                updatedAt: null,
              },
            ];
            const prevStreak = computeHabitStreak(habit, revertedLogs, tz);
            const undone = await setHabitLogForDate(uid, habit.id, dateKey, prevCompleted, prevStreak);
            setHabitLogs((prev) => [
              undone,
              ...prev.filter((l) => !(l.habitId === habit.id && l.dateKey === dateKey)),
            ]);
            if (dateKey === todayKey) {
              patchHabitLocal(habit.id, { completedToday: prevCompleted, streak: prevStreak });
            } else {
              patchHabitLocal(habit.id, { streak: prevStreak });
            }
            void awardLifeXp(nextCompleted ? -15 : 15);
          },
        }
      );
    },
    [todayKey, habitLogs, tz, patchHabitLocal, awardLifeXp, triggerWow, notify]
  );

  // ================= SUBJECTS, TIMETABLE & ATTENDANCE =================

  const addSubject = useCallback(
    async (input: {
      name: string;
      code?: string;
      room?: string;
      faculty?: string;
      targetPercentage?: number;
      attendedCount?: number;
      bunkedCount?: number;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return null;
      const created = await createSubject(uid, {
        ...input,
        targetPercentage: input.targetPercentage ?? profile?.attendanceTarget ?? 75,
      });
      setSubjects((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      notify('Subject added', created.name, 'success');
      return created;
    },
    [profile?.attendanceTarget, notify]
  );

  const editSubject = useCallback(
    async (
      subjectId: string,
      updates: Partial<
        Pick<
          Subject,
          'name' | 'code' | 'room' | 'faculty' | 'targetPercentage' | 'attendedCount' | 'bunkedCount'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await updateSubject(uid, subjectId, updates);
      setSubjects((prev) =>
        prev.map((s) => (s.id === subjectId ? { ...s, ...updates } : s))
      );
      notify('Subject updated', undefined, 'info');
    },
    [notify]
  );

  const removeSubject = useCallback(
    async (subjectId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const relatedSlotIds = timetable.filter((t) => t.subjectId === subjectId).map((t) => t.id);
      await deleteSubjectAndSlots(uid, subjectId, relatedSlotIds);
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
      setTimetable((prev) => prev.filter((t) => t.subjectId !== subjectId));
      notify('Subject removed', undefined, 'info');
    },
    [timetable, notify]
  );

  const addTimetableSlot = useCallback(
    async (input: {
      subjectId: string;
      subjectName: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      room?: string;
      faculty?: string;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createTimetableSlot(uid, input);
      setTimetable((prev) =>
        [...prev, created].sort(
          (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
        )
      );
      notify('Class added to timetable', `${created.subjectName} (${created.startTime})`, 'success');
    },
    [notify]
  );

  const removeTimetableSlot = useCallback(
    async (slotId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await deleteTimetableSlot(uid, slotId);
      setTimetable((prev) => prev.filter((s) => s.id !== slotId));
      notify('Class slot removed', undefined, 'info');
    },
    [notify]
  );

  const saveParsedTimetable = useCallback(
    async (draftSlots: ParsedTimetableDraftSlot[]) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const { createdSubjects, createdSlots } = await importReviewedTimetable(
        uid,
        draftSlots,
        subjects,
        profile?.attendanceTarget ?? 75
      );
      if (createdSubjects.length > 0) {
        setSubjects((prev) =>
          [...prev, ...createdSubjects].sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      if (createdSlots.length > 0) {
        setTimetable((prev) =>
          [...prev, ...createdSlots].sort(
            (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
          )
        );
      }
      triggerWow('Timetable Imported!');
      notify(
        'Timetable saved',
        `Imported ${createdSlots.length} class slots across ${createdSubjects.length} new subjects.`,
        'success'
      );
    },
    [subjects, profile?.attendanceTarget, triggerWow, notify]
  );

  const markAttendance = useCallback(
    async (
      subject: Subject,
      status: AttendanceStatus,
      slotId = 'adhoc',
      targetDateKey?: string
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const dateKey = targetDateKey || todayKey;
      const existingLog =
        slotId !== 'adhoc'
          ? attendanceLogs.find(
              (l) => l.subjectId === subject.id && l.slotId === slotId && l.dateKey === dateKey
            ) || null
          : null;

      const previousCounts = {
        attendedCount: subject.attendedCount,
        bunkedCount: subject.bunkedCount,
        cancelledCount: subject.cancelledCount,
      };

      const { log, nextCounts } = await recordAttendanceLog(uid, {
        subject,
        slotId,
        dateKey,
        status,
        existingLog,
      });

      setSubjects((prev) =>
        prev.map((s) => (s.id === subject.id ? { ...s, ...nextCounts } : s))
      );
      setAttendanceLogs((prev) => [log, ...prev.filter((l) => l.id !== log.id)]);

      const xpDelta = status === 'attended' ? 20 : 5;
      void awardLifeXp(xpDelta, 'Attendance Log');

      const label =
        status === 'attended'
          ? 'Marked Attended (+20 XP)'
          : status === 'bunked'
            ? 'Logged honestly (+5 XP)'
            : 'Marked Cancelled (+5 XP)';

      notify(label, subject.name, status === 'bunked' ? 'warning' : 'success', {
        onUndo: async () => {
          await revertAttendanceLog(uid, {
            subjectId: subject.id,
            logId: log.id,
            previousLog: existingLog,
            previousCounts,
          });
          setSubjects((prev) =>
            prev.map((s) => (s.id === subject.id ? { ...s, ...previousCounts } : s))
          );
          setAttendanceLogs((prev) =>
            existingLog
              ? [existingLog, ...prev.filter((l) => l.id !== log.id)]
              : prev.filter((l) => l.id !== log.id)
          );
          void awardLifeXp(-xpDelta);
        },
      });
    },
    [todayKey, attendanceLogs, awardLifeXp, notify]
  );

  // ================= MEDICATIONS =================

  const addMedication = useCallback(
    async (input: {
      name: string;
      dosage: string;
      schedule: string[];
      startDate?: string;
      endDate?: string;
      remainingPills: number;
      lowStockThreshold?: number;
      remindersEnabled?: boolean;
      notes?: string;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createMedication(uid, input);
      setMedications((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      notify('Medication added', `${created.name} · ${created.dosage}`, 'success');
    },
    [notify]
  );

  const editMedication = useCallback(
    async (
      medId: string,
      updates: Partial<
        Pick<
          Medication,
          | 'name'
          | 'dosage'
          | 'schedule'
          | 'startDate'
          | 'endDate'
          | 'remainingPills'
          | 'lowStockThreshold'
          | 'remindersEnabled'
          | 'notes'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await updateMedication(uid, medId, updates);
      setMedications((prev) =>
        prev.map((m) => (m.id === medId ? { ...m, ...updates } : m))
      );
      notify('Medication updated', undefined, 'info');
    },
    [notify]
  );

  const removeMedication = useCallback(
    async (medId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await deleteMedication(uid, medId);
      setMedications((prev) => prev.filter((m) => m.id !== medId));
      notify('Medication removed', undefined, 'info');
    },
    [notify]
  );

  const markMedicationDose = useCallback(
    async (
      med: Medication,
      slotLabel: string,
      status: MedicationLogStatus,
      targetDateKey?: string
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const dateKey = targetDateKey || todayKey;
      const existingLog =
        medicationLogs.find(
          (l) => l.medicationId === med.id && l.dateKey === dateKey && l.slotLabel === slotLabel
        ) || null;
      const prevPills = med.remainingPills;

      const { log, nextRemainingPills } = await recordMedicationDose(uid, {
        medication: med,
        dateKey,
        slotLabel,
        status,
        existingLog,
      });

      setMedications((prev) =>
        prev.map((m) => (m.id === med.id ? { ...m, remainingPills: nextRemainingPills } : m))
      );
      setMedicationLogs((prev) => [log, ...prev.filter((l) => l.id !== log.id)]);

      if (status === 'taken') {
        void awardLifeXp(10);
      }

      const lowStockNote =
        status === 'taken' && nextRemainingPills <= med.lowStockThreshold
          ? ` · Low stock: ${nextRemainingPills} left`
          : '';

      notify(
        status === 'taken' ? `Marked Taken (+10 XP)` : 'Marked Skipped',
        `${med.name} (${slotLabel})${lowStockNote}`,
        status === 'taken' ? 'success' : 'warning',
        {
          onUndo: async () => {
            await revertMedicationDose(uid, {
              medicationId: med.id,
              logId: log.id,
              previousLog: existingLog,
              previousRemainingPills: prevPills,
            });
            setMedications((prev) =>
              prev.map((m) => (m.id === med.id ? { ...m, remainingPills: prevPills } : m))
            );
            setMedicationLogs((prev) =>
              existingLog
                ? [existingLog, ...prev.filter((l) => l.id !== log.id)]
                : prev.filter((l) => l.id !== log.id)
            );
            if (status === 'taken') void awardLifeXp(-10);
          },
        }
      );
    },
    [todayKey, medicationLogs, awardLifeXp, notify]
  );

  // ================= EXPENSES =================

  const addExpense = useCallback(
    async (input: { title: string; amount: number; category: string; dateKey?: string }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createExpense(uid, {
        ...input,
        dateKey: input.dateKey || todayKey,
      });
      setExpenses((prev) => [created, ...prev]);
      notify('Expense logged', `${created.title} · ${created.category}`, 'info', {
        onUndo: async () => {
          await deleteExpense(uid, created.id);
          setExpenses((prev) => prev.filter((e) => e.id !== created.id));
        },
      });
    },
    [todayKey, notify]
  );

  const removeExpense = useCallback(
    async (expense: Expense) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
      await deleteExpense(uid, expense.id);
      notify('Expense removed', expense.title, 'info');
    },
    [notify]
  );

  // ================= NOTES =================

  const addNote = useCallback(
    async (content: string, source: 'text' | 'voice') => {
      const uid = auth.currentUser?.uid;
      if (!uid || !content.trim()) return;
      const created = await createQuickNote(uid, {
        content: content.trim(),
        source,
        dateKey: todayKey,
      });
      setNotes((prev) => [created, ...prev]);
      notify(source === 'voice' ? 'Voice note saved' : 'Note saved', undefined, 'success', {
        onUndo: async () => {
          await deleteQuickNote(uid, created.id);
          setNotes((prev) => prev.filter((n) => n.id !== created.id));
        },
      });
    },
    [todayKey, notify]
  );

  const removeNote = useCallback(
    async (noteId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      await deleteQuickNote(uid, noteId);
      notify('Note deleted', undefined, 'info');
    },
    [notify]
  );

  // ================= WELLNESS =================

  const todayWellness = useMemo<WellnessLog>(() => {
    const found = wellnessLogs.find((w) => w.dateKey === todayKey);
    if (found) return found;
    return {
      id: todayKey,
      uid: user?.uid || '',
      dateKey: todayKey,
      waterGlasses: 0,
      waterTarget: 8,
      sleepHours: 7.5,
      mood: 4,
      createdAt: null,
      updatedAt: null,
    };
  }, [wellnessLogs, todayKey, user?.uid]);

  const updateTodayWellness = useCallback(
    async (
      updates: Partial<Pick<WellnessLog, 'waterGlasses' | 'waterTarget' | 'sleepHours' | 'mood'>>
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const merged = {
        dateKey: todayKey,
        waterGlasses: updates.waterGlasses ?? todayWellness.waterGlasses,
        waterTarget: updates.waterTarget ?? todayWellness.waterTarget,
        sleepHours: updates.sleepHours ?? todayWellness.sleepHours,
        mood: updates.mood ?? todayWellness.mood,
      };
      // Optimistic local state update
      setWellnessLogs((prev) => [
        { ...todayWellness, ...merged, id: todayKey, uid },
        ...prev.filter((w) => w.dateKey !== todayKey),
      ]);
      const saved = await upsertWellnessLog(uid, merged);
      setWellnessLogs((prev) => [saved, ...prev.filter((w) => w.dateKey !== todayKey)]);
    },
    [todayKey, todayWellness]
  );

  // ================= PLANNED EVENTS =================

  const addEvent = useCallback(
    async (input: {
      title: string;
      dateKey?: string;
      startTime?: string;
      endTime?: string;
      lifeArea?: string;
      notes?: string;
      recurrence?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
      reminderMinutes?: number;
      eventType?: 'event' | 'deadline' | 'reminder' | 'task';
      completed?: boolean;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createPlannedEvent(uid, {
        ...input,
        dateKey: input.dateKey || todayKey,
      });
      setEvents((prev) =>
        [...prev, created].sort(
          (a, b) => a.dateKey.localeCompare(b.dateKey) || a.startTime.localeCompare(b.startTime)
        )
      );
      notify('Event scheduled', `${created.title} · ${created.dateKey}`, 'success', {
        onUndo: async () => {
          await deletePlannedEvent(uid, created.id);
          setEvents((prev) => prev.filter((e) => e.id !== created.id));
        },
      });
    },
    [todayKey, notify]
  );

  const editEvent = useCallback(
    async (
      eventId: string,
      updates: Partial<
        Pick<
          PlannedEvent,
          | 'title'
          | 'dateKey'
          | 'startTime'
          | 'endTime'
          | 'lifeArea'
          | 'notes'
          | 'recurrence'
          | 'reminderMinutes'
          | 'eventType'
          | 'completed'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, ...updates } : e))
      );
      await updatePlannedEvent(uid, eventId, updates);
    },
    []
  );

  const removeEvent = useCallback(
    async (eventId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      await deletePlannedEvent(uid, eventId);
      notify('Event removed', undefined, 'info');
    },
    [notify]
  );

  // ================= DASHBOARD & SEMESTER CONFIG =================

  const saveDashboardConfig = useCallback(
    async (layout: BentoWidgetId[], hidden: BentoWidgetId[]) => {
      await saveProfileChanges({ dashboardLayout: layout, hiddenWidgets: hidden });
    },
    [saveProfileChanges]
  );

  const saveSemesterConfig = useCallback(
    async (updates: {
      semesterStartDate?: string;
      semesterEndDate?: string;
      attendanceTarget?: number;
      nextExamName?: string;
      nextExamDate?: string;
    }) => {
      await saveProfileChanges(updates);
    },
    [saveProfileChanges]
  );

  // Keep reference to habits so consumer stays in sync
  void habits;

  const value = useMemo<DailyDataContextValue>(
    () => ({
      dailyLoading,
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
      wellnessLogs,
      events,
      todayWellness,
      addTask,
      editTask,
      toggleTaskComplete,
      removeTask,
      addCustomHabit,
      editHabit,
      toggleHabitForDate,
      addSubject,
      editSubject,
      removeSubject,
      addTimetableSlot,
      removeTimetableSlot,
      saveParsedTimetable,
      markAttendance,
      addMedication,
      editMedication,
      removeMedication,
      markMedicationDose,
      addExpense,
      removeExpense,
      addNote,
      removeNote,
      updateTodayWellness,
      addEvent,
      editEvent,
      removeEvent,
      saveDashboardConfig,
      saveSemesterConfig,
    }),
    [
      dailyLoading,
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
      wellnessLogs,
      events,
      todayWellness,
      addTask,
      editTask,
      toggleTaskComplete,
      removeTask,
      addCustomHabit,
      editHabit,
      toggleHabitForDate,
      addSubject,
      editSubject,
      removeSubject,
      addTimetableSlot,
      removeTimetableSlot,
      saveParsedTimetable,
      markAttendance,
      addMedication,
      editMedication,
      removeMedication,
      markMedicationDose,
      addExpense,
      removeExpense,
      addNote,
      removeNote,
      updateTodayWellness,
      addEvent,
      editEvent,
      removeEvent,
      saveDashboardConfig,
      saveSemesterConfig,
    ]
  );

  return <DailyDataContext.Provider value={value}>{children}</DailyDataContext.Provider>;
}

export function useDailyData(): DailyDataContextValue {
  const ctx = useContext(DailyDataContext);
  if (!ctx) {
    throw new Error('useDailyData must be used within a DailyDataProvider');
  }
  return ctx;
}
