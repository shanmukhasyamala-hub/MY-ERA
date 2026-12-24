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
import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { DEFAULT_UNIVERSE_ID, getCompanionForTheme, getThemeConfig } from '../themes/themeConfig';
import type {
  CheckItem,
  CompanionTone,
  DreamCategory,
  NotificationPreferences,
  OnboardingDraft,
  UniverseId,
  UserGamificationState,
  UserGoal,
  UserHabit,
  UserProfile,
} from '../types';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function clampString(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizeStringList(list: string[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(list)) return [];
  const unique: string[] = [];
  for (const item of list) {
    const clean = clampString(item, maxLen);
    if (clean && !unique.includes(clean)) {
      unique.push(clean);
    }
    if (unique.length >= maxItems) break;
  }
  return unique;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const id = `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return id.slice(0, 128);
}

export function detectTimezone(): string {
  try {
    return clampString(Intl.DateTimeFormat().resolvedOptions().timeZone, 64, 'UTC');
  } catch {
    return 'UTC';
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (!VALID_ID_REGEX.test(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  selectedUniverse?: UniverseId;
  companionArchetype?: string;
  onboardingCompleted?: boolean;
  onboardingSkipped?: boolean;
  draft?: Partial<OnboardingDraft>;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const theme = getThemeConfig(params.selectedUniverse || params.draft?.selectedUniverse || DEFAULT_UNIVERSE_ID);
  const companion = getCompanionForTheme(
    theme,
    params.companionArchetype || params.draft?.companionArchetype
  );

  const payload: Record<string, unknown> = {
    uid: params.uid,
    email: clampString(params.email, 254, 'user@myera.app'),
    displayName: clampString(params.displayName || params.draft?.displayName, 80, 'Explorer'),
    timezone: clampString(params.draft?.timezone || detectTimezone(), 64, 'UTC'),
    language: clampString(params.draft?.language, 32, 'English'),
    interests: sanitizeStringList(params.draft?.interests, 12, 48),
    selectedUniverse: theme.id,
    companionArchetype: clampString(companion.id, 64, theme.defaultCompanionId),
    lifeAreas: sanitizeStringList(params.draft?.lifeAreas, 12, 48),
    habitPreferences: sanitizeStringList(params.draft?.habitPreferences, 12, 64),
    attendanceTarget: clampNumber(params.draft?.attendanceTarget ?? 75, 0, 100, 75),
    monthlyBudget: clampNumber(params.draft?.monthlyBudget ?? 1000, 0, 100000000, 1000),
    currency: clampString(params.draft?.currency, 8, 'USD'),
    onboardingCompleted: Boolean(params.onboardingCompleted),
    onboardingSkipped: Boolean(params.onboardingSkipped),
    chiptuneAudioEnabled: false,
    customCursorEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.photoURL) {
    payload.photoURL = clampString(params.photoURL, 500);
  }
  if (params.draft?.birthday) {
    payload.birthday = clampString(params.draft.birthday, 20);
  }

  try {
    await setDoc(doc(db, 'users', params.uid), payload);
    const fresh = await getDoc(doc(db, 'users', params.uid));
    return fresh.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserThemePreferences(
  uid: string,
  updates: {
    selectedUniverse?: UniverseId;
    companionArchetype?: string;
    chiptuneAudioEnabled?: boolean;
    customCursorEnabled?: boolean;
    ambient3dEnabled?: boolean;
    sfxEnabled?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.selectedUniverse !== undefined) {
    payload.selectedUniverse = getThemeConfig(updates.selectedUniverse).id;
  }
  if (updates.companionArchetype !== undefined) {
    payload.companionArchetype = clampString(updates.companionArchetype, 64, 'nova');
  }
  if (updates.chiptuneAudioEnabled !== undefined) {
    payload.chiptuneAudioEnabled = Boolean(updates.chiptuneAudioEnabled);
  }
  if (updates.customCursorEnabled !== undefined) {
    payload.customCursorEnabled = Boolean(updates.customCursorEnabled);
  }
  if (updates.ambient3dEnabled !== undefined) {
    payload.ambient3dEnabled = Boolean(updates.ambient3dEnabled);
  }
  if (updates.sfxEnabled !== undefined) {
    payload.sfxEnabled = Boolean(updates.sfxEnabled);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  updates: Partial<{
    email: string;
    displayName: string;
    photoURL: string;
    birthday: string;
    timezone: string;
    language: string;
    interests: string[];
    selectedUniverse: UniverseId;
    companionArchetype: string;
    lifeAreas: string[];
    habitPreferences: string[];
    attendanceTarget: number;
    monthlyBudget: number;
    currency: string;
    onboardingCompleted: boolean;
    onboardingSkipped: boolean;
    chiptuneAudioEnabled: boolean;
    customCursorEnabled: boolean;
    lifeXp: number;
    semesterStartDate: string;
    semesterEndDate: string;
    nextExamName: string;
    nextExamDate: string;
    dashboardLayout: string[];
    hiddenWidgets: string[];
    notificationPreferences: NotificationPreferences;
    companionVoiceEnabled: boolean;
    companionTone: CompanionTone;
    financeMode: 'manual' | 'aa-coming-soon';
    privacyAiContextEnabled: boolean;
    ambient3dEnabled: boolean;
    sfxEnabled: boolean;
    gamification: UserGamificationState;
  }>
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.email !== undefined) {
    payload.email = clampString(updates.email, 254, 'user@myera.app');
  }
  if (updates.displayName !== undefined) {
    payload.displayName = clampString(updates.displayName, 80, 'Explorer');
  }
  if (updates.photoURL !== undefined) {
    const rawUrl = (updates.photoURL ?? '').trim();
    if (!rawUrl || /^https?:\/\//i.test(rawUrl)) {
      payload.photoURL = rawUrl.slice(0, 500);
    }
  }
  if (updates.birthday !== undefined) {
    payload.birthday = clampString(updates.birthday, 20);
  }
  if (updates.timezone !== undefined) {
    payload.timezone = clampString(updates.timezone, 64, 'UTC');
  }
  if (updates.language !== undefined) {
    payload.language = clampString(updates.language, 32, 'English');
  }
  if (updates.interests !== undefined) {
    payload.interests = sanitizeStringList(updates.interests, 12, 48);
  }
  if (updates.selectedUniverse !== undefined) {
    payload.selectedUniverse = getThemeConfig(updates.selectedUniverse).id;
  }
  if (updates.companionArchetype !== undefined) {
    payload.companionArchetype = clampString(updates.companionArchetype, 64, 'nova');
  }
  if (updates.lifeAreas !== undefined) {
    payload.lifeAreas = sanitizeStringList(updates.lifeAreas, 12, 48);
  }
  if (updates.habitPreferences !== undefined) {
    payload.habitPreferences = sanitizeStringList(updates.habitPreferences, 12, 64);
  }
  if (updates.attendanceTarget !== undefined) {
    payload.attendanceTarget = clampNumber(updates.attendanceTarget, 0, 100, 75);
  }
  if (updates.monthlyBudget !== undefined) {
    payload.monthlyBudget = clampNumber(updates.monthlyBudget, 0, 100000000, 1000);
  }
  if (updates.currency !== undefined) {
    payload.currency = clampString(updates.currency, 8, 'USD');
  }
  if (updates.onboardingCompleted !== undefined) {
    payload.onboardingCompleted = Boolean(updates.onboardingCompleted);
  }
  if (updates.onboardingSkipped !== undefined) {
    payload.onboardingSkipped = Boolean(updates.onboardingSkipped);
  }
  if (updates.chiptuneAudioEnabled !== undefined) {
    payload.chiptuneAudioEnabled = Boolean(updates.chiptuneAudioEnabled);
  }
  if (updates.customCursorEnabled !== undefined) {
    payload.customCursorEnabled = Boolean(updates.customCursorEnabled);
  }
  if (updates.lifeXp !== undefined) {
    payload.lifeXp = clampNumber(updates.lifeXp, 0, 10000000, 0);
  }
  if (updates.semesterStartDate !== undefined) {
    payload.semesterStartDate = clampString(updates.semesterStartDate, 20, '');
  }
  if (updates.semesterEndDate !== undefined) {
    payload.semesterEndDate = clampString(updates.semesterEndDate, 20, '');
  }
  if (updates.nextExamName !== undefined) {
    payload.nextExamName = clampString(updates.nextExamName, 80, '');
  }
  if (updates.nextExamDate !== undefined) {
    payload.nextExamDate = clampString(updates.nextExamDate, 20, '');
  }
  if (updates.dashboardLayout !== undefined) {
    payload.dashboardLayout = sanitizeStringList(updates.dashboardLayout, 6, 32);
  }
  if (updates.hiddenWidgets !== undefined) {
    payload.hiddenWidgets = sanitizeStringList(updates.hiddenWidgets, 6, 32);
  }
  if (updates.notificationPreferences !== undefined) {
    payload.notificationPreferences = updates.notificationPreferences;
  }
  if (updates.companionVoiceEnabled !== undefined) {
    payload.companionVoiceEnabled = Boolean(updates.companionVoiceEnabled);
  }
  if (updates.companionTone !== undefined) {
    payload.companionTone = updates.companionTone;
  }
  if (updates.financeMode !== undefined) {
    payload.financeMode = updates.financeMode;
  }
  if (updates.privacyAiContextEnabled !== undefined) {
    payload.privacyAiContextEnabled = Boolean(updates.privacyAiContextEnabled);
  }
  if (updates.ambient3dEnabled !== undefined) {
    payload.ambient3dEnabled = Boolean(updates.ambient3dEnabled);
  }
  if (updates.sfxEnabled !== undefined) {
    payload.sfxEnabled = Boolean(updates.sfxEnabled);
  }
  if (updates.gamification !== undefined) {
    payload.gamification = {
      claimedMissionKeys: sanitizeStringList(
        updates.gamification.claimedMissionKeys || [],
        120,
        64
      ),
      equippedDecorations: sanitizeStringList(
        updates.gamification.equippedDecorations || [],
        40,
        64
      ),
      pinnedBadges: sanitizeStringList(
        updates.gamification.pinnedBadges || [],
        6,
        64
      ),
    };
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadUserAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP image.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Avatar image must be 2 MB or smaller.');
  }
  const avatarRef = storageRef(storage, `users/${uid}/avatar/profile_${Date.now()}`);
  await uploadBytes(avatarRef, file, { contentType: file.type });
  return getDownloadURL(avatarRef);
}

// --- Goals CRUD under users/{uid}/goals ---

export async function listUserGoals(uid: string): Promise<UserGoal[]> {
  const path = `users/${uid}/goals`;
  try {
    const q = query(
      collection(db, 'users', uid, 'goals'),
      where('uid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserGoal)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserGoal(
  uid: string,
  input: {
    title: string;
    lifeArea: string;
    targetDate?: string;
    category?: DreamCategory;
    notes?: string;
    imageUrl?: string;
    boardOrder?: number;
    milestones?: CheckItem[];
  }
): Promise<UserGoal> {
  const goalId = generateSafeId('goal');
  const path = `users/${uid}/goals/${goalId}`;
  const cleanMilestones = (input.milestones || []).slice(0, 15).map((m, idx) => ({
    id: clampString(m.id, 48, `ms_${idx + 1}`),
    title: clampString(m.title, 120, 'Milestone'),
    done: Boolean(m.done),
  }));
  const payload: Record<string, unknown> = {
    id: goalId,
    uid,
    title: clampString(input.title, 140, 'Untitled Goal'),
    lifeArea: clampString(input.lifeArea, 60, 'Personal Growth'),
    targetDate: clampString(input.targetDate, 20, ''),
    progress: 0,
    status: 'active' as const,
    category: input.category || 'short-term',
    notes: clampString(input.notes, 2000, ''),
    imageUrl: (input.imageUrl || '').slice(0, 120000),
    boardOrder: clampNumber(input.boardOrder ?? 0, 0, 10000, 0),
    milestones: cleanMilestones,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'goals', goalId), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'goals', goalId));
    return fresh.data() as UserGoal;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserGoalProgress(
  uid: string,
  goalId: string,
  progress: number,
  status: 'active' | 'completed' | 'archived'
): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      progress: clampNumber(progress, 0, 100, 0),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserGoalDetails(
  uid: string,
  goalId: string,
  updates: Partial<{
    title: string;
    lifeArea: string;
    targetDate: string;
    progress: number;
    status: 'active' | 'completed' | 'archived';
    category: DreamCategory;
    notes: string;
    imageUrl: string;
    boardOrder: number;
    milestones: CheckItem[];
  }>
): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampString(updates.title, 140, 'Untitled Goal');
  if (updates.lifeArea !== undefined) payload.lifeArea = clampString(updates.lifeArea, 60, 'Personal');
  if (updates.targetDate !== undefined) payload.targetDate = clampString(updates.targetDate, 20, '');
  if (updates.progress !== undefined) payload.progress = clampNumber(updates.progress, 0, 100, 0);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.notes !== undefined) payload.notes = clampString(updates.notes, 2000, '');
  if (updates.imageUrl !== undefined) payload.imageUrl = (updates.imageUrl || '').slice(0, 120000);
  if (updates.boardOrder !== undefined)
    payload.boardOrder = clampNumber(updates.boardOrder, 0, 10000, 0);
  if (updates.milestones !== undefined) {
    payload.milestones = updates.milestones.slice(0, 15).map((m, idx) => ({
      id: clampString(m.id, 48, `ms_${idx + 1}`),
      title: clampString(m.title, 120, 'Milestone'),
      done: Boolean(m.done),
    }));
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Habits CRUD under users/{uid}/habits ---

export async function listUserHabits(uid: string): Promise<UserHabit[]> {
  const path = `users/${uid}/habits`;
  try {
    const q = query(
      collection(db, 'users', uid, 'habits'),
      where('uid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserHabit)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserHabit(
  uid: string,
  input: { title: string; cadence?: 'daily' | 'weekdays' | 'weekly' }
): Promise<UserHabit> {
  const habitId = generateSafeId('habit');
  const path = `users/${uid}/habits/${habitId}`;
  const payload = {
    id: habitId,
    uid,
    title: clampString(input.title, 100, 'Daily Habit'),
    cadence: input.cadence || ('daily' as const),
    streak: 0,
    completedToday: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'habits', habitId), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'habits', habitId));
    return fresh.data() as UserHabit;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleUserHabitToday(
  uid: string,
  habitId: string,
  completedToday: boolean,
  streak: number
): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
      completedToday,
      streak: clampNumber(streak, 0, 10000, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserHabit(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Full Account Data Export (JSON & CSV) & Complete Cleanup under users/{uid} ---

const ALL_USER_SUBCOLLECTIONS = [
  'goals',
  'habits',
  'habitLogs',
  'tasks',
  'subjects',
  'timetable',
  'attendanceLogs',
  'medications',
  'medicationLogs',
  'expenses',
  'notes',
  'wellnessLogs',
  'events',
  'aiConversations',
  'dailyLogs',
  'studySessions',
  'healthLogs',
  'projects',
  'memories',
  'budgets',
  'transactions',
  'bankConnections',
  'diaryVault',
  'diaryEntries',
  'notifications',
  'devices',
] as const;

function serializeTimestamps(value: unknown): unknown {
  if (value && typeof value === 'object') {
    if ('toDate' in value && typeof (value as { toDate?: unknown }).toDate === 'function') {
      try {
        return (value as { toDate: () => Date }).toDate().toISOString();
      } catch {
        return null;
      }
    }
    if (Array.isArray(value)) {
      return value.map(serializeTimestamps);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeTimestamps(v);
    }
    return out;
  }
  return value;
}

export interface UserExportBundle {
  exportedAtIso: string;
  app: 'MY ERA';
  uid: string;
  note: string;
  profile: Record<string, unknown> | null;
  collections: Record<string, Record<string, unknown>[]>;
}

export async function exportAllUserDataBundle(uid: string): Promise<UserExportBundle> {
  const profileSnap = await getDoc(doc(db, 'users', uid));
  const collections: Record<string, Record<string, unknown>[]> = {};

  const snaps = await Promise.all(
    ALL_USER_SUBCOLLECTIONS.map(async (sub) => {
      try {
        const snap = await getDocs(
          query(collection(db, 'users', uid, sub), where('uid', '==', uid), limit(300))
        );
        return {
          sub,
          docs: snap.docs.map((d) => serializeTimestamps(d.data()) as Record<string, unknown>),
        };
      } catch {
        return { sub, docs: [] as Record<string, unknown>[] };
      }
    })
  );

  for (const { sub, docs } of snaps) {
    collections[sub] = docs;
  }

  return {
    exportedAtIso: new Date().toISOString(),
    app: 'MY ERA',
    uid,
    note: 'Secret Diary entries remain AES-GCM encrypted ciphertext as stored in Firestore. No plaintext passphrases or encryption keys are ever exported.',
    profile: profileSnap.exists()
      ? (serializeTimestamps(profileSnap.data()) as Record<string, unknown>)
      : null,
    collections,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  // Mitigate spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildUserDataCsv(bundle: UserExportBundle): string {
  const rows: string[][] = [
    ['Collection', 'ID', 'Title / Name', 'Category / Status', 'Date', 'Amount / Metric', 'Details'],
  ];

  const pushRows = (
    col: string,
    mapper: (docData: Record<string, unknown>) => [string, string, string, string, string, string]
  ) => {
    for (const item of bundle.collections[col] || []) {
      rows.push([col, ...mapper(item)]);
    }
  };

  pushRows('tasks', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    `${d.priority ?? ''} · ${d.completed ? 'Done' : 'Open'}`,
    String(d.dueDate ?? ''),
    `${d.xpReward ?? 0} XP`,
    String(d.lifeArea ?? ''),
  ]);
  pushRows('habits', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    String(d.cadence ?? ''),
    String(d.lastCompletedDate ?? ''),
    `${d.streak ?? 0} streak`,
    d.completedToday ? 'Completed today' : 'Pending',
  ]);
  pushRows('goals', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    String(d.status ?? ''),
    String(d.targetDate ?? ''),
    `${d.progress ?? 0}%`,
    String(d.lifeArea ?? ''),
  ]);
  pushRows('transactions', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    `${d.type ?? ''} · ${d.category ?? ''}`,
    String(d.dateKey ?? ''),
    String(d.amount ?? 0),
    String(d.paymentMethod ?? ''),
  ]);
  pushRows('budgets', (d) => [
    String(d.id ?? ''),
    String(d.name ?? ''),
    `${d.kind ?? ''} · ${d.category ?? ''}`,
    String(d.monthKey ?? d.targetDate ?? ''),
    `${d.savedAmount ?? 0} / ${d.limitAmount ?? 0}`,
    '',
  ]);
  pushRows('subjects', (d) => [
    String(d.id ?? ''),
    String(d.name ?? ''),
    String(d.code ?? ''),
    '',
    `Attended ${d.attendedCount ?? 0} / Bunked ${d.bunkedCount ?? 0}`,
    String(d.faculty ?? ''),
  ]);
  pushRows('medications', (d) => [
    String(d.id ?? ''),
    String(d.name ?? ''),
    String(d.dosage ?? ''),
    String(d.startDate ?? ''),
    `${d.remainingPills ?? 0} left`,
    String(d.notes ?? ''),
  ]);
  pushRows('events', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    String(d.eventType ?? 'event'),
    `${d.dateKey ?? ''} ${d.startTime ?? ''}`,
    String(d.recurrence ?? 'none'),
    String(d.notes ?? ''),
  ]);
  pushRows('projects', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    `${d.category ?? ''} · ${d.status ?? ''}`,
    String(d.deadline ?? ''),
    `${d.progress ?? 0}%`,
    String(d.notes ?? ''),
  ]);
  pushRows('memories', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    String(d.category ?? ''),
    String(d.dateKey ?? ''),
    `Mood ${d.mood ?? ''}`,
    String(d.caption ?? ''),
  ]);
  pushRows('notifications', (d) => [
    String(d.id ?? ''),
    String(d.title ?? ''),
    String(d.type ?? ''),
    String(d.createdAt ?? ''),
    d.read ? 'Read' : 'Unread',
    String(d.body ?? ''),
  ]);

  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

async function deleteStorageFolderBestEffort(folderPath: string): Promise<void> {
  try {
    const res = await listAll(storageRef(storage, folderPath));
    await Promise.allSettled(res.items.map((itemRef) => deleteObject(itemRef)));
    await Promise.allSettled(
      res.prefixes.map((subFolder) => deleteStorageFolderBestEffort(subFolder.fullPath))
    );
  } catch {
    // Ignore missing folders or storage rules when empty
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const rootPath = `users/${uid}`;
  try {
    const snaps = await Promise.all(
      ALL_USER_SUBCOLLECTIONS.map((sub) =>
        getDocs(query(collection(db, 'users', uid, sub), where('uid', '==', uid), limit(300)))
      )
    );

    // Collect explicit diary storage paths for deterministic blob deletion
    const storagePaths: string[] = [];
    const diaryIdx = ALL_USER_SUBCOLLECTIONS.indexOf('diaryEntries');
    if (diaryIdx >= 0) {
      for (const d of snaps[diaryIdx].docs) {
        const data = d.data() as { storagePaths?: unknown };
        if (Array.isArray(data.storagePaths)) {
          for (const p of data.storagePaths) {
            if (typeof p === 'string' && p.startsWith(`users/${uid}/`)) {
              storagePaths.push(p);
            }
          }
        }
      }
    }

    // Delete all Firebase Storage blobs under users/{uid}/diary and users/{uid}/avatar
    await Promise.allSettled([
      ...storagePaths.map((p) => deleteObject(storageRef(storage, p))),
      deleteStorageFolderBestEffort(`users/${uid}/diary`),
      deleteStorageFolderBestEffort(`users/${uid}/avatar`),
    ]);

    const refs = snaps.flatMap((s) => s.docs.map((d) => d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, rootPath);
  }
}
