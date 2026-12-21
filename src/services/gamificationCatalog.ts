import { computeLevelFromXp, getPastDateKeys } from '../utils/lifeMath';
import type {
  AttendanceLog,
  FinancialTransaction,
  HabitLog,
  MedicationLog,
  Memory,
  Project,
  QuickNote,
  StudySession,
  UniverseId,
  UserGoal,
  UserHabit,
  UserProfile,
  UserTask,
  WellnessLog,
} from '../types';

export interface AchievementBadge {
  id: string;
  title: string;
  category: 'Focus' | 'Habits' | 'Education' | 'Wellness' | 'Finance' | 'Creative';
  description: string;
  criteria: string;
  progress: number;
  target: number;
  unlocked: boolean;
  iconKey:
    | 'quest'
    | 'streak'
    | 'study'
    | 'attendance'
    | 'meds'
    | 'hydration'
    | 'dream'
    | 'milestone'
    | 'project'
    | 'memory'
    | 'finance'
    | 'level'
    | 'note'
    | 'mission'
    | 'balance'
    | 'master';
}

export interface MissionChallengeItem {
  key: string;
  cadence: 'daily' | 'weekly';
  title: string;
  description: string;
  xpReward: number;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export interface ThemeCollectible {
  id: string;
  universeId: UniverseId;
  name: string;
  kindLabel: string;
  description: string;
  requiredLevel: number;
  accentColor: string;
  symbolKey: string;
}

export interface EvaluatedCollectible extends ThemeCollectible {
  unlocked: boolean;
  equipped: boolean;
}

const LEVEL_TITLES = [
  'New Dawn',
  'Steady Spark',
  'Rhythm Builder',
  'Momentum Keeper',
  'Era Architect',
  'Horizon Seeker',
  'Story Weaver',
  'World Shaper',
  'Constellation Guide',
  'Grand Chronicler',
];

export function getLevelTitle(level: number): string {
  const idx = Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1));
  return LEVEL_TITLES[idx];
}

export function getIsoWeekKey(dateKey: string): string {
  const dt = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '2026-W01';
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const THEME_COLLECTIBLES: ThemeCollectible[] = [
  // 1. Retro Arcade
  {
    id: 'retro-arcade:pixel-trophy',
    universeId: 'retro-arcade',
    name: '8-Bit Starter Trophy',
    kindLabel: 'Arcade Relic',
    description: 'Golden pixel cup placed beside your quest log.',
    requiredLevel: 1,
    accentColor: '#facc15',
    symbolKey: 'trophy',
  },
  {
    id: 'retro-arcade:gold-cartridge',
    universeId: 'retro-arcade',
    name: 'Gold Save Cartridge',
    kindLabel: 'Arcade Relic',
    description: 'Legendary shimmering cartridge holding your best streaks.',
    requiredLevel: 2,
    accentColor: '#38bdf8',
    symbolKey: 'cartridge',
  },
  {
    id: 'retro-arcade:coin-stack',
    universeId: 'retro-arcade',
    name: '1UP Coin Stack',
    kindLabel: 'Arcade Relic',
    description: 'Glowing stack of pixel coins celebrating steady wins.',
    requiredLevel: 4,
    accentColor: '#4ade80',
    symbolKey: 'coin',
  },
  {
    id: 'retro-arcade:boss-crown',
    universeId: 'retro-arcade',
    name: 'Boss Slayer Crown',
    kindLabel: 'Arcade Relic',
    description: 'Neon pixel crown earned by mastering big goals.',
    requiredLevel: 6,
    accentColor: '#ff4d94',
    symbolKey: 'crown',
  },

  // 2. Space Odyssey
  {
    id: 'space-odyssey:ringed-saturn',
    universeId: 'space-odyssey',
    name: 'Ringed Amber Planet',
    kindLabel: 'Orbital Planet',
    description: 'A luminous ringed world drifting in your personal system.',
    requiredLevel: 1,
    accentColor: '#38bdf8',
    symbolKey: 'planet',
  },
  {
    id: 'space-odyssey:emerald-exoplanet',
    universeId: 'space-odyssey',
    name: 'Emerald Exoplanet',
    kindLabel: 'Orbital Planet',
    description: 'Verdant ocean planet illuminated by daily orbits.',
    requiredLevel: 2,
    accentColor: '#34d399',
    symbolKey: 'globe',
  },
  {
    id: 'space-odyssey:deep-telescope',
    universeId: 'space-odyssey',
    name: 'Orbital Observatory',
    kindLabel: 'Space Station',
    description: 'Deep-space mirror array mapping future missions.',
    requiredLevel: 4,
    accentColor: '#a78bfa',
    symbolKey: 'telescope',
  },
  {
    id: 'space-odyssey:nebula-comet',
    universeId: 'space-odyssey',
    name: 'Stardust Comet',
    kindLabel: 'Celestial Phenomenon',
    description: 'Silver-blue comet trailing stardust across your dashboard.',
    requiredLevel: 6,
    accentColor: '#7dd3fc',
    symbolKey: 'comet',
  },

  // 3. Pastel Scrapbook
  {
    id: 'pastel-scrapbook:pressed-daisy',
    universeId: 'pastel-scrapbook',
    name: 'Pressed Daisy Sticker',
    kindLabel: 'Collectible Sticker',
    description: 'Soft matte daisy sticker taped onto your journal corner.',
    requiredLevel: 1,
    accentColor: '#f4a261',
    symbolKey: 'flower',
  },
  {
    id: 'pastel-scrapbook:gold-washi',
    universeId: 'pastel-scrapbook',
    name: 'Gilded Washi Roll',
    kindLabel: 'Stationery Charm',
    description: 'Pastel floral washi tape with delicate gold foil flecks.',
    requiredLevel: 2,
    accentColor: '#e5989b',
    symbolKey: 'tape',
  },
  {
    id: 'pastel-scrapbook:polaroid-charm',
    universeId: 'pastel-scrapbook',
    name: 'Instant Memory Frame',
    kindLabel: 'Collectible Sticker',
    description: 'Tiny pastel instant photo pinned with a heart clip.',
    requiredLevel: 4,
    accentColor: '#9d8189',
    symbolKey: 'camera',
  },
  {
    id: 'pastel-scrapbook:mochi-stamp',
    universeId: 'pastel-scrapbook',
    name: 'Mochi Wax Seal',
    kindLabel: 'Collectible Sticker',
    description: 'Signed bunny ink stamp for completed scrapbook pages.',
    requiredLevel: 6,
    accentColor: '#b5838d',
    symbolKey: 'stamp',
  },

  // 4. Comic Heroes
  {
    id: 'comic-heroes:signal-beam',
    universeId: 'comic-heroes',
    name: 'Skyline Signal Emblem',
    kindLabel: 'Hero Gear',
    description: 'Bold spotlight insignia lighting up your mission deck.',
    requiredLevel: 1,
    accentColor: '#ef4444',
    symbolKey: 'bolt',
  },
  {
    id: 'comic-heroes:hero-shield',
    universeId: 'comic-heroes',
    name: 'Vanguard Crest',
    kindLabel: 'Hero Gear',
    description: 'Inked comic-panel shield marking dependable focus.',
    requiredLevel: 2,
    accentColor: '#2563eb',
    symbolKey: 'shield',
  },
  {
    id: 'comic-heroes:issue-one',
    universeId: 'comic-heroes',
    name: 'Mint Issue #1 Cover',
    kindLabel: 'Collector Print',
    description: 'Framed first edition of your personal origin story.',
    requiredLevel: 4,
    accentColor: '#facc15',
    symbolKey: 'book',
  },
  {
    id: 'comic-heroes:starburst-badge',
    universeId: 'comic-heroes',
    name: 'POW! Championship Seal',
    kindLabel: 'Collector Print',
    description: 'Classic halftone starburst badge for major victories.',
    requiredLevel: 6,
    accentColor: '#f97316',
    symbolKey: 'star',
  },

  // 5. Enchanted Studio
  {
    id: 'enchanted-studio:sky-lantern',
    universeId: 'enchanted-studio',
    name: 'Dusk Paper Lantern',
    kindLabel: 'Island Charm',
    description: 'Warm amber lantern drifting softly above your floating island.',
    requiredLevel: 1,
    accentColor: '#f59e0b',
    symbolKey: 'lantern',
  },
  {
    id: 'enchanted-studio:forest-bell',
    universeId: 'enchanted-studio',
    name: 'Spirit Wind Chime',
    kindLabel: 'Island Charm',
    description: 'Hand-painted ceramic bell chiming with quiet calm.',
    requiredLevel: 2,
    accentColor: '#10b981',
    symbolKey: 'bell',
  },
  {
    id: 'enchanted-studio:cloud-windmill',
    universeId: 'enchanted-studio',
    name: 'Breeze Windmill',
    kindLabel: 'Island Landmark',
    description: 'Tiny hilltop windmill turning gently in golden dusk air.',
    requiredLevel: 4,
    accentColor: '#0284c7',
    symbolKey: 'wind',
  },
  {
    id: 'enchanted-studio:sunlit-teacup',
    universeId: 'enchanted-studio',
    name: 'Lumo Herbal Teacup',
    kindLabel: 'Studio Keepsake',
    description: 'Steaming porcelain cup celebrating unhurried progress.',
    requiredLevel: 6,
    accentColor: '#d97706',
    symbolKey: 'cup',
  },

  // 6. Grand Alpine Chalet
  {
    id: 'alpine-chalet:brass-compass',
    universeId: 'alpine-chalet',
    name: 'Brass Ridge Compass',
    kindLabel: 'Lodge Landmark',
    description: 'Engraved alpine pocket compass guiding steady climbs.',
    requiredLevel: 1,
    accentColor: '#e39642',
    symbolKey: 'compass',
  },
  {
    id: 'alpine-chalet:pine-wreath',
    universeId: 'alpine-chalet',
    name: 'Cedar & Pine Crest',
    kindLabel: 'Lodge Landmark',
    description: 'Hand-tied evergreen crest hung over the timber mantle.',
    requiredLevel: 2,
    accentColor: '#4ade80',
    symbolKey: 'tree',
  },
  {
    id: 'alpine-chalet:hearth-lantern',
    universeId: 'alpine-chalet',
    name: 'Amber Hearth Lantern',
    kindLabel: 'Lodge Landmark',
    description: 'Fireside brass lamp casting cozy alpine glow.',
    requiredLevel: 4,
    accentColor: '#fbbf24',
    symbolKey: 'flame',
  },
  {
    id: 'alpine-chalet:summit-stamp',
    universeId: 'alpine-chalet',
    name: 'Golden Summit Stamp',
    kindLabel: 'Peak Honor',
    description: 'Official alpine passport stamp for reaching high ground.',
    requiredLevel: 6,
    accentColor: '#f59e0b',
    symbolKey: 'mountain',
  },

  // 7. Vinyl Record Shop
  {
    id: 'vinyl-shop:gold-45',
    universeId: 'vinyl-shop',
    name: 'Gold 45rpm Pressing',
    kindLabel: 'Crate Treasure',
    description: 'Limited-run golden single displayed above the turntable.',
    requiredLevel: 1,
    accentColor: '#eab308',
    symbolKey: 'disc',
  },
  {
    id: 'vinyl-shop:tube-amp',
    universeId: 'vinyl-shop',
    name: 'Warm Vacuum Tube Amp',
    kindLabel: 'Shop Gear',
    description: 'Glowing analog amplifier tuned for deep focus grooves.',
    requiredLevel: 2,
    accentColor: '#e86f33',
    symbolKey: 'radio',
  },
  {
    id: 'vinyl-shop:jazz-sleeve',
    universeId: 'vinyl-shop',
    name: 'Signed Sleeve Art',
    kindLabel: 'Crate Treasure',
    description: 'Collector gatefold jacket from your favorite era.',
    requiredLevel: 4,
    accentColor: '#f59e0b',
    symbolKey: 'music',
  },
  {
    id: 'vinyl-shop:now-playing',
    universeId: 'vinyl-shop',
    name: 'SIDE A Neon Sign',
    kindLabel: 'Shop Gear',
    description: 'Warm amber wall light celebrating rhythmic consistency.',
    requiredLevel: 6,
    accentColor: '#fb923c',
    symbolKey: 'spark',
  },

  // 8. Storybook Treehouse
  {
    id: 'storybook-treehouse:rope-balcony',
    universeId: 'storybook-treehouse',
    name: 'Lookout Rope Balcony',
    kindLabel: 'Treehouse Room',
    description: 'Sun-dappled cedar deck where Pip waves the scout flag.',
    requiredLevel: 1,
    accentColor: '#2f6f44',
    symbolKey: 'flag',
  },
  {
    id: 'storybook-treehouse:acorn-lantern',
    universeId: 'storybook-treehouse',
    name: 'Acorn Glow Lantern',
    kindLabel: 'Treehouse Room',
    description: 'Carved oak lantern lighting evening reading nooks.',
    requiredLevel: 2,
    accentColor: '#d18e1f',
    symbolKey: 'lantern',
  },
  {
    id: 'storybook-treehouse:reading-loft',
    universeId: 'storybook-treehouse',
    name: 'Canopy Reading Loft',
    kindLabel: 'Treehouse Room',
    description: 'Cozy upper branch library stocked with adventure maps.',
    requiredLevel: 4,
    accentColor: '#65a30d',
    symbolKey: 'book',
  },
  {
    id: 'storybook-treehouse:star-deck',
    universeId: 'storybook-treehouse',
    name: 'Treetop Star Deck',
    kindLabel: 'Treehouse Room',
    description: 'Highest wooden observatory overlooking the whole forest.',
    requiredLevel: 6,
    accentColor: '#ca8a04',
    symbolKey: 'star',
  },

  // 9. Parisian Corner Bakery
  {
    id: 'parisian-bakery:golden-croissant',
    universeId: 'parisian-bakery',
    name: 'Flaky Butter Croissant',
    kindLabel: 'Patisserie Display',
    description: 'Freshly baked golden crescent in your glass showcase.',
    requiredLevel: 1,
    accentColor: '#d97706',
    symbolKey: 'croissant',
  },
  {
    id: 'parisian-bakery:macaron-tower',
    universeId: 'parisian-bakery',
    name: 'Rose & Pistachio Macarons',
    kindLabel: 'Patisserie Display',
    description: 'Delicate pastel macaron stand tied with satin ribbon.',
    requiredLevel: 2,
    accentColor: '#d67d87',
    symbolKey: 'cake',
  },
  {
    id: 'parisian-bakery:cafe-espresso',
    universeId: 'parisian-bakery',
    name: 'Morning Cafe au Lait',
    kindLabel: 'Patisserie Display',
    description: 'Steaming porcelain cup from the corner sidewalk table.',
    requiredLevel: 4,
    accentColor: '#92400e',
    symbolKey: 'cup',
  },
  {
    id: 'parisian-bakery:brass-bell',
    universeId: 'parisian-bakery',
    name: 'Order-Up Counter Bell',
    kindLabel: 'Bakery Keepsake',
    description: 'Polished brass bell ringing for every completed milestone.',
    requiredLevel: 6,
    accentColor: '#b45309',
    symbolKey: 'bell',
  },

  // 10. The Cat & Mouse Chase
  {
    id: 'cat-mouse-chase:swiss-wedge',
    universeId: 'cat-mouse-chase',
    name: 'Deluxe Swiss Wedge',
    kindLabel: 'Cartoon Prop',
    description: 'Prime golden Swiss trophy proudly stashed by the baseboard.',
    requiredLevel: 1,
    accentColor: '#eab308',
    symbolKey: 'cheese',
  },
  {
    id: 'cat-mouse-chase:bowtie-stamp',
    universeId: 'cat-mouse-chase',
    name: 'Classic Red Bowtie',
    kindLabel: 'Cartoon Prop',
    description: 'Dapper Saturday-morning bow tie for clean daily runs.',
    requiredLevel: 2,
    accentColor: '#dc2626',
    symbolKey: 'spark',
  },
  {
    id: 'cat-mouse-chase:spring-bell',
    universeId: 'cat-mouse-chase',
    name: 'Springy Boing Bell',
    kindLabel: 'Cartoon Prop',
    description: 'Bouncy cel-shaded bell celebrating nimble comebacks.',
    requiredLevel: 4,
    accentColor: '#2563eb',
    symbolKey: 'bell',
  },
  {
    id: 'cat-mouse-chase:reel-trophy',
    universeId: 'cat-mouse-chase',
    name: 'Golden Film Reel',
    kindLabel: 'Cartoon Trophy',
    description: 'Vintage animation reel honoring your starring era.',
    requiredLevel: 6,
    accentColor: '#ca8a04',
    symbolKey: 'trophy',
  },
];

export interface GamificationInputs {
  profile: UserProfile | null;
  activeUniverse: UniverseId;
  todayKey: string;
  tasks: UserTask[];
  habits: UserHabit[];
  habitLogs: HabitLog[];
  attendanceLogs: AttendanceLog[];
  medicationLogs: MedicationLog[];
  wellnessLogs: WellnessLog[];
  notes: QuickNote[];
  studySessions: StudySession[];
  goals: UserGoal[];
  projects: Project[];
  memories: Memory[];
  transactions: FinancialTransaction[];
}

export function evaluateGamificationSnapshot(inputs: GamificationInputs) {
  const {
    profile,
    activeUniverse,
    todayKey,
    tasks,
    habits,
    habitLogs,
    attendanceLogs,
    medicationLogs,
    wellnessLogs,
    notes,
    studySessions,
    goals,
    projects,
    memories,
    transactions,
  } = inputs;

  const baseLevel = computeLevelFromXp(profile?.lifeXp ?? 0);
  const levelInfo = {
    ...baseLevel,
    title: getLevelTitle(baseLevel.level),
  };

  const claimedSet = new Set(profile?.gamification?.claimedMissionKeys || []);
  const equippedSet = new Set(profile?.gamification?.equippedDecorations || []);

  const tz = profile?.timezone || 'UTC';
  const last7Keys = new Set(getPastDateKeys(tz, 7));
  const weekKey = getIsoWeekKey(todayKey);

  // Live metrics from real Firestore data (zero fake stats)
  const completedTasksTotal = tasks.filter((t) => t.completed).length;
  const completedTasksToday = tasks.filter((t) => t.completed && t.dueDate === todayKey).length;
  const completedTasksWeek = tasks.filter(
    (t) => t.completed && (last7Keys.has(t.dueDate) || t.dueDate === todayKey)
  ).length;

  const completedHabitLogsTotal = habitLogs.filter((l) => l.completed).length;
  const completedHabitsToday = habitLogs.filter(
    (l) => l.completed && l.dateKey === todayKey
  ).length;
  const completedHabitsWeek = habitLogs.filter(
    (l) => l.completed && last7Keys.has(l.dateKey)
  ).length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);

  const attendedTotal = attendanceLogs.filter((l) => l.status === 'attended').length;
  const attendanceToday = attendanceLogs.filter((l) => l.dateKey === todayKey).length;
  const attendedWeek = attendanceLogs.filter(
    (l) => l.status === 'attended' && last7Keys.has(l.dateKey)
  ).length;

  const medsTakenTotal = medicationLogs.filter((l) => l.status === 'taken').length;
  const medsTakenToday = medicationLogs.filter(
    (l) => l.status === 'taken' && l.dateKey === todayKey
  ).length;

  const todayWellness = wellnessLogs.find((w) => w.dateKey === todayKey);
  const waterToday = todayWellness?.waterGlasses ?? 0;
  const wellnessDaysLogged = wellnessLogs.filter(
    (w) => w.waterGlasses > 0 || w.sleepHours > 0
  ).length;

  const notesToday = notes.filter((n) => n.dateKey === todayKey).length;
  const studyMinutesTotal = studySessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0
  );
  const studyMinutesWeek = studySessions
    .filter((s) => last7Keys.has(s.dateKey))
    .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
  const studyToday = studySessions.filter((s) => s.dateKey === todayKey).length;

  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const completedMilestones = goals.reduce(
    (sum, g) => sum + (g.milestones || []).filter((m) => m.done).length,
    0
  );
  const shippedProjects = projects.filter((p) => p.status === 'done').length;

  // Daily Missions (gentle, achievable, zero penalties for skipping)
  const dailyMissions: MissionChallengeItem[] = [
    {
      key: `daily:${todayKey}:first_quest`,
      cadence: 'daily',
      title: 'Complete a priority quest',
      description: 'Check off at least 1 task today — small steps count.',
      xpReward: 25,
      progress: Math.min(1, completedTasksToday),
      target: 1,
      completed: completedTasksToday >= 1,
      claimed: claimedSet.has(`daily:${todayKey}:first_quest`),
    },
    {
      key: `daily:${todayKey}:habit_spark`,
      cadence: 'daily',
      title: 'Nurture a daily rhythm',
      description: 'Log at least 1 habit check-in today.',
      xpReward: 25,
      progress: Math.min(1, completedHabitsToday),
      target: 1,
      completed: completedHabitsToday >= 1,
      claimed: claimedSet.has(`daily:${todayKey}:habit_spark`),
    },
    {
      key: `daily:${todayKey}:wellness_care`,
      cadence: 'daily',
      title: 'Care for your body',
      description: 'Log 2+ glasses of water or mark a scheduled medicine taken.',
      xpReward: 25,
      progress: medsTakenToday >= 1 ? 2 : Math.min(2, waterToday),
      target: 2,
      completed: medsTakenToday >= 1 || waterToday >= 2,
      claimed: claimedSet.has(`daily:${todayKey}:wellness_care`),
    },
    {
      key: `daily:${todayKey}:mind_moment`,
      cadence: 'daily',
      title: 'Capture a learning or reflection moment',
      description: 'Log a study session, attend a class, or jot a quick note today.',
      xpReward: 30,
      progress: Math.min(1, studyToday + attendanceToday + notesToday),
      target: 1,
      completed: studyToday + attendanceToday + notesToday >= 1,
      claimed: claimedSet.has(`daily:${todayKey}:mind_moment`),
    },
  ];

  // Weekly Challenges (supportive 7-day cadence)
  const weeklyChallenges: MissionChallengeItem[] = [
    {
      key: `weekly:${weekKey}:five_quests`,
      cadence: 'weekly',
      title: 'Weekly Focus Flow',
      description: 'Complete 5 tasks across the week at your own pace.',
      xpReward: 75,
      progress: Math.min(5, completedTasksWeek),
      target: 5,
      completed: completedTasksWeek >= 5,
      claimed: claimedSet.has(`weekly:${weekKey}:five_quests`),
    },
    {
      key: `weekly:${weekKey}:five_habits`,
      cadence: 'weekly',
      title: 'Gentle Consistency',
      description: 'Log 5 habit check-ins this week (any mix of days).',
      xpReward: 75,
      progress: Math.min(5, completedHabitsWeek),
      target: 5,
      completed: completedHabitsWeek >= 5,
      claimed: claimedSet.has(`weekly:${weekKey}:five_habits`),
    },
    {
      key: `weekly:${weekKey}:study_or_class`,
      cadence: 'weekly',
      title: 'Scholar Momentum',
      description: 'Complete 60 study minutes or log 3 attended classes this week.',
      xpReward: 90,
      progress: attendedWeek >= 3 ? 60 : Math.min(60, studyMinutesWeek),
      target: 60,
      completed: studyMinutesWeek >= 60 || attendedWeek >= 3,
      claimed: claimedSet.has(`weekly:${weekKey}:study_or_class`),
    },
    {
      key: `weekly:${weekKey}:life_builder`,
      cadence: 'weekly',
      title: 'Era Builder',
      description: 'Add a memory, log 3 transactions, or advance a dream/project.',
      xpReward: 80,
      progress: Math.min(
        3,
        memories.length +
          completedMilestones +
          shippedProjects +
          (transactions.length >= 3 ? 3 : transactions.length)
      ),
      target: 3,
      completed:
        memories.length >= 1 ||
        completedMilestones >= 1 ||
        shippedProjects >= 1 ||
        transactions.length >= 3,
      claimed: claimedSet.has(`weekly:${weekKey}:life_builder`),
    },
  ];

  // 16 Achievement Badges
  const badges: AchievementBadge[] = [
    {
      id: 'first-quest',
      title: 'First Step Taken',
      category: 'Focus',
      description: 'Every era starts with one finished action.',
      criteria: 'Complete 1 task',
      progress: Math.min(1, completedTasksTotal),
      target: 1,
      unlocked: completedTasksTotal >= 1,
      iconKey: 'quest',
    },
    {
      id: 'quest-ten',
      title: 'Momentum Maker',
      category: 'Focus',
      description: 'Consistent action turning intentions into results.',
      criteria: 'Complete 10 tasks',
      progress: Math.min(10, completedTasksTotal),
      target: 10,
      unlocked: completedTasksTotal >= 10,
      iconKey: 'quest',
    },
    {
      id: 'habit-spark',
      title: 'Rhythm Keeper',
      category: 'Habits',
      description: 'Showing up kindly, one habit check-in at a time.',
      criteria: 'Log 5 habit check-ins',
      progress: Math.min(5, completedHabitLogsTotal),
      target: 5,
      unlocked: completedHabitLogsTotal >= 5,
      iconKey: 'streak',
    },
    {
      id: 'seven-day-orbit',
      title: 'Seven-Day Rhythm',
      category: 'Habits',
      description: 'Built a 7-day streak on any scheduled habit.',
      criteria: 'Reach a 7-day habit streak',
      progress: Math.min(7, bestStreak),
      target: 7,
      unlocked: bestStreak >= 7,
      iconKey: 'streak',
    },
    {
      id: 'deep-focus',
      title: 'Deep Study Explorer',
      category: 'Education',
      description: 'Dedicated focused study time logged in Education.',
      criteria: 'Log 60+ minutes of study sessions',
      progress: Math.min(60, studyMinutesTotal),
      target: 60,
      unlocked: studyMinutesTotal >= 60,
      iconKey: 'study',
    },
    {
      id: 'class-regular',
      title: 'Present & Accounted',
      category: 'Education',
      description: 'Tracked classes consistently to protect your target.',
      criteria: 'Mark 5 classes attended',
      progress: Math.min(5, attendedTotal),
      target: 5,
      unlocked: attendedTotal >= 5,
      iconKey: 'attendance',
    },
    {
      id: 'med-guardian',
      title: 'Care Routine Pro',
      category: 'Wellness',
      description: 'Stayed on top of personal medication reminders.',
      criteria: 'Log 5 taken medication doses',
      progress: Math.min(5, medsTakenTotal),
      target: 5,
      unlocked: medsTakenTotal >= 5,
      iconKey: 'meds',
    },
    {
      id: 'hydration-harmony',
      title: 'Rest & Hydration',
      category: 'Wellness',
      description: 'Checked in with sleep or water tracking.',
      criteria: 'Log wellness on 3 days',
      progress: Math.min(3, wellnessDaysLogged),
      target: 3,
      unlocked: wellnessDaysLogged >= 3,
      iconKey: 'hydration',
    },
    {
      id: 'milestone-climber',
      title: 'Milestone Climber',
      category: 'Focus',
      description: 'Broke big dreams into meaningful steps.',
      criteria: 'Complete 3 dream milestones',
      progress: Math.min(3, completedMilestones),
      target: 3,
      unlocked: completedMilestones >= 3,
      iconKey: 'milestone',
    },
    {
      id: 'dream-achiever',
      title: 'Dream Realized',
      category: 'Creative',
      description: 'Turned a personal dream from vision into reality.',
      criteria: 'Complete 1 goal or dream',
      progress: Math.min(1, completedGoals),
      target: 1,
      unlocked: completedGoals >= 1,
      iconKey: 'dream',
    },
    {
      id: 'project-shipper',
      title: 'Builder & Shipper',
      category: 'Focus',
      description: 'Carried a personal project all the way to Done.',
      criteria: 'Finish 1 project in MY PROJECTS',
      progress: Math.min(1, shippedProjects),
      target: 1,
      unlocked: shippedProjects >= 1,
      iconKey: 'project',
    },
    {
      id: 'memory-keeper',
      title: 'Era Chronicler',
      category: 'Creative',
      description: 'Saved meaningful moments for your future self.',
      criteria: 'Capture 3 memories',
      progress: Math.min(3, memories.length),
      target: 3,
      unlocked: memories.length >= 3,
      iconKey: 'memory',
    },
    {
      id: 'mindful-spender',
      title: 'Mindful Steward',
      category: 'Finance',
      description: 'Brought clarity to income and expenses in MY MONEY.',
      criteria: 'Log 5 manual transactions',
      progress: Math.min(5, transactions.length),
      target: 5,
      unlocked: transactions.length >= 5,
      iconKey: 'finance',
    },
    {
      id: 'brain-dumper',
      title: 'Clear Mind',
      category: 'Creative',
      description: 'Captured thoughts quickly via text or voice notes.',
      criteria: 'Save 3 quick notes',
      progress: Math.min(3, notes.length),
      target: 3,
      unlocked: notes.length >= 3,
      iconKey: 'note',
    },
    {
      id: 'mission-claimer',
      title: 'Reward Collector',
      category: 'Habits',
      description: 'Celebrated progress by claiming daily or weekly missions.',
      criteria: 'Claim 3 missions or challenges',
      progress: Math.min(3, claimedSet.size),
      target: 3,
      unlocked: claimedSet.size >= 3,
      iconKey: 'mission',
    },
    {
      id: 'level-five-luminary',
      title: 'Era Luminary',
      category: 'Creative',
      description: 'Reached Level 5 across all pillars of your life.',
      criteria: 'Reach Life Level 5 (1,000+ XP)',
      progress: Math.min(5, levelInfo.level),
      target: 5,
      unlocked: levelInfo.level >= 5,
      iconKey: 'level',
    },
  ];

  const collectibles: EvaluatedCollectible[] = THEME_COLLECTIBLES.map((item) => ({
    ...item,
    unlocked: levelInfo.level >= item.requiredLevel,
    equipped: equippedSet.has(item.id),
  }));

  const activeUniverseCollectibles = collectibles.filter(
    (c) => c.universeId === activeUniverse
  );

  const equippedActiveCollectibles = activeUniverseCollectibles.filter(
    (c) => c.unlocked && c.equipped
  );

  return {
    levelInfo,
    dailyMissions,
    weeklyChallenges,
    badges,
    unlockedBadgeCount: badges.filter((b) => b.unlocked).length,
    collectibles,
    activeUniverseCollectibles,
    equippedActiveCollectibles,
    claimableCount:
      dailyMissions.filter((m) => m.completed && !m.claimed).length +
      weeklyChallenges.filter((m) => m.completed && !m.claimed).length,
  };
}
