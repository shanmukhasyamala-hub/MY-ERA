import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../services/firebase';
import {
  createMemory,
  createProject,
  createStudySession,
  deleteMemory,
  deleteProject,
  deleteStudySession,
  loadAllPhase4Collections,
  updateMemory,
  updateProject,
  updateStudySession,
  upsertDailyLog,
  upsertHealthLog,
} from '../services/phase4Service';
import { useAuth } from './useAuth';
import { useTheme } from './useTheme';
import { useDailyData } from './useDailyData';
import type {
  CheckItem,
  CyclePhase,
  DailyLog,
  HealthLog,
  Memory,
  MemoryCategory,
  Project,
  ProjectCategory,
  ProjectStatus,
  StudySession,
  StudySessionKind,
} from '../types';

interface Phase4DataContextValue {
  phase4Loading: boolean;
  dailyLogs: DailyLog[];
  todayDailyLog: DailyLog;
  studySessions: StudySession[];
  healthLogs: HealthLog[];
  todayHealthLog: HealthLog;
  projects: Project[];
  memories: Memory[];
  // MY DAY
  saveDailyLog: (
    dateKey: string,
    updates: Partial<
      Pick<
        DailyLog,
        | 'brainDump'
        | 'personalNotes'
        | 'mood'
        | 'energy'
        | 'focus'
        | 'stress'
        | 'waterGlasses'
        | 'workoutMinutes'
        | 'activitySummary'
        | 'minimumMode'
        | 'sideQuests'
      >
    >
  ) => Promise<void>;
  // MY EDUCATION EXTRAS
  addStudySession: (input: {
    subjectId?: string;
    subjectName: string;
    kind: StudySessionKind;
    title: string;
    notes?: string;
    durationMinutes?: number;
    dueDate?: string;
    dateKey?: string;
    completed?: boolean;
    priority?: 'high' | 'medium' | 'low';
  }) => Promise<void>;
  editStudySession: (
    sessionId: string,
    updates: Partial<
      Pick<
        StudySession,
        | 'subjectId'
        | 'subjectName'
        | 'kind'
        | 'title'
        | 'notes'
        | 'durationMinutes'
        | 'dueDate'
        | 'dateKey'
        | 'completed'
        | 'priority'
      >
    >
  ) => Promise<void>;
  removeStudySession: (sessionId: string) => Promise<void>;
  // MY WELLNESS EXTRAS
  saveHealthLog: (
    dateKey: string,
    updates: Partial<
      Pick<
        HealthLog,
        | 'sleepHours'
        | 'waterGlasses'
        | 'waterTarget'
        | 'workoutMinutes'
        | 'workoutType'
        | 'steps'
        | 'activityMinutes'
        | 'mood'
        | 'energy'
        | 'stress'
        | 'wellnessGoal'
        | 'healthReminder'
        | 'cycleTrackingEnabled'
        | 'cyclePhase'
        | 'cycleDay'
        | 'cycleNotes'
      >
    >
  ) => Promise<void>;
  // MY PROJECTS
  addProject: (input: {
    title: string;
    category: ProjectCategory;
    status?: ProjectStatus;
    priority?: 'high' | 'medium' | 'low';
    deadline?: string;
    notes?: string;
    tasks?: CheckItem[];
    milestones?: CheckItem[];
  }) => Promise<void>;
  editProject: (
    projectId: string,
    updates: Partial<
      Pick<
        Project,
        | 'title'
        | 'category'
        | 'status'
        | 'priority'
        | 'deadline'
        | 'notes'
        | 'progress'
        | 'tasks'
        | 'milestones'
      >
    >
  ) => Promise<void>;
  removeProject: (projectId: string) => Promise<void>;
  // MY MEMORIES
  addMemory: (input: {
    title: string;
    dateKey?: string;
    category: MemoryCategory;
    mood: number;
    caption?: string;
    imageUrl?: string;
    tags?: string[];
    highlight?: boolean;
  }) => Promise<void>;
  editMemory: (
    memoryId: string,
    updates: Partial<
      Pick<
        Memory,
        'title' | 'dateKey' | 'category' | 'mood' | 'caption' | 'imageUrl' | 'tags' | 'highlight'
      >
    >
  ) => Promise<void>;
  removeMemory: (memoryId: string) => Promise<void>;
}

const Phase4DataContext = createContext<Phase4DataContextValue | null>(null);

export function Phase4DataProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user, profile, awardLifeXp } = useAuth();
  const { todayKey, todayWellness } = useDailyData();
  const { notify, triggerWow } = useTheme();

  const [phase4Loading, setPhase4Loading] = useState(false);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [healthLogs, setHealthLogs] = useState<HealthLog[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);

  const hydratedUidRef = useRef<string | null>(null);
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const hasProfile = Boolean(profile?.uid);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !hasProfile) {
      if (!uid) {
        hydratedUidRef.current = null;
        setDailyLogs([]);
        setStudySessions([]);
        setHealthLogs([]);
        setProjects([]);
        setMemories([]);
      }
      return;
    }

    if (hydratedUidRef.current === uid) {
      return;
    }

    let cancelled = false;
    setPhase4Loading(true);
    loadAllPhase4Collections(uid)
      .then((data) => {
        if (cancelled) return;
        hydratedUidRef.current = uid;
        setDailyLogs(data.dailyLogs);
        setStudySessions(data.studySessions);
        setHealthLogs(data.healthLogs);
        setProjects(data.projects);
        setMemories(data.memories);
      })
      .catch((err) => {
        console.error('Failed to load Phase 4 collections:', err);
      })
      .finally(() => {
        if (!cancelled) setPhase4Loading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, emailVerified, hasProfile]);

  const todayDailyLog = useMemo<DailyLog>(() => {
    const found = dailyLogs.find((d) => d.dateKey === todayKey);
    if (found) return found;
    return {
      id: todayKey,
      uid: user?.uid || '',
      dateKey: todayKey,
      brainDump: '',
      personalNotes: '',
      mood: todayWellness.mood,
      energy: 3,
      focus: 3,
      stress: 2,
      waterGlasses: todayWellness.waterGlasses,
      workoutMinutes: 0,
      activitySummary: '',
      minimumMode: false,
      sideQuests: [],
      createdAt: null,
      updatedAt: null,
    };
  }, [dailyLogs, todayKey, user?.uid, todayWellness.mood, todayWellness.waterGlasses]);

  const todayHealthLog = useMemo<HealthLog>(() => {
    const found = healthLogs.find((h) => h.dateKey === todayKey);
    if (found) return found;
    // Inherit cycleTrackingEnabled preference from most recent health log if available
    const latest = healthLogs[0];
    return {
      id: todayKey,
      uid: user?.uid || '',
      dateKey: todayKey,
      sleepHours: todayWellness.sleepHours,
      waterGlasses: todayWellness.waterGlasses,
      waterTarget: todayWellness.waterTarget,
      workoutMinutes: 0,
      workoutType: '',
      steps: 0,
      activityMinutes: 0,
      mood: todayWellness.mood,
      energy: 3,
      stress: 2,
      wellnessGoal: latest?.wellnessGoal || '',
      healthReminder: latest?.healthReminder || '',
      cycleTrackingEnabled: latest?.cycleTrackingEnabled ?? false,
      cyclePhase: '' as CyclePhase,
      cycleDay: 0,
      cycleNotes: '',
      createdAt: null,
      updatedAt: null,
    };
  }, [healthLogs, todayKey, user?.uid, todayWellness]);

  const saveDailyLog = useCallback(
    async (
      dateKey: string,
      updates: Partial<
        Pick<
          DailyLog,
          | 'brainDump'
          | 'personalNotes'
          | 'mood'
          | 'energy'
          | 'focus'
          | 'stress'
          | 'waterGlasses'
          | 'workoutMinutes'
          | 'activitySummary'
          | 'minimumMode'
          | 'sideQuests'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const base =
        dailyLogs.find((d) => d.dateKey === dateKey) ||
        (dateKey === todayKey
          ? todayDailyLog
          : {
              id: dateKey,
              uid,
              dateKey,
              brainDump: '',
              personalNotes: '',
              mood: 4,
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
            });
      const merged = {
        dateKey,
        brainDump: updates.brainDump ?? base.brainDump,
        personalNotes: updates.personalNotes ?? base.personalNotes,
        mood: updates.mood ?? base.mood,
        energy: updates.energy ?? base.energy,
        focus: updates.focus ?? base.focus,
        stress: updates.stress ?? base.stress,
        waterGlasses: updates.waterGlasses ?? base.waterGlasses,
        workoutMinutes: updates.workoutMinutes ?? base.workoutMinutes,
        activitySummary: updates.activitySummary ?? base.activitySummary,
        minimumMode: updates.minimumMode ?? base.minimumMode,
        sideQuests: updates.sideQuests ?? base.sideQuests,
      };
      // Optimistic local patch
      setDailyLogs((prev) => [
        { ...base, ...merged, id: dateKey, uid },
        ...prev.filter((d) => d.dateKey !== dateKey),
      ]);
      const saved = await upsertDailyLog(uid, merged);
      setDailyLogs((prev) =>
        [saved, ...prev.filter((d) => d.dateKey !== dateKey)].sort((a, b) =>
          b.dateKey.localeCompare(a.dateKey)
        )
      );
    },
    [dailyLogs, todayKey, todayDailyLog]
  );

  const addStudySession = useCallback(
    async (input: {
      subjectId?: string;
      subjectName: string;
      kind: StudySessionKind;
      title: string;
      notes?: string;
      durationMinutes?: number;
      dueDate?: string;
      dateKey?: string;
      completed?: boolean;
      priority?: 'high' | 'medium' | 'low';
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createStudySession(uid, {
        ...input,
        dateKey: input.dateKey || todayKey,
      });
      setStudySessions((prev) => [created, ...prev]);
      if (input.kind === 'pomodoro') {
        const xp = Math.max(15, Math.min(60, Math.round((input.durationMinutes ?? 25) * 1)));
        void awardLifeXp(xp, 'Study Focus Session');
        triggerWow(`+${xp} XP · ${input.durationMinutes ?? 25}m Study`, created.title);
      } else if (input.completed) {
        void awardLifeXp(20, 'Study Milestone');
      }
      notify('Education item saved', created.title, 'success');
    },
    [todayKey, awardLifeXp, triggerWow, notify]
  );

  const editStudySession = useCallback(
    async (
      sessionId: string,
      updates: Partial<
        Pick<
          StudySession,
          | 'subjectId'
          | 'subjectName'
          | 'kind'
          | 'title'
          | 'notes'
          | 'durationMinutes'
          | 'dueDate'
          | 'dateKey'
          | 'completed'
          | 'priority'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const prevSession = studySessions.find((s) => s.id === sessionId);
      setStudySessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, ...updates } : s))
      );
      await updateStudySession(uid, sessionId, updates);
      if (updates.completed === true && prevSession && !prevSession.completed) {
        void awardLifeXp(20, 'Study Item Completed');
        notify('Study milestone completed (+20 XP)', prevSession.title, 'success');
      }
    },
    [studySessions, awardLifeXp, notify]
  );

  const removeStudySession = useCallback(
    async (sessionId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setStudySessions((prev) => prev.filter((s) => s.id !== sessionId));
      await deleteStudySession(uid, sessionId);
      notify('Removed', undefined, 'info');
    },
    [notify]
  );

  const saveHealthLog = useCallback(
    async (
      dateKey: string,
      updates: Partial<
        Pick<
          HealthLog,
          | 'sleepHours'
          | 'waterGlasses'
          | 'waterTarget'
          | 'workoutMinutes'
          | 'workoutType'
          | 'steps'
          | 'activityMinutes'
          | 'mood'
          | 'energy'
          | 'stress'
          | 'wellnessGoal'
          | 'healthReminder'
          | 'cycleTrackingEnabled'
          | 'cyclePhase'
          | 'cycleDay'
          | 'cycleNotes'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const base =
        healthLogs.find((h) => h.dateKey === dateKey) ||
        (dateKey === todayKey
          ? todayHealthLog
          : {
              ...todayHealthLog,
              id: dateKey,
              dateKey,
              cyclePhase: '' as CyclePhase,
              cycleDay: 0,
              cycleNotes: '',
            });
      const merged = {
        dateKey,
        sleepHours: updates.sleepHours ?? base.sleepHours,
        waterGlasses: updates.waterGlasses ?? base.waterGlasses,
        waterTarget: updates.waterTarget ?? base.waterTarget,
        workoutMinutes: updates.workoutMinutes ?? base.workoutMinutes,
        workoutType: updates.workoutType ?? base.workoutType,
        steps: updates.steps ?? base.steps,
        activityMinutes: updates.activityMinutes ?? base.activityMinutes,
        mood: updates.mood ?? base.mood,
        energy: updates.energy ?? base.energy,
        stress: updates.stress ?? base.stress,
        wellnessGoal: updates.wellnessGoal ?? base.wellnessGoal,
        healthReminder: updates.healthReminder ?? base.healthReminder,
        cycleTrackingEnabled: updates.cycleTrackingEnabled ?? base.cycleTrackingEnabled,
        cyclePhase: updates.cyclePhase ?? base.cyclePhase,
        cycleDay: updates.cycleDay ?? base.cycleDay,
        cycleNotes: updates.cycleNotes ?? base.cycleNotes,
      };
      setHealthLogs((prev) => [
        { ...base, ...merged, id: dateKey, uid },
        ...prev.filter((h) => h.dateKey !== dateKey),
      ]);
      const saved = await upsertHealthLog(uid, merged);
      setHealthLogs((prev) =>
        [saved, ...prev.filter((h) => h.dateKey !== dateKey)].sort((a, b) =>
          b.dateKey.localeCompare(a.dateKey)
        )
      );
    },
    [healthLogs, todayKey, todayHealthLog]
  );

  const addProject = useCallback(
    async (input: {
      title: string;
      category: ProjectCategory;
      status?: ProjectStatus;
      priority?: 'high' | 'medium' | 'low';
      deadline?: string;
      notes?: string;
      tasks?: CheckItem[];
      milestones?: CheckItem[];
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createProject(uid, input);
      setProjects((prev) => [created, ...prev]);
      notify('Project created', created.title, 'success');
    },
    [notify]
  );

  const editProject = useCallback(
    async (
      projectId: string,
      updates: Partial<
        Pick<
          Project,
          | 'title'
          | 'category'
          | 'status'
          | 'priority'
          | 'deadline'
          | 'notes'
          | 'progress'
          | 'tasks'
          | 'milestones'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const prevProj = projects.find((p) => p.id === projectId);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, ...updates } : p))
      );
      await updateProject(uid, projectId, updates);
      if (updates.milestones && prevProj) {
        const prevDone = (prevProj.milestones || []).filter((m) => m.done).length;
        const nextDone = updates.milestones.filter((m) => m.done).length;
        if (nextDone > prevDone) {
          const gained = (nextDone - prevDone) * 25;
          void awardLifeXp(gained, 'Project Milestone');
          notify(`Project milestone (+${gained} XP)`, prevProj.title, 'success');
        }
      }
      if (updates.status === 'done' && prevProj?.status !== 'done') {
        void awardLifeXp(60, 'Project Shipped');
        triggerWow('Project Shipped! +60 XP', prevProj?.title);
      }
    },
    [projects, awardLifeXp, triggerWow, notify]
  );

  const removeProject = useCallback(
    async (projectId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      await deleteProject(uid, projectId);
      notify('Project removed', undefined, 'info');
    },
    [notify]
  );

  const addMemory = useCallback(
    async (input: {
      title: string;
      dateKey?: string;
      category: MemoryCategory;
      mood: number;
      caption?: string;
      imageUrl?: string;
      tags?: string[];
      highlight?: boolean;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const created = await createMemory(uid, {
        ...input,
        dateKey: input.dateKey || todayKey,
      });
      setMemories((prev) =>
        [created, ...prev].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      );
      if (input.category === 'achievement' || input.highlight) {
        triggerWow('Memory Captured!');
      }
      notify('Memory saved', created.title, 'success');
    },
    [todayKey, triggerWow, notify]
  );

  const editMemory = useCallback(
    async (
      memoryId: string,
      updates: Partial<
        Pick<
          Memory,
          'title' | 'dateKey' | 'category' | 'mood' | 'caption' | 'imageUrl' | 'tags' | 'highlight'
        >
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setMemories((prev) =>
        prev.map((m) => (m.id === memoryId ? { ...m, ...updates } : m))
      );
      await updateMemory(uid, memoryId, updates);
    },
    []
  );

  const removeMemory = useCallback(
    async (memoryId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setMemories((prev) => prev.filter((m) => m.id !== memoryId));
      await deleteMemory(uid, memoryId);
      notify('Memory deleted', undefined, 'info');
    },
    [notify]
  );

  const value = useMemo<Phase4DataContextValue>(
    () => ({
      phase4Loading,
      dailyLogs,
      todayDailyLog,
      studySessions,
      healthLogs,
      todayHealthLog,
      projects,
      memories,
      saveDailyLog,
      addStudySession,
      editStudySession,
      removeStudySession,
      saveHealthLog,
      addProject,
      editProject,
      removeProject,
      addMemory,
      editMemory,
      removeMemory,
    }),
    [
      phase4Loading,
      dailyLogs,
      todayDailyLog,
      studySessions,
      healthLogs,
      todayHealthLog,
      projects,
      memories,
      saveDailyLog,
      addStudySession,
      editStudySession,
      removeStudySession,
      saveHealthLog,
      addProject,
      editProject,
      removeProject,
      addMemory,
      editMemory,
      removeMemory,
    ]
  );

  return <Phase4DataContext.Provider value={value}>{children}</Phase4DataContext.Provider>;
}

export function usePhase4Data(): Phase4DataContextValue {
  const ctx = useContext(Phase4DataContext);
  if (!ctx) {
    throw new Error('usePhase4Data must be used within a Phase4DataProvider');
  }
  return ctx;
}
