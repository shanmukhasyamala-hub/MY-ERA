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
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { generateSafeId } from './userService';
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

function clampStr(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampNum(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function sanitizeCheckItems(items: CheckItem[] | undefined, maxItems: number): CheckItem[] {
  if (!Array.isArray(items)) return [];
  return items.slice(0, maxItems).map((item, idx) => {
    const clean: CheckItem = {
      id: clampStr(item.id, 48, `chk_${idx + 1}`),
      title: clampStr(item.title, 120, 'Item'),
      done: Boolean(item.done),
    };
    if (item.targetDate) {
      clean.targetDate = clampStr(item.targetDate, 20, '');
    }
    return clean;
  });
}

function sanitizeTags(tags: string[] | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  const out: string[] = [];
  for (const t of tags) {
    const clean = clampStr(t, 32);
    if (clean && !out.includes(clean)) out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

// ================= IMAGE UPLOAD (FIREBASE STORAGE WITH COMPACT FALLBACK) =================

async function compressImageToDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl.slice(0, 115000));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export async function uploadUserImage(
  uid: string,
  folder: 'dreams' | 'memories',
  file: File
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Image must be smaller than 6 MB.');
  }

  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'jpg';
  const fileId = generateSafeId('img');
  const path = `users/${uid}/${folder}/${fileId}.${ext}`;

  try {
    const fileRef = storageRef(storage, path);
    await uploadBytes(fileRef, file, { contentType: file.type });
    const url = await getDownloadURL(fileRef);
    return url;
  } catch {
    // Graceful fallback if Firebase Storage bucket rules are not yet enabled in the project
    return compressImageToDataUrl(file, 560, 0.7);
  }
}

// ================= BULK HYDRATION FOR PHASE 4 COLLECTIONS =================

async function safeList<T>(uid: string, sub: string, maxRows = 120): Promise<T[]> {
  try {
    const q = query(
      collection(db, 'users', uid, sub),
      where('uid', '==', uid),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/${sub}`);
  }
}

export async function loadAllPhase4Collections(uid: string) {
  const [dailyLogs, studySessions, healthLogs, projects, memories] = await Promise.all([
    safeList<DailyLog>(uid, 'dailyLogs', 120),
    safeList<StudySession>(uid, 'studySessions', 150),
    safeList<HealthLog>(uid, 'healthLogs', 120),
    safeList<Project>(uid, 'projects', 80),
    safeList<Memory>(uid, 'memories', 200),
  ]);

  return {
    dailyLogs: dailyLogs.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    studySessions: studySessions.sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    ),
    healthLogs: healthLogs.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    projects: projects.sort(
      (a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
    ),
    memories: memories.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
  };
}

// ================= 1. MY DAY (users/{uid}/dailyLogs) =================

export async function upsertDailyLog(
  uid: string,
  input: {
    dateKey: string;
    brainDump: string;
    personalNotes: string;
    mood: number;
    energy: number;
    focus: number;
    stress: number;
    waterGlasses: number;
    workoutMinutes: number;
    activitySummary: string;
    minimumMode: boolean;
    sideQuests: CheckItem[];
  }
): Promise<DailyLog> {
  const logId = input.dateKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const ref = doc(db, 'users', uid, 'dailyLogs', logId);
  const clean = {
    brainDump: clampStr(input.brainDump, 4000, ''),
    personalNotes: clampStr(input.personalNotes, 4000, ''),
    mood: clampNum(Math.round(input.mood), 1, 5, 4),
    energy: clampNum(Math.round(input.energy), 1, 5, 3),
    focus: clampNum(Math.round(input.focus), 1, 5, 3),
    stress: clampNum(Math.round(input.stress), 1, 5, 2),
    waterGlasses: clampNum(Math.round(input.waterGlasses), 0, 30, 0),
    workoutMinutes: clampNum(Math.round(input.workoutMinutes), 0, 600, 0),
    activitySummary: clampStr(input.activitySummary, 240, ''),
    minimumMode: Boolean(input.minimumMode),
    sideQuests: sanitizeCheckItems(input.sideQuests, 12),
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
    return snap.data() as DailyLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/dailyLogs/${logId}`);
  }
}

// ================= 3. MY EDUCATION EXTRAS (users/{uid}/studySessions) =================

export async function createStudySession(
  uid: string,
  input: {
    subjectId?: string;
    subjectName: string;
    kind: StudySessionKind;
    title: string;
    notes?: string;
    durationMinutes?: number;
    dueDate?: string;
    dateKey: string;
    completed?: boolean;
    priority?: 'high' | 'medium' | 'low';
  }
): Promise<StudySession> {
  const id = generateSafeId('study');
  const payload = {
    id,
    uid,
    subjectId: clampStr(input.subjectId, 128, ''),
    subjectName: clampStr(input.subjectName, 80, 'General'),
    kind: input.kind,
    title: clampStr(input.title, 140, 'Study Session'),
    notes: clampStr(input.notes, 4000, ''),
    durationMinutes: clampNum(Math.round(input.durationMinutes ?? 0), 0, 600, 0),
    dueDate: clampStr(input.dueDate, 20, ''),
    dateKey: clampStr(input.dateKey, 12, '2026-01-01'),
    completed: Boolean(input.completed),
    priority: input.priority || 'medium',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'studySessions', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'studySessions', id));
    return snap.data() as StudySession;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/studySessions/${id}`);
  }
}

export async function updateStudySession(
  uid: string,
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
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.subjectId !== undefined) payload.subjectId = clampStr(updates.subjectId, 128, '');
  if (updates.subjectName !== undefined)
    payload.subjectName = clampStr(updates.subjectName, 80, 'General');
  if (updates.kind !== undefined) payload.kind = updates.kind;
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Study Session');
  if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 4000, '');
  if (updates.durationMinutes !== undefined)
    payload.durationMinutes = clampNum(Math.round(updates.durationMinutes), 0, 600, 0);
  if (updates.dueDate !== undefined) payload.dueDate = clampStr(updates.dueDate, 20, '');
  if (updates.dateKey !== undefined) payload.dateKey = clampStr(updates.dateKey, 12, '2026-01-01');
  if (updates.completed !== undefined) payload.completed = Boolean(updates.completed);
  if (updates.priority !== undefined) payload.priority = updates.priority;

  try {
    await updateDoc(doc(db, 'users', uid, 'studySessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/studySessions/${sessionId}`);
  }
}

export async function deleteStudySession(uid: string, sessionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'studySessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/studySessions/${sessionId}`);
  }
}

// ================= 4. MY WELLNESS EXTRAS (users/{uid}/healthLogs) =================

export async function upsertHealthLog(
  uid: string,
  input: {
    dateKey: string;
    sleepHours: number;
    waterGlasses: number;
    waterTarget: number;
    workoutMinutes: number;
    workoutType: string;
    steps: number;
    activityMinutes: number;
    mood: number;
    energy: number;
    stress: number;
    wellnessGoal: string;
    healthReminder: string;
    cycleTrackingEnabled: boolean;
    cyclePhase: CyclePhase;
    cycleDay: number;
    cycleNotes: string;
  }
): Promise<HealthLog> {
  const logId = input.dateKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const ref = doc(db, 'users', uid, 'healthLogs', logId);
  const clean = {
    sleepHours: clampNum(Math.round(input.sleepHours * 2) / 2, 0, 24, 7.5),
    waterGlasses: clampNum(Math.round(input.waterGlasses), 0, 30, 0),
    waterTarget: clampNum(Math.round(input.waterTarget), 1, 30, 8),
    workoutMinutes: clampNum(Math.round(input.workoutMinutes), 0, 600, 0),
    workoutType: clampStr(input.workoutType, 80, ''),
    steps: clampNum(Math.round(input.steps), 0, 200000, 0),
    activityMinutes: clampNum(Math.round(input.activityMinutes), 0, 1440, 0),
    mood: clampNum(Math.round(input.mood), 1, 5, 4),
    energy: clampNum(Math.round(input.energy), 1, 5, 3),
    stress: clampNum(Math.round(input.stress), 1, 5, 2),
    wellnessGoal: clampStr(input.wellnessGoal, 140, ''),
    healthReminder: clampStr(input.healthReminder, 140, ''),
    cycleTrackingEnabled: Boolean(input.cycleTrackingEnabled),
    cyclePhase: input.cyclePhase || ('' as CyclePhase),
    cycleDay: clampNum(Math.round(input.cycleDay), 0, 60, 0),
    cycleNotes: clampStr(input.cycleNotes, 500, ''),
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
    return snap.data() as HealthLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/healthLogs/${logId}`);
  }
}

// ================= 5. MY PROJECTS (users/{uid}/projects) =================

export async function createProject(
  uid: string,
  input: {
    title: string;
    category: ProjectCategory;
    status?: ProjectStatus;
    priority?: 'high' | 'medium' | 'low';
    deadline?: string;
    notes?: string;
    progress?: number;
    tasks?: CheckItem[];
    milestones?: CheckItem[];
  }
): Promise<Project> {
  const id = generateSafeId('proj');
  const payload = {
    id,
    uid,
    title: clampStr(input.title, 120, 'Untitled Project'),
    category: input.category,
    status: input.status || ('todo' as ProjectStatus),
    priority: input.priority || 'medium',
    deadline: clampStr(input.deadline, 20, ''),
    notes: clampStr(input.notes, 3000, ''),
    progress: clampNum(Math.round(input.progress ?? 0), 0, 100, 0),
    tasks: sanitizeCheckItems(input.tasks, 25),
    milestones: sanitizeCheckItems(input.milestones, 15),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'projects', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'projects', id));
    return snap.data() as Project;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/projects/${id}`);
  }
}

export async function updateProject(
  uid: string,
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
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 120, 'Untitled Project');
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.deadline !== undefined) payload.deadline = clampStr(updates.deadline, 20, '');
  if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 3000, '');
  if (updates.progress !== undefined)
    payload.progress = clampNum(Math.round(updates.progress), 0, 100, 0);
  if (updates.tasks !== undefined) payload.tasks = sanitizeCheckItems(updates.tasks, 25);
  if (updates.milestones !== undefined)
    payload.milestones = sanitizeCheckItems(updates.milestones, 15);

  try {
    await updateDoc(doc(db, 'users', uid, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/projects/${projectId}`);
  }
}

export async function deleteProject(uid: string, projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/projects/${projectId}`);
  }
}

// ================= 7. MY MEMORIES & WRAPPED (users/{uid}/memories) =================

export async function createMemory(
  uid: string,
  input: {
    title: string;
    dateKey: string;
    category: MemoryCategory;
    mood: number;
    caption?: string;
    imageUrl?: string;
    tags?: string[];
    highlight?: boolean;
  }
): Promise<Memory> {
  const id = generateSafeId('mem');
  const safeDate = clampStr(input.dateKey, 12, '2026-01-01');
  const monthKey = safeDate.slice(0, 7);
  const parsedYear = Number(safeDate.slice(0, 4));
  const year = Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2200 ? parsedYear : 2026;

  const payload = {
    id,
    uid,
    title: clampStr(input.title, 140, 'Saved Moment'),
    dateKey: safeDate,
    monthKey,
    year,
    category: input.category,
    mood: clampNum(Math.round(input.mood), 1, 5, 4),
    caption: clampStr(input.caption, 2000, ''),
    imageUrl: (input.imageUrl || '').slice(0, 120000),
    tags: sanitizeTags(input.tags),
    highlight: Boolean(input.highlight),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'memories', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'memories', id));
    return snap.data() as Memory;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/memories/${id}`);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  updates: Partial<
    Pick<
      Memory,
      'title' | 'dateKey' | 'category' | 'mood' | 'caption' | 'imageUrl' | 'tags' | 'highlight'
    >
  >
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Saved Moment');
  if (updates.dateKey !== undefined) {
    const safeDate = clampStr(updates.dateKey, 12, '2026-01-01');
    payload.dateKey = safeDate;
    payload.monthKey = safeDate.slice(0, 7);
    const y = Number(safeDate.slice(0, 4));
    if (Number.isInteger(y) && y >= 1900 && y <= 2200) payload.year = y;
  }
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.mood !== undefined) payload.mood = clampNum(Math.round(updates.mood), 1, 5, 4);
  if (updates.caption !== undefined) payload.caption = clampStr(updates.caption, 2000, '');
  if (updates.imageUrl !== undefined) payload.imageUrl = (updates.imageUrl || '').slice(0, 120000);
  if (updates.tags !== undefined) payload.tags = sanitizeTags(updates.tags);
  if (updates.highlight !== undefined) payload.highlight = Boolean(updates.highlight);

  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/memories/${memoryId}`);
  }
}

export async function deleteMemory(uid: string, memoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/memories/${memoryId}`);
  }
}
