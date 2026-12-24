import type { Timestamp } from 'firebase/firestore';

export type UniverseId =
  | 'retro-arcade'
  | 'space-odyssey'
  | 'pastel-scrapbook'
  | 'comic-heroes'
  | 'enchanted-studio'
  | 'alpine-chalet'
  | 'vinyl-shop'
  | 'storybook-treehouse'
  | 'parisian-bakery'
  | 'cat-mouse-chase';

export type AppStage = 'opening' | 'universe-select' | 'auth' | 'onboarding' | 'app';

export type WorkspaceView =
  | 'overview'
  | 'day'
  | 'journey'
  | 'tasks'
  | 'education'
  | 'wellness'
  | 'habits'
  | 'projects'
  | 'goals'
  | 'memories'
  | 'money'
  | 'diary'
  | 'rewards'
  | 'notifications'
  | 'universes'
  | 'account';

export type BentoWidgetId =
  | 'quests'
  | 'money'
  | 'education'
  | 'wellness'
  | 'habits'
  | 'notes';

export const DEFAULT_BENTO_LAYOUT: BentoWidgetId[] = [
  'quests',
  'money',
  'education',
  'wellness',
  'habits',
  'notes',
];

export interface CompanionArchetype {
  id: string;
  name: string;
  role: string;
  greeting: string;
  tips: string[];
  accentColor: string;
  secondaryColor: string;
}

export interface ThemePalette {
  isDark: boolean;
  canvas: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  accentSoft: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  headerBg: string;
  headerText: string;
  headerMuted: string;
  dockBg: string;
  dockBorder: string;
  dockText: string;
  cardShadow: string;
  sceneBg: string;
}

export interface ThemeVocabulary {
  goals: string;
  goalSingular: string;
  habits: string;
  habitSingular: string;
  tasks: string;
  streakUnit: string;
  progressLabel: string;
  budgetLabel: string;
  attendanceLabel: string;
  loadingPhrase: string;
  emptyGoalsTitle: string;
  emptyGoalsBody: string;
  emptyHabitsTitle: string;
  emptyHabitsBody: string;
  mechanicTitle: string;
  mechanicDescription: string;
  wowTitle: string;
  wowSubtitle: string;
  keywords: string[];
}

export interface ThemeCursorConfig {
  label: string;
  svgDataUri: string;
  hotspotX: number;
  hotspotY: number;
  trailColor: string;
  trailShape: 'pixel' | 'star' | 'ribbon' | 'spark' | 'firefly' | 'compass' | 'note' | 'leaf' | 'crumb' | 'cheese';
}

export interface ThemeAmbientConfig {
  type:
    | 'scanlines-pixels'
    | 'starfield-nebula'
    | 'paper-confetti'
    | 'halftone-skyline'
    | 'clouds-fireflies'
    | 'alpine-snow'
    | 'vinyl-dust'
    | 'forest-leaves'
    | 'bakery-steam'
    | 'cartoon-motes';
  particleColors: string[];
  density: number;
}

export interface ThemeConfig {
  id: UniverseId;
  name: string;
  tagline: string;
  eraLabel: string;
  palette: ThemePalette;
  fonts: {
    display: string;
    body: string;
    mono: string;
  };
  radius: {
    card: string;
    button: string;
    input: string;
  };
  cardStyle:
    | 'retro-3d'
    | 'nebula-glass'
    | 'polaroid-note'
    | 'comic-ink'
    | 'painted-soft'
    | 'chalet-slate'
    | 'vinyl-sleeve'
    | 'wooden-sign'
    | 'bakery-menu'
    | 'vintage-cel';
  buttonStyle:
    | 'chunky-3d'
    | 'glow-pill-free'
    | 'taped-paper'
    | 'comic-slam'
    | 'soft-organic'
    | 'brass-trim'
    | 'warm-analog'
    | 'carved-wood'
    | 'patisserie'
    | 'slapstick-bold';
  vocabulary: ThemeVocabulary;
  cursor: ThemeCursorConfig;
  ambient: ThemeAmbientConfig;
  companions: CompanionArchetype[];
  defaultCompanionId: string;
  hasChiptuneAudio?: boolean;
  previewGradient: string;
  chartColors: string[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  birthday?: string;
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
  lifeXp?: number;
  semesterStartDate?: string;
  semesterEndDate?: string;
  nextExamName?: string;
  nextExamDate?: string;
  dashboardLayout?: BentoWidgetId[];
  hiddenWidgets?: BentoWidgetId[];
  notificationPreferences?: NotificationPreferences;
  companionVoiceEnabled?: boolean;
  companionTone?: CompanionTone;
  financeMode?: 'manual' | 'aa-coming-soon';
  privacyAiContextEnabled?: boolean;
  ambient3dEnabled?: boolean;
  sfxEnabled?: boolean;
  gamification?: UserGamificationState;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserGamificationState {
  claimedMissionKeys: string[];
  equippedDecorations: string[];
  pinnedBadges?: string[];
}

export type DreamCategory =
  | 'short-term'
  | 'long-term'
  | 'career'
  | 'financial'
  | 'personal-development'
  | 'education'
  | 'fitness'
  | 'travel';

export interface CheckItem {
  id: string;
  title: string;
  done: boolean;
  targetDate?: string;
}

export interface UserGoal {
  id: string;
  uid: string;
  title: string;
  lifeArea: string;
  targetDate: string;
  progress: number;
  status: 'active' | 'completed' | 'archived';
  category?: DreamCategory;
  notes?: string;
  imageUrl?: string;
  boardOrder?: number;
  milestones?: CheckItem[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserHabit {
  id: string;
  uid: string;
  title: string;
  cadence: 'daily' | 'weekdays' | 'weekly' | 'custom';
  customDays?: number[];
  streak: number;
  completedToday: boolean;
  lastCompletedDate?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface HabitLog {
  id: string;
  uid: string;
  habitId: string;
  dateKey: string;
  completed: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserTask {
  id: string;
  uid: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  dueDate: string;
  lifeArea: string;
  xpReward: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Subject {
  id: string;
  uid: string;
  name: string;
  code: string;
  room: string;
  faculty: string;
  targetPercentage: number;
  attendedCount: number;
  bunkedCount: number;
  cancelledCount: number;
  color: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TimetableSlot {
  id: string;
  uid: string;
  subjectId: string;
  subjectName: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  room: string;
  faculty: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ParsedTimetableDraftSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  room: string;
  faculty: string;
}

export type AttendanceStatus = 'attended' | 'bunked' | 'cancelled';

export interface AttendanceLog {
  id: string;
  uid: string;
  subjectId: string;
  slotId: string;
  dateKey: string;
  status: AttendanceStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Medication {
  id: string;
  uid: string;
  name: string;
  dosage: string;
  schedule: string[]; // e.g. ['Morning', 'Night'] or ['08:00', '21:00']
  startDate: string;
  endDate: string;
  remainingPills: number;
  lowStockThreshold: number;
  remindersEnabled: boolean;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MedicationLogStatus = 'taken' | 'skipped';

export interface MedicationLog {
  id: string;
  uid: string;
  medicationId: string;
  dateKey: string;
  slotLabel: string;
  status: MedicationLogStatus;
  loggedAtIso: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Expense {
  id: string;
  uid: string;
  title: string;
  amount: number;
  category: string;
  dateKey: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface QuickNote {
  id: string;
  uid: string;
  content: string;
  source: 'text' | 'voice';
  dateKey: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WellnessLog {
  id: string;
  uid: string;
  dateKey: string;
  waterGlasses: number;
  waterTarget: number;
  sleepHours: number;
  mood: number; // 1..5
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OnboardingDraft {
  displayName: string;
  birthday: string;
  timezone: string;
  language: string;
  interests: string[];
  selectedUniverse: UniverseId;
  companionArchetype: string;
  lifeAreas: string[];
  initialGoals: Array<{ title: string; lifeArea: string; targetDate: string }>;
  habitPreferences: string[];
  attendanceTarget: number;
  monthlyBudget: number;
  currency: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  message?: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

export type CoachMode = 'planner' | 'study' | 'finance' | 'wellness' | 'habit' | 'growth';

export interface ProposedAiAction {
  id: string;
  kind: 'task' | 'event' | 'goal';
  title: string;
  details: string;
  priority: 'high' | 'medium' | 'low';
  date: string;
  startTime: string;
  endTime: string;
  lifeArea: string;
}

export interface AiConversationMessage {
  id: string;
  uid: string;
  coachMode: CoachMode;
  companionId: string;
  universeId: string;
  role: 'user' | 'assistant';
  content: string;
  disclaimer: string;
  proposedActions: ProposedAiAction[];
  proposalStatus: 'none' | 'pending' | 'applied' | 'dismissed';
  followUpPrompts: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type EventRecurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type EventType = 'event' | 'deadline' | 'reminder' | 'task';

export interface PlannedEvent {
  id: string;
  uid: string;
  title: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  lifeArea: string;
  notes: string;
  recurrence?: EventRecurrence;
  reminderMinutes?: number;
  eventType?: EventType;
  completed?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DailyLog {
  id: string;
  uid: string;
  dateKey: string;
  brainDump: string;
  personalNotes: string;
  mood: number; // 1..5
  energy: number; // 1..5
  focus: number; // 1..5
  stress: number; // 1..5
  waterGlasses: number;
  workoutMinutes: number;
  activitySummary: string;
  minimumMode: boolean;
  sideQuests: CheckItem[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type StudySessionKind = 'pomodoro' | 'assignment' | 'revision' | 'note';

export interface StudySession {
  id: string;
  uid: string;
  subjectId: string;
  subjectName: string;
  kind: StudySessionKind;
  title: string;
  notes: string;
  durationMinutes: number;
  dueDate: string;
  dateKey: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type CyclePhase = '' | 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface HealthLog {
  id: string;
  uid: string;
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
  cycleNotes: string; // STRICTLY ISOLATED FROM AI
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ProjectCategory =
  | 'personal'
  | 'academic'
  | 'application'
  | 'hackathon'
  | 'professional';

export type ProjectStatus = 'todo' | 'doing' | 'done';

export interface Project {
  id: string;
  uid: string;
  title: string;
  category: ProjectCategory;
  status: ProjectStatus;
  priority: 'high' | 'medium' | 'low';
  deadline: string;
  notes: string;
  progress: number;
  tasks: CheckItem[];
  milestones: CheckItem[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MemoryCategory = 'memory' | 'milestone' | 'achievement';

export interface Memory {
  id: string;
  uid: string;
  title: string;
  dateKey: string;
  monthKey: string;
  year: number;
  category: MemoryCategory;
  mood: number;
  caption: string;
  imageUrl: string;
  tags: string[];
  highlight: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

// --- Phase 5: My Money & India Account Aggregator Types ---

export type FinancialBudgetKind = 'monthly-limit' | 'category-limit' | 'savings-goal';

export interface FinancialBudget {
  id: string;
  uid: string;
  kind: FinancialBudgetKind;
  name: string;
  category: string;
  monthKey: string;
  limitAmount: number;
  savedAmount: number;
  targetDate: string;
  alertThresholds: number[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'upi' | 'card' | 'bank-transfer' | 'cash' | 'auto-debit' | 'other';
export type TransactionSource = 'manual' | 'aa-sync';
export type TransactionRecurrence = 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface FinancialTransaction {
  id: string;
  uid: string;
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  dateKey: string;
  timeKey?: string;
  monthKey: string;
  paymentMethod: PaymentMethod;
  source: TransactionSource;
  isRecurring: boolean;
  isSubscription: boolean;
  recurrence: TransactionRecurrence;
  nextDueDate: string;
  notes: string;
  externalRef: string;
  connectionId: string;
  legacyExpense?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type BankConsentStatus =
  | 'pending'
  | 'active'
  | 'paused'
  | 'revoked'
  | 'expired'
  | 'not-configured';

export interface SyncHistoryEntry {
  id: string;
  syncedAtIso: string;
  status: 'success' | 'no-change' | 'error' | 'revoked';
  importedCount: number;
  message: string;
}

export interface BankConnection {
  id: string;
  uid: string;
  providerId: string;
  providerName: string;
  aaHandle: string;
  institutionName: string;
  maskedAccountNumber: string;
  consentId: string;
  consentStatus: BankConsentStatus;
  dataFrom: string;
  dataTo: string;
  lastSyncedAtIso: string;
  syncHistory: SyncHistoryEntry[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AaSupportedProviderInfo {
  id: string;
  name: string;
  handleSuffix: string;
  role: string;
}

export interface AaProviderConfig {
  configured: boolean;
  mode: 'aa-live' | 'manual-only';
  providerId: string;
  providerName: string;
  redirectUriConfigured: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  supportedProviders: AaSupportedProviderInfo[];
  securityGuarantees: string[];
}

export interface BudgetAlertItem {
  id: string;
  label: string;
  category: string;
  spent: number;
  limit: number;
  percent: number;
  thresholdHit: 50 | 80 | 100;
  tone: 'info' | 'warning' | 'danger';
  scope: 'overall' | 'category';
}

// --- Phase 6: My Secret Diary (Client-Side PBKDF2 + AES-GCM Encrypted Vault) ---

export interface DiaryVaultConfig {
  id: 'config';
  uid: string;
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  passphraseSalt: string;
  passphraseIv: string;
  wrappedKeyByPassphrase: string;
  recoverySalt: string;
  recoveryIv: string;
  wrappedKeyByRecovery: string;
  verifierIv: string;
  verifierCiphertext: string;
  autoLockMinutes: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface EncryptedDiaryEntryDoc {
  id: string;
  uid: string;
  version: 1;
  iv: string;
  ciphertext: string;
  storagePaths: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type DiaryEntryKind = 'entry' | 'letter' | 'future-letter';
export type DiaryAttachmentKind = 'photo' | 'voice' | 'video';

export type DiaryStorageMode = 'indexeddb' | 'firestore' | 'byok';
export type ByokStorageProvider = 'cloudinary' | 'supabase' | 'custom';

export interface DiaryStorageSettings {
  mode: DiaryStorageMode;
  byokProvider: ByokStorageProvider;
  // Cloudinary
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  // Supabase Storage
  supabaseUrl: string;
  supabaseBucket: string;
  supabaseAnonKey: string;
  // Custom Upload Endpoint
  customUploadUrl: string;
  customAuthHeader: string;
  customUploadPreset: string;
}

export interface DiaryAttachmentMeta {
  id: string;
  kind: DiaryAttachmentKind;
  storagePath: string;
  storageProvider?: 'indexeddb' | 'firebase' | 'byok';
  remoteUrl?: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  ivBase64: string;
  durationSec?: number;
}

export interface DecryptedDiaryPayload {
  title: string;
  body: string;
  mood: string;
  memoryDate: string; // YYYY-MM-DD (supports backdating)
  entryKind: DiaryEntryKind;
  unlockDate: string; // YYYY-MM-DD (only used for 'future-letter')
  tags: string[];
  attachments: DiaryAttachmentMeta[];
  allowAiReflection: boolean; // Strictly FALSE by default
}

export interface DecryptedDiaryEntry extends DecryptedDiaryPayload {
  id: string;
  uid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

// --- Phase 7: Real Notifications (FCM), Device Registration, Companion Tone & Settings ---

export type CompanionTone = 'balanced' | 'encouraging' | 'direct' | 'playful';

export type NotificationType =
  | 'task_reminder'
  | 'upcoming_deadline'
  | 'habit_reminder'
  | 'study_attendance'
  | 'medication_reminder'
  | 'budget_alert'
  | 'savings_milestone'
  | 'goal_achievement'
  | 'weekly_summary'
  | 'monthly_review';

export interface NotificationPreferences {
  masterEnabled: boolean;
  pushEnabled: boolean;
  classReminder5Min?: boolean;
  types: Record<NotificationType, boolean>;
}

export interface UserNotification {
  id: string;
  uid: string;
  type: NotificationType;
  title: string;
  body: string;
  universeId: UniverseId;
  read: boolean;
  channel: 'in-app' | 'push' | 'both';
  actionView: string;
  dedupeKey: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserDevice {
  id: string;
  uid: string;
  token: string;
  tokenType: 'fcm' | 'web-local';
  deviceLabel: string;
  platform: string;
  browser: string;
  pushEnabled: boolean;
  lastSeenIso: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}



