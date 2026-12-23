import type { NotificationPreferences, NotificationType, UniverseId, WorkspaceView } from '../types';

export interface NotificationTypeInfo {
  type: NotificationType;
  label: string;
  description: string;
  defaultView: WorkspaceView;
}

export const NOTIFICATION_TYPES: NotificationTypeInfo[] = [
  {
    type: 'task_reminder',
    label: 'Task Reminders',
    description: 'Nudges for today’s priority tasks and quests.',
    defaultView: 'tasks',
  },
  {
    type: 'upcoming_deadline',
    label: 'Upcoming Deadlines',
    description: 'Alerts before assignments, projects, and calendar deadlines.',
    defaultView: 'journey',
  },
  {
    type: 'habit_reminder',
    label: 'Habit Reminders',
    description: 'Daily check-off reminders to protect active streaks.',
    defaultView: 'habits',
  },
  {
    type: 'study_attendance',
    label: 'Study / Class & Attendance',
    description: 'Class schedule, attendance log, and focus session alerts.',
    defaultView: 'education',
  },
  {
    type: 'medication_reminder',
    label: 'Medication Reminders',
    description: 'Scheduled dose reminders and low-stock refill warnings.',
    defaultView: 'wellness',
  },
  {
    type: 'budget_alert',
    label: 'Budget Alerts (50%, 80%, 100%)',
    description: 'Spending threshold warnings based on your manual budget limits.',
    defaultView: 'money',
  },
  {
    type: 'savings_milestone',
    label: 'Savings Milestones',
    description: 'Celebrations when your savings goals pass major milestones.',
    defaultView: 'money',
  },
  {
    type: 'goal_achievement',
    label: 'Goal Achievements',
    description: 'Celebration alerts when you complete a dream or milestone.',
    defaultView: 'goals',
  },
  {
    type: 'weekly_summary',
    label: 'Weekly Summaries',
    description: 'End-of-week recap of completed quests, habits, and focus hours.',
    defaultView: 'memories',
  },
  {
    type: 'monthly_review',
    label: 'Monthly Reviews',
    description: 'Monthly progress digest and MY ERA Wrapped highlight prompt.',
    defaultView: 'memories',
  },
];

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  masterEnabled: true,
  pushEnabled: false, // Never enabled without explicit user consent
  types: {
    task_reminder: true,
    upcoming_deadline: true,
    habit_reminder: true,
    study_attendance: true,
    medication_reminder: true,
    budget_alert: true,
    savings_milestone: true,
    goal_achievement: true,
    weekly_summary: true,
    monthly_review: true,
  },
};

export function normalizeNotificationPreferences(
  raw?: Partial<NotificationPreferences> | null
): NotificationPreferences {
  const rawTypes = (raw?.types ?? {}) as Partial<Record<NotificationType, boolean>>;
  return {
    masterEnabled: raw?.masterEnabled ?? DEFAULT_NOTIFICATION_PREFERENCES.masterEnabled,
    pushEnabled: raw?.pushEnabled ?? DEFAULT_NOTIFICATION_PREFERENCES.pushEnabled,
    classReminder5Min: raw?.classReminder5Min ?? true,
    types: {
      task_reminder: rawTypes.task_reminder ?? true,
      upcoming_deadline: rawTypes.upcoming_deadline ?? true,
      habit_reminder: rawTypes.habit_reminder ?? true,
      study_attendance: rawTypes.study_attendance ?? true,
      medication_reminder: rawTypes.medication_reminder ?? true,
      budget_alert: rawTypes.budget_alert ?? true,
      savings_milestone: rawTypes.savings_milestone ?? true,
      goal_achievement: rawTypes.goal_achievement ?? true,
      weekly_summary: rawTypes.weekly_summary ?? true,
      monthly_review: rawTypes.monthly_review ?? true,
    },
  };
}

/**
 * Exact signature theme-matched notification templates for all 10 universes.
 */
export const UNIVERSE_SIGNATURE_TEMPLATES: Record<
  UniverseId,
  { universeLabel: string; type: NotificationType; title: string; body: string }
> = {
  'retro-arcade': {
    universeLabel: 'Retro Arcade',
    type: 'study_attendance',
    title: 'Retro Arcade · HP Alert',
    body: "HP Alert! Log today's class attendance before the boss strikes.",
  },
  'space-odyssey': {
    universeLabel: 'Space Odyssey',
    type: 'study_attendance',
    title: 'Space Odyssey · Mission Approaching',
    body: 'Mission approaching! Your study session begins in 15 minutes.',
  },
  'pastel-scrapbook': {
    universeLabel: 'Pastel Scrapbook',
    type: 'habit_reminder',
    title: 'Pastel Scrapbook · Fresh Page',
    body: "A fresh page awaits! Check off today's habits and collect a sticker.",
  },
  'comic-heroes': {
    universeLabel: 'Comic Heroes',
    type: 'budget_alert',
    title: 'Comic Heroes · Hero Alert',
    body: 'Hero alert! Your spending crossed your selected budget threshold.',
  },
  'enchanted-studio': {
    universeLabel: 'Enchanted Studio',
    type: 'habit_reminder',
    title: 'Enchanted Studio · Dusk Lanterns',
    body: "Dusk is falling on your island—complete today's habits to light the lanterns.",
  },
  'alpine-chalet': {
    universeLabel: 'Grand Alpine Chalet',
    type: 'task_reminder',
    title: 'Grand Alpine Chalet · Trailhead Update',
    body: 'Trailhead update: Your next expedition task starts in 15 minutes.',
  },
  'vinyl-shop': {
    universeLabel: 'Vinyl Record Shop',
    type: 'task_reminder',
    title: 'Vinyl Record Shop · Flip the Record',
    body: "Flip the record! Time to spin today's remaining tracklist.",
  },
  'storybook-treehouse': {
    universeLabel: 'Storybook Treehouse',
    type: 'task_reminder',
    title: 'Storybook Treehouse · Scout Call',
    body: 'Scout call! Pip found a new daily adventure waiting for you.',
  },
  'parisian-bakery': {
    universeLabel: 'Parisian Corner Bakery',
    type: 'habit_reminder',
    title: 'Parisian Corner Bakery · Fresh Order',
    body: 'Fresh order ready! Your morning routine begins shortly.',
  },
  'cat-mouse-chase': {
    universeLabel: 'The Cat & Mouse Chase',
    type: 'upcoming_deadline',
    title: 'The Cat & Mouse Chase · Quick Sprint',
    body: "Quick sprint! Your deadline is creeping closer—don't drop the cheese.",
  },
};

const UNIVERSE_PREFIX: Record<UniverseId, { label: string; flavor: string }> = {
  'retro-arcade': { label: 'HP Alert!', flavor: 'Level up your run:' },
  'space-odyssey': { label: 'Mission Control:', flavor: 'Telemetry ping:' },
  'pastel-scrapbook': { label: 'Fresh Page Note:', flavor: 'A gentle reminder:' },
  'comic-heroes': { label: 'Hero Alert!', flavor: 'Signal in the sky:' },
  'enchanted-studio': { label: 'Lantern Whisper:', flavor: 'Across the island:' },
  'alpine-chalet': { label: 'Trailhead Update:', flavor: 'Basecamp dispatch:' },
  'vinyl-shop': { label: 'Now Spinning:', flavor: 'Back on the turntable:' },
  'storybook-treehouse': { label: 'Scout Call!', flavor: 'Pip spotted a note:' },
  'parisian-bakery': { label: 'Fresh Order Ready!', flavor: 'Warm from the oven:' },
  'cat-mouse-chase': { label: 'Quick Sprint!', flavor: 'Heads up, speedy:' },
};

export function buildThemedNotification(
  universeId: UniverseId,
  type: NotificationType,
  detail?: string
): { title: string; body: string; actionView: WorkspaceView } {
  const sig = UNIVERSE_SIGNATURE_TEMPLATES[universeId];
  const prefix = UNIVERSE_PREFIX[universeId];
  const meta = NOTIFICATION_TYPES.find((t) => t.type === type) || NOTIFICATION_TYPES[0];

  // If no custom detail is supplied and this matches the universe's signature type, return the exact signature copy
  if (!detail && sig.type === type) {
    return {
      title: sig.title,
      body: sig.body,
      actionView: meta.defaultView,
    };
  }

  const suffix = detail ? ` ${detail}` : '';
  const bodyByType: Record<NotificationType, string> = {
    task_reminder:
      universeId === 'alpine-chalet'
        ? `Trailhead update: Your next expedition task starts in 15 minutes.${suffix}`
        : universeId === 'vinyl-shop'
          ? `Flip the record! Time to spin today's remaining tracklist.${suffix}`
          : universeId === 'storybook-treehouse'
            ? `Scout call! Pip found a new daily adventure waiting for you.${suffix}`
            : `${prefix.label} You have priority quests ready to check off today.${suffix}`,
    upcoming_deadline:
      universeId === 'cat-mouse-chase'
        ? `Quick sprint! Your deadline is creeping closer—don't drop the cheese.${suffix}`
        : `${prefix.label} An upcoming deadline is approaching on your calendar.${suffix}`,
    habit_reminder:
      universeId === 'pastel-scrapbook'
        ? `A fresh page awaits! Check off today's habits and collect a sticker.${suffix}`
        : universeId === 'enchanted-studio'
          ? `Dusk is falling on your island—complete today's habits to light the lanterns.${suffix}`
          : universeId === 'parisian-bakery'
            ? `Fresh order ready! Your morning routine begins shortly.${suffix}`
            : `${prefix.flavor} Keep your streak alive by checking off today's habits.${suffix}`,
    study_attendance:
      universeId === 'retro-arcade'
        ? `HP Alert! Log today's class attendance before the boss strikes.${suffix}`
        : universeId === 'space-odyssey'
          ? `Mission approaching! Your study session begins in 15 minutes.${suffix}`
          : `${prefix.label} Time to log class attendance or launch a focused study sprint.${suffix}`,
    medication_reminder: `${prefix.label} Gentle health check—remember to log today's scheduled medication.${suffix}`,
    budget_alert:
      universeId === 'comic-heroes'
        ? `Hero alert! Your spending crossed your selected budget threshold.${suffix}`
        : `${prefix.label} Your spending crossed a tracked budget threshold.${suffix}`,
    savings_milestone: `${prefix.label} Milestone reached! Your savings goal just leveled up.${suffix}`,
    goal_achievement: `${prefix.label} Goal achieved! Celebrate how far you've come in this era.${suffix}`,
    weekly_summary: `${prefix.flavor} Your weekly summary is ready—review your completed tasks, habits, and focus wins.${suffix}`,
    monthly_review: `${prefix.flavor} Time for your monthly review and MY ERA Wrapped highlights.${suffix}`,
  };

  return {
    title: `${sig.universeLabel} · ${meta.label}`,
    body: bodyByType[type].trim(),
    actionView: meta.defaultView,
  };
}
