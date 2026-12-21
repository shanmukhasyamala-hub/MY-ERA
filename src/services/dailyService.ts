import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId } from './userService';
import type {
  AttendanceLog,
  AttendanceStatus,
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

function clampStr(v: string | undefined | null, max: number, fallback = ''): string {
  const t = (v ?? '').trim();
  return t ? t.slice(0, max) : fallback;
}

function clampNum(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

const SUBJECT_PALETTE = [
  '#38bdf8',
  '#a78bfa',
  '#f59e0b',
  '#34d399',
  '#fb7185',
  '#60a5fa',
  '#e879f9',
  '#2dd4bf',
];

async function listScoped<T>(uid: string, subcollection: string, maxDocs = 100): Promise<T[]> {
  const path = `users/${uid}/${subcollection}`;
  try {
    const q = query(
      collection(db, 'users', uid, subcollection),
      where('uid', '==', uid),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllDailyCollections(uid: string) {
  const [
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
  ] = await Promise.all([
    listScoped<UserTask>(uid, 'tasks', 100),
    listScoped<HabitLog>(uid, 'habitLogs', 250),
    listScoped<Subject>(uid, 'subjects', 50),
    listScoped<TimetableSlot>(uid, 'timetable', 100),
    listScoped<AttendanceLog>(uid, 'attendanceLogs', 250),
    listScoped<Medication>(uid, 'medications', 50),
    listScoped<MedicationLog>(uid, 'medicationLogs', 250),
    listScoped<Expense>(uid, 'expenses', 150),
    listScoped<QuickNote>(uid, 'notes', 100),
    listScoped<WellnessLog>(uid, 'wellnessLogs', 60),
    listScoped<PlannedEvent>(uid, 'events', 80),
  ]);

  return {
    tasks: tasks.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    habitLogs,
    subjects: subjects.sort((a, b) => a.name.localeCompare(b.name)),
    timetable: timetable.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)),
    attendanceLogs: attendanceLogs.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    medications: medications.sort((a, b) => a.name.localeCompare(b.name)),
    medicationLogs: medicationLogs.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    expenses: expenses.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    notes: notes.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    wellnessLogs,
    events: events.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startTime.localeCompare(b.startTime)),
  };
}

// ================= TASKS =================

export async function createTask(
  uid: string,
  input: {
    title: string;
    priority: 'high' | 'medium' | 'low';
    dueDate?: string;
    lifeArea?: string;
  }
): Promise<UserTask> {
  const id = generateSafeId('task');
  const xpReward = input.priority === 'high' ? 40 : input.priority === 'medium' ? 25 : 15;
  const payload = {
    id,
    uid,
    title: clampStr(input.title, 140, 'Untitled Quest'),
    priority: input.priority,
    completed: false,
    dueDate: clampStr(input.dueDate, 20, ''),
    lifeArea: clampStr(input.lifeArea, 60, 'Daily Quests'),
    xpReward,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'tasks', id));
    return snap.data() as UserTask;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/tasks/${id}`);
  }
}

export async function updateTask(
  uid: string,
  taskId: string,
  updates: Partial<Pick<UserTask, 'title' | 'priority' | 'dueDate' | 'lifeArea' | 'xpReward' | 'completed'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Untitled Quest');
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.dueDate !== undefined) payload.dueDate = clampStr(updates.dueDate, 20, '');
  if (updates.lifeArea !== undefined) payload.lifeArea = clampStr(updates.lifeArea, 60, 'Daily Quests');
  if (updates.xpReward !== undefined) payload.xpReward = clampNum(updates.xpReward, 0, 500, 20);
  if (updates.completed !== undefined) payload.completed = Boolean(updates.completed);
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
  }
}

// ================= HABIT LOGS & ENHANCED HABITS =================

export async function createEnhancedHabit(
  uid: string,
  input: {
    title: string;
    cadence: 'daily' | 'weekdays' | 'weekly' | 'custom';
    customDays?: number[];
  }
): Promise<UserHabit> {
  const id = generateSafeId('habit');
  const payload: Record<string, unknown> = {
    id,
    uid,
    title: clampStr(input.title, 100, 'Daily Habit'),
    cadence: input.cadence,
    streak: 0,
    completedToday: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.cadence === 'custom' && Array.isArray(input.customDays)) {
    payload.customDays = input.customDays.filter((d) => d >= 0 && d <= 6).slice(0, 7);
  }
  try {
    await setDoc(doc(db, 'users', uid, 'habits', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'habits', id));
    return snap.data() as UserHabit;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/habits/${id}`);
  }
}

export async function updateHabitDetails(
  uid: string,
  habitId: string,
  updates: { title: string; cadence: UserHabit['cadence']; customDays?: number[] }
): Promise<void> {
  const payload: Record<string, unknown> = {
    title: clampStr(updates.title, 100, 'Daily Habit'),
    cadence: updates.cadence,
    updatedAt: serverTimestamp(),
  };
  if (updates.cadence === 'custom' && Array.isArray(updates.customDays)) {
    payload.customDays = updates.customDays.filter((d) => d >= 0 && d <= 6).slice(0, 7);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habitId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/habits/${habitId}`);
  }
}

export async function setHabitLogForDate(
  uid: string,
  habitId: string,
  dateKey: string,
  completed: boolean,
  newStreak: number
): Promise<HabitLog> {
  const logId = `${habitId}_${dateKey}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const logRef = doc(db, 'users', uid, 'habitLogs', logId);
  const habitRef = doc(db, 'users', uid, 'habits', habitId);
  try {
    const existingLog = await getDoc(logRef);
    const batch = writeBatch(db);
    if (existingLog.exists()) {
      batch.update(logRef, { completed, updatedAt: serverTimestamp() });
    } else {
      batch.set(logRef, {
        id: logId,
        uid,
        habitId,
        dateKey,
        completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(habitRef, {
      completedToday: completed,
      streak: clampNum(newStreak, 0, 10000, 0),
      lastCompletedDate: completed ? dateKey : '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const fresh = await getDoc(logRef);
    return fresh.data() as HabitLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/habitLogs/${logId}`);
  }
}

// ================= SUBJECTS, TIMETABLE & ATTENDANCE =================

export async function createSubject(
  uid: string,
  input: {
    name: string;
    code?: string;
    room?: string;
    faculty?: string;
    targetPercentage?: number;
    attendedCount?: number;
    bunkedCount?: number;
    color?: string;
  }
): Promise<Subject> {
  const id = generateSafeId('subj');
  const payload = {
    id,
    uid,
    name: clampStr(input.name, 80, 'Subject'),
    code: clampStr(input.code, 24, ''),
    room: clampStr(input.room, 48, ''),
    faculty: clampStr(input.faculty, 64, ''),
    targetPercentage: clampNum(input.targetPercentage ?? 75, 1, 99, 75),
    attendedCount: clampNum(input.attendedCount ?? 0, 0, 1000, 0),
    bunkedCount: clampNum(input.bunkedCount ?? 0, 0, 1000, 0),
    cancelledCount: 0,
    color: clampStr(
      input.color,
      24,
      SUBJECT_PALETTE[Math.floor(Math.random() * SUBJECT_PALETTE.length)]
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'subjects', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'subjects', id));
    return snap.data() as Subject;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/subjects/${id}`);
  }
}

export async function updateSubject(
  uid: string,
  subjectId: string,
  updates: Partial<
    Pick<
      Subject,
      | 'name'
      | 'code'
      | 'room'
      | 'faculty'
      | 'targetPercentage'
      | 'attendedCount'
      | 'bunkedCount'
      | 'cancelledCount'
      | 'color'
    >
  >
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, 80, 'Subject');
  if (updates.code !== undefined) payload.code = clampStr(updates.code, 24, '');
  if (updates.room !== undefined) payload.room = clampStr(updates.room, 48, '');
  if (updates.faculty !== undefined) payload.faculty = clampStr(updates.faculty, 64, '');
  if (updates.targetPercentage !== undefined)
    payload.targetPercentage = clampNum(updates.targetPercentage, 1, 99, 75);
  if (updates.attendedCount !== undefined)
    payload.attendedCount = clampNum(updates.attendedCount, 0, 1000, 0);
  if (updates.bunkedCount !== undefined)
    payload.bunkedCount = clampNum(updates.bunkedCount, 0, 1000, 0);
  if (updates.cancelledCount !== undefined)
    payload.cancelledCount = clampNum(updates.cancelledCount, 0, 1000, 0);
  if (updates.color !== undefined) payload.color = clampStr(updates.color, 24, '#38bdf8');
  try {
    await updateDoc(doc(db, 'users', uid, 'subjects', subjectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/subjects/${subjectId}`);
  }
}

export async function deleteSubjectAndSlots(
  uid: string,
  subjectId: string,
  relatedSlotIds: string[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'subjects', subjectId));
    relatedSlotIds.forEach((slotId) => {
      batch.delete(doc(db, 'users', uid, 'timetable', slotId));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/subjects/${subjectId}`);
  }
}

export async function createTimetableSlot(
  uid: string,
  input: {
    subjectId: string;
    subjectName: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room?: string;
    faculty?: string;
  }
): Promise<TimetableSlot> {
  const id = generateSafeId('slot');
  const payload = {
    id,
    uid,
    subjectId: input.subjectId,
    subjectName: clampStr(input.subjectName, 80, 'Class'),
    dayOfWeek: clampNum(Math.round(input.dayOfWeek), 0, 6, 1),
    startTime: clampStr(input.startTime, 10, '09:00'),
    endTime: clampStr(input.endTime, 10, '10:00'),
    room: clampStr(input.room, 48, ''),
    faculty: clampStr(input.faculty, 64, ''),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'timetable', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'timetable', id));
    return snap.data() as TimetableSlot;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/timetable/${id}`);
  }
}

export async function deleteTimetableSlot(uid: string, slotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'timetable', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/timetable/${slotId}`);
  }
}

export async function importReviewedTimetable(
  uid: string,
  draftSlots: ParsedTimetableDraftSlot[],
  existingSubjects: Subject[],
  defaultTargetPct: number
): Promise<{ createdSubjects: Subject[]; createdSlots: TimetableSlot[] }> {
  const subjectByLower = new Map<string, Subject>();
  existingSubjects.forEach((s) => subjectByLower.set(s.name.trim().toLowerCase(), s));

  const createdSubjects: Subject[] = [];
  const createdSlots: TimetableSlot[] = [];

  for (let i = 0; i < draftSlots.length; i++) {
    const slot = draftSlots[i];
    const cleanName = clampStr(slot.subjectName, 80);
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    let subj = subjectByLower.get(key);
    if (!subj) {
      subj = await createSubject(uid, {
        name: cleanName,
        room: slot.room,
        faculty: slot.faculty,
        targetPercentage: defaultTargetPct,
        color: SUBJECT_PALETTE[(existingSubjects.length + createdSubjects.length) % SUBJECT_PALETTE.length],
      });
      subjectByLower.set(key, subj);
      createdSubjects.push(subj);
    }

    const savedSlot = await createTimetableSlot(uid, {
      subjectId: subj.id,
      subjectName: subj.name,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room || subj.room,
      faculty: slot.faculty || subj.faculty,
    });
    createdSlots.push(savedSlot);
  }

  return { createdSubjects, createdSlots };
}

export async function recordAttendanceLog(
  uid: string,
  params: {
    subject: Subject;
    slotId: string;
    dateKey: string;
    status: AttendanceStatus;
    existingLog?: AttendanceLog | null;
  }
): Promise<{
  log: AttendanceLog;
  nextCounts: { attendedCount: number; bunkedCount: number; cancelledCount: number };
}> {
  const { subject, slotId, dateKey, status, existingLog } = params;
  const logId = existingLog?.id || `${subject.id}_${slotId || 'adhoc'}_${dateKey}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

  let attendedCount = subject.attendedCount;
  let bunkedCount = subject.bunkedCount;
  let cancelledCount = subject.cancelledCount;

  // Reverse previous status if re-marking the same slot today
  if (existingLog) {
    if (existingLog.status === 'attended') attendedCount = Math.max(0, attendedCount - 1);
    if (existingLog.status === 'bunked') bunkedCount = Math.max(0, bunkedCount - 1);
    if (existingLog.status === 'cancelled') cancelledCount = Math.max(0, cancelledCount - 1);
  }

  if (status === 'attended') attendedCount += 1;
  if (status === 'bunked') bunkedCount += 1;
  if (status === 'cancelled') cancelledCount += 1;

  const logRef = doc(db, 'users', uid, 'attendanceLogs', logId);
  const subjRef = doc(db, 'users', uid, 'subjects', subject.id);

  try {
    const batch = writeBatch(db);
    if (existingLog) {
      batch.update(logRef, { status, updatedAt: serverTimestamp() });
    } else {
      batch.set(logRef, {
        id: logId,
        uid,
        subjectId: subject.id,
        slotId: clampStr(slotId, 128, 'adhoc'),
        dateKey,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(subjRef, {
      attendedCount,
      bunkedCount,
      cancelledCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const snap = await getDoc(logRef);
    return {
      log: snap.data() as AttendanceLog,
      nextCounts: { attendedCount, bunkedCount, cancelledCount },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/attendanceLogs/${logId}`);
  }
}

export async function revertAttendanceLog(
  uid: string,
  params: {
    subjectId: string;
    logId: string;
    previousLog: AttendanceLog | null;
    previousCounts: { attendedCount: number; bunkedCount: number; cancelledCount: number };
  }
): Promise<void> {
  const logRef = doc(db, 'users', uid, 'attendanceLogs', params.logId);
  const subjRef = doc(db, 'users', uid, 'subjects', params.subjectId);
  try {
    const batch = writeBatch(db);
    if (params.previousLog) {
      batch.update(logRef, { status: params.previousLog.status, updatedAt: serverTimestamp() });
    } else {
      batch.delete(logRef);
    }
    batch.update(subjRef, {
      attendedCount: params.previousCounts.attendedCount,
      bunkedCount: params.previousCounts.bunkedCount,
      cancelledCount: params.previousCounts.cancelledCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/attendanceLogs/${params.logId}`);
  }
}

// ================= MEDICATIONS =================

export async function createMedication(
  uid: string,
  input: {
    name: string;
    dosage: string;
    schedule: string[];
    startDate?: string;
    endDate?: string;
    remainingPills: number;
    lowStockThreshold?: number;
    remindersEnabled?: boolean;
    notes?: string;
  }
): Promise<Medication> {
  const id = generateSafeId('med');
  const schedule = input.schedule.map((s) => clampStr(s, 32)).filter(Boolean).slice(0, 6);
  const payload = {
    id,
    uid,
    name: clampStr(input.name, 80, 'Medication'),
    dosage: clampStr(input.dosage, 60, '1 tablet'),
    schedule: schedule.length > 0 ? schedule : ['Morning'],
    startDate: clampStr(input.startDate, 20, ''),
    endDate: clampStr(input.endDate, 20, ''),
    remainingPills: clampNum(Math.round(input.remainingPills), 0, 10000, 30),
    lowStockThreshold: clampNum(Math.round(input.lowStockThreshold ?? 7), 0, 1000, 7),
    remindersEnabled: Boolean(input.remindersEnabled),
    notes: clampStr(input.notes, 200, ''),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'medications', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'medications', id));
    return snap.data() as Medication;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/medications/${id}`);
  }
}

export async function updateMedication(
  uid: string,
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
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, 80, 'Medication');
  if (updates.dosage !== undefined) payload.dosage = clampStr(updates.dosage, 60, '1 tablet');
  if (updates.schedule !== undefined) {
    const clean = updates.schedule.map((s) => clampStr(s, 32)).filter(Boolean).slice(0, 6);
    payload.schedule = clean.length > 0 ? clean : ['Morning'];
  }
  if (updates.startDate !== undefined) payload.startDate = clampStr(updates.startDate, 20, '');
  if (updates.endDate !== undefined) payload.endDate = clampStr(updates.endDate, 20, '');
  if (updates.remainingPills !== undefined)
    payload.remainingPills = clampNum(Math.round(updates.remainingPills), 0, 10000, 0);
  if (updates.lowStockThreshold !== undefined)
    payload.lowStockThreshold = clampNum(Math.round(updates.lowStockThreshold), 0, 1000, 7);
  if (updates.remindersEnabled !== undefined) payload.remindersEnabled = Boolean(updates.remindersEnabled);
  if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 200, '');
  try {
    await updateDoc(doc(db, 'users', uid, 'medications', medId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/medications/${medId}`);
  }
}

export async function deleteMedication(uid: string, medId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'medications', medId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/medications/${medId}`);
  }
}

export async function recordMedicationDose(
  uid: string,
  params: {
    medication: Medication;
    dateKey: string;
    slotLabel: string;
    status: MedicationLogStatus;
    existingLog?: MedicationLog | null;
  }
): Promise<{ log: MedicationLog; nextRemainingPills: number }> {
  const { medication, dateKey, slotLabel, status, existingLog } = params;
  const logId =
    existingLog?.id ||
    `${medication.id}_${dateKey}_${slotLabel}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

  let nextPills = medication.remainingPills;
  const wasTaken = existingLog?.status === 'taken';
  const nowTaken = status === 'taken';
  if (!wasTaken && nowTaken) {
    nextPills = Math.max(0, nextPills - 1);
  } else if (wasTaken && !nowTaken) {
    nextPills = Math.min(10000, nextPills + 1);
  }

  const loggedAtIso = new Date().toISOString();
  const logRef = doc(db, 'users', uid, 'medicationLogs', logId);
  const medRef = doc(db, 'users', uid, 'medications', medication.id);

  try {
    const batch = writeBatch(db);
    if (existingLog) {
      batch.update(logRef, { status, loggedAtIso, updatedAt: serverTimestamp() });
    } else {
      batch.set(logRef, {
        id: logId,
        uid,
        medicationId: medication.id,
        dateKey,
        slotLabel: clampStr(slotLabel, 32, 'Morning'),
        status,
        loggedAtIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (nextPills !== medication.remainingPills) {
      batch.update(medRef, { remainingPills: nextPills, updatedAt: serverTimestamp() });
    }
    await batch.commit();
    const snap = await getDoc(logRef);
    return { log: snap.data() as MedicationLog, nextRemainingPills: nextPills };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/medicationLogs/${logId}`);
  }
}

export async function revertMedicationDose(
  uid: string,
  params: {
    medicationId: string;
    logId: string;
    previousLog: MedicationLog | null;
    previousRemainingPills: number;
  }
): Promise<void> {
  const logRef = doc(db, 'users', uid, 'medicationLogs', params.logId);
  const medRef = doc(db, 'users', uid, 'medications', params.medicationId);
  try {
    const batch = writeBatch(db);
    if (params.previousLog) {
      batch.update(logRef, {
        status: params.previousLog.status,
        loggedAtIso: params.previousLog.loggedAtIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(logRef);
    }
    batch.update(medRef, {
      remainingPills: params.previousRemainingPills,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/medicationLogs/${params.logId}`);
  }
}

// ================= EXPENSES =================

export async function createExpense(
  uid: string,
  input: { title: string; amount: number; category: string; dateKey: string }
): Promise<Expense> {
  const id = generateSafeId('exp');
  const payload = {
    id,
    uid,
    title: clampStr(input.title, 100, 'Expense'),
    amount: clampNum(Number(input.amount), 0, 100000000, 0),
    category: clampStr(input.category, 48, 'General'),
    dateKey: clampStr(input.dateKey, 12, '2026-01-01'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'expenses', id));
    return snap.data() as Expense;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/expenses/${id}`);
  }
}

export async function deleteExpense(uid: string, expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/expenses/${expenseId}`);
  }
}

// ================= QUICK NOTES & VOICE BRAIN DUMP =================

export async function createQuickNote(
  uid: string,
  input: { content: string; source: 'text' | 'voice'; dateKey: string }
): Promise<QuickNote> {
  const id = generateSafeId('note');
  const payload = {
    id,
    uid,
    content: clampStr(input.content, 2000, 'Note'),
    source: input.source,
    dateKey: clampStr(input.dateKey, 12, '2026-01-01'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'notes', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'notes', id));
    return snap.data() as QuickNote;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/notes/${id}`);
  }
}

export async function deleteQuickNote(uid: string, noteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/notes/${noteId}`);
  }
}

// ================= DAILY WELLNESS LOG =================

export async function upsertWellnessLog(
  uid: string,
  input: {
    dateKey: string;
    waterGlasses: number;
    waterTarget: number;
    sleepHours: number;
    mood: number;
  }
): Promise<WellnessLog> {
  const logId = input.dateKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const ref = doc(db, 'users', uid, 'wellnessLogs', logId);
  const clean = {
    waterGlasses: clampNum(Math.round(input.waterGlasses), 0, 30, 0),
    waterTarget: clampNum(Math.round(input.waterTarget), 1, 30, 8),
    sleepHours: clampNum(Math.round(input.sleepHours * 2) / 2, 0, 24, 7.5),
    mood: clampNum(Math.round(input.mood), 1, 5, 4),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        id: logId,
        uid,
        dateKey: input.dateKey,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(ref);
    return snap.data() as WellnessLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wellnessLogs/${logId}`);
  }
}

// ================= PLANNED EVENTS (STUDY BLOCKS / WEEKLY SCHEDULE) =================

export async function createPlannedEvent(
  uid: string,
  input: {
    title: string;
    dateKey: string;
    startTime?: string;
    endTime?: string;
    lifeArea?: string;
    notes?: string;
    recurrence?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
    reminderMinutes?: number;
    eventType?: 'event' | 'deadline' | 'reminder' | 'task';
    completed?: boolean;
  }
): Promise<PlannedEvent> {
  const id = generateSafeId('evt');
  const payload = {
    id,
    uid,
    title: clampStr(input.title, 140, 'Scheduled Session'),
    dateKey: clampStr(input.dateKey, 12, '2026-01-01'),
    startTime: clampStr(input.startTime, 10, '16:00'),
    endTime: clampStr(input.endTime, 10, '17:00'),
    lifeArea: clampStr(input.lifeArea, 60, 'Personal'),
    notes: clampStr(input.notes, 300, ''),
    recurrence: input.recurrence || 'none',
    reminderMinutes: clampNum(Math.round(input.reminderMinutes ?? 0), 0, 10080, 0),
    eventType: input.eventType || 'event',
    completed: Boolean(input.completed),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'events', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'events', id));
    return snap.data() as PlannedEvent;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/events/${id}`);
  }
}

export async function updatePlannedEvent(
  uid: string,
  eventId: string,
  updates: Partial<{
    title: string;
    dateKey: string;
    startTime: string;
    endTime: string;
    lifeArea: string;
    notes: string;
    recurrence: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
    reminderMinutes: number;
    eventType: 'event' | 'deadline' | 'reminder' | 'task';
    completed: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Scheduled Session');
  if (updates.dateKey !== undefined) payload.dateKey = clampStr(updates.dateKey, 12, '2026-01-01');
  if (updates.startTime !== undefined) payload.startTime = clampStr(updates.startTime, 10, '16:00');
  if (updates.endTime !== undefined) payload.endTime = clampStr(updates.endTime, 10, '17:00');
  if (updates.lifeArea !== undefined) payload.lifeArea = clampStr(updates.lifeArea, 60, 'Personal');
  if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 300, '');
  if (updates.recurrence !== undefined) payload.recurrence = updates.recurrence;
  if (updates.reminderMinutes !== undefined)
    payload.reminderMinutes = clampNum(Math.round(updates.reminderMinutes), 0, 10080, 0);
  if (updates.eventType !== undefined) payload.eventType = updates.eventType;
  if (updates.completed !== undefined) payload.completed = Boolean(updates.completed);
  try {
    await updateDoc(doc(db, 'users', uid, 'events', eventId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/events/${eventId}`);
  }
}

export async function deletePlannedEvent(uid: string, eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/events/${eventId}`);
  }
}
