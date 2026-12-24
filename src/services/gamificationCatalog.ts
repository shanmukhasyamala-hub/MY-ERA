import { computeLevelFromXp, getPastDateKeys } from '../utils/lifeMath';
import { loadVisionBoardLocal } from './visionBoardStorage';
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

export type BadgeGroupId =
  | 'weekly-monthly'
  | 'vision-dreams'
  | 'focus-study'
  | 'brain-memories'
  | 'wellness-money'
  | 'annual-specials';

export interface AchievementBadge {
  id: string;
  slotIndex: number; // Exact 0..23 slot on the 10 official theme achievement sheets
  title: string;
  subtitle?: string;
  group: BadgeGroupId;
  groupLabel: string;
  category: 'Streaks' | 'Vision Board' | 'Focus & Study' | 'Memories & Brain' | 'Wellness & Money' | 'Annual Specials';
  xpReward: number;
  annualReset: boolean;
  description: string;
  criteria: string;
  progress: number;
  target: number;
  unlocked: boolean;
  unlockedDate: string;
}

export interface EraYearArchive {
  year: number;
  activeDays: number[];
  earnedBadges: Array<{
    id: string;
    slotIndex: number;
    title: string;
    xpReward: number;
    category: AchievementBadge['category'];
    unlockedDate: string;
  }>;
  totalBadgeXp: number;
  isCurrentYear: boolean;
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

export const BADGE_GROUP_LABELS: Record<BadgeGroupId, string> = {
  'weekly-monthly': 'Weekly & Monthly Streaks',
  'vision-dreams': 'Vision Board & Dream Milestones',
  'focus-study': 'Focus, Study & Projects',
  'brain-memories': 'Brain, Diary & Memories',
  'wellness-money': 'Wellness & My Money',
  'annual-specials': 'Feel-Good & Annual Specials',
};

export interface OfficialAchievementMeta {
  id: string;
  slotIndex: number;
  title: string;
  xpReward: number;
  group: BadgeGroupId;
}

export const OFFICIAL_ACHIEVEMENT_META: OfficialAchievementMeta[] = [
  { id: '7-day-spark', slotIndex: 0, title: '7-Day Spark', xpReward: 250, group: 'weekly-monthly' },
  { id: 'two-week-rhythm', slotIndex: 1, title: 'Two-Week Rhythm', xpReward: 400, group: 'weekly-monthly' },
  { id: 'monthly-anchor', slotIndex: 2, title: 'Monthly Anchor', xpReward: 750, group: 'weekly-monthly' },
  { id: 'weekend-warrior', slotIndex: 3, title: 'Weekend Warrior', xpReward: 200, group: 'weekly-monthly' },
  { id: 'first-pin-placed', slotIndex: 4, title: 'First Pin Placed', xpReward: 100, group: 'vision-dreams' },
  { id: 'custom-sticker-creator', slotIndex: 5, title: 'Custom Sticker Creator', xpReward: 150, group: 'vision-dreams' },
  { id: 'board-architect', slotIndex: 6, title: 'Board Architect', xpReward: 300, group: 'vision-dreams' },
  { id: 'dream-realized', slotIndex: 7, title: 'Dream Realized', xpReward: 1000, group: 'vision-dreams' },
  { id: 'deep-work-diver', slotIndex: 8, title: 'Deep Work Diver', xpReward: 200, group: 'focus-study' },
  { id: 'exam-mode-ready', slotIndex: 9, title: 'Exam Mode Ready', xpReward: 500, group: 'focus-study' },
  { id: 'builder-shipper', slotIndex: 10, title: 'Builder & Shipper', xpReward: 1000, group: 'focus-study' },
  { id: 'early-bird', slotIndex: 11, title: 'Early Bird', xpReward: 150, group: 'focus-study' },
  { id: 'voice-keeper', slotIndex: 12, title: 'Voice Keeper', xpReward: 150, group: 'brain-memories' },
  { id: 'era-chronicler', slotIndex: 13, title: 'Era Chronicler', xpReward: 300, group: 'brain-memories' },
  { id: 'secret-vault-writer', slotIndex: 14, title: 'Secret Vault Writer', xpReward: 250, group: 'brain-memories' },
  { id: 'pdf-time-capsule', slotIndex: 15, title: 'PDF Time Capsule', xpReward: 150, group: 'brain-memories' },
  { id: 'hydration-hero', slotIndex: 16, title: 'Hydration Hero', xpReward: 200, group: 'wellness-money' },
  { id: 'balanced-era', slotIndex: 17, title: 'Balanced Era', xpReward: 300, group: 'wellness-money' },
  { id: 'smart-saver', slotIndex: 18, title: 'Smart Saver', xpReward: 300, group: 'wellness-money' },
  { id: 'budget-boss', slotIndex: 19, title: 'Budget Boss', xpReward: 500, group: 'wellness-money' },
  { id: 'gentle-reset', slotIndex: 20, title: 'Gentle Reset', xpReward: 200, group: 'annual-specials' },
  { id: 'all-universe-collector', slotIndex: 21, title: 'All-Universe Collector', xpReward: 1200, group: 'annual-specials' },
  { id: 'annual-era-keeper', slotIndex: 22, title: 'Annual Era Keeper', xpReward: 2500, group: 'annual-specials' },
  { id: 'day-366-grand-master', slotIndex: 23, title: 'Day 366 · Grand Master', xpReward: 10000, group: 'annual-specials' },
];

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

/**
 * Maps a YYYY-MM-DD key to the fixed 366-day leap-calendar day index (1..366)
 * so every month/day maps cleanly onto the 366-day badge calendar sheets:
 * Jan 1..31 -> 1..31, Feb 1..29 -> 32..60, Mar 1..31 -> 61..91, ..., Dec 31 -> 366.
 */
const MONTH_START_DOY_366 = [1, 32, 61, 92, 122, 153, 183, 214, 245, 275, 306, 336];

export function dateKeyToCalendarDay366(dateKey: string): { year: number; dayOfYear: number } | null {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}/.test(dateKey)) return null;
  const year = Number(dateKey.slice(0, 4));
  const month = Number(dateKey.slice(5, 7));
  const day = Number(dateKey.slice(8, 10));
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const doy = MONTH_START_DOY_366[month - 1] + (day - 1);
  return { year, dayOfYear: Math.max(1, Math.min(366, doy)) };
}

export function formatFriendlyDate(dateKey: string): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}/.test(dateKey)) return dateKey || 'Today';
  const dt = new Date(`${dateKey.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getPdfCapsuleStorageKey(uid: string): string {
  return `my_era_pdf_capsule_exported_v1_${uid}`;
}

export function markPdfTimeCapsuleExported(uid: string | undefined, dateKey?: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    const val = dateKey || new Date().toISOString().slice(0, 10);
    window.localStorage.setItem(getPdfCapsuleStorageKey(uid), val);
  } catch {
    // ignore storage quota
  }
}

function hasPdfTimeCapsuleExported(uid: string | undefined): string | null {
  if (!uid || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(getPdfCapsuleStorageKey(uid));
  } catch {
    return null;
  }
}

function recordAndReadVisitedUniverses(uid: string | undefined, activeUniverse: UniverseId): string[] {
  if (!uid || typeof window === 'undefined') return [activeUniverse];
  const key = `my_era_visited_universes_v1_${uid}`;
  try {
    const raw = window.localStorage.getItem(key);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const set = new Set<string>(Array.isArray(list) ? list : []);
    set.add(activeUniverse);
    const next = Array.from(set);
    window.localStorage.setItem(key, JSON.stringify(next));
    return next;
  } catch {
    return [activeUniverse];
  }
}

function hasDiaryVaultConfigured(uid: string | undefined): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(`my_era_diary_storage_settings_v1_${uid}`));
  } catch {
    return false;
  }
}

interface StoredHallOfEras {
  [yearStr: string]: {
    year: number;
    activeDays: number[];
    earnedBadges: EraYearArchive['earnedBadges'];
  };
}

function syncHallOfErasLocal(
  uid: string | undefined,
  currentYear: number,
  currentActiveDays: number[],
  currentBadges: AchievementBadge[]
): StoredHallOfEras {
  if (!uid || typeof window === 'undefined') return {};
  const key = `my_era_hall_of_eras_v1_${uid}`;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: StoredHallOfEras = raw ? JSON.parse(raw) : {};
    const safeStore: StoredHallOfEras =
      parsed && typeof parsed === 'object' ? { ...parsed } : {};

    // Always snapshot the current year so on Jan 1 rollover past year's badges are preserved forever
    safeStore[String(currentYear)] = {
      year: currentYear,
      activeDays: currentActiveDays,
      earnedBadges: currentBadges
        .filter((b) => b.unlocked)
        .map((b) => ({
          id: b.id,
          slotIndex: b.slotIndex,
          title: b.title,
          xpReward: b.xpReward,
          category: b.category,
          unlockedDate: b.unlockedDate,
        })),
    };

    window.localStorage.setItem(key, JSON.stringify(safeStore));
    return safeStore;
  } catch {
    return {};
  }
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
  const todayParsed = dateKeyToCalendarDay366(todayKey) || {
    year: new Date().getFullYear(),
    dayOfYear: 1,
  };
  const currentYear = todayParsed.year;
  const currentDayOfYear = todayParsed.dayOfYear;
  const currentYearPrefix = `${currentYear}-`;

  // Collect all active dates by year across all real Firestore records
  const activeDatesByYear = new Map<number, Set<string>>();
  const registerDate = (dk: string | undefined) => {
    if (!dk || !/^\d{4}-\d{2}-\d{2}/.test(dk)) return;
    const clean = dk.slice(0, 10);
    const yr = Number(clean.slice(0, 4));
    if (!Number.isFinite(yr)) return;
    let set = activeDatesByYear.get(yr);
    if (!set) {
      set = new Set<string>();
      activeDatesByYear.set(yr, set);
    }
    set.add(clean);
  };

  tasks.filter((t) => t.completed).forEach((t) => registerDate(t.dueDate));
  habitLogs.filter((l) => l.completed).forEach((l) => registerDate(l.dateKey));
  attendanceLogs.forEach((l) => registerDate(l.dateKey));
  medicationLogs.filter((l) => l.status === 'taken').forEach((l) => registerDate(l.dateKey));
  wellnessLogs
    .filter((w) => w.waterGlasses > 0 || w.sleepHours > 0 || w.mood > 0)
    .forEach((w) => registerDate(w.dateKey));
  notes.forEach((n) => registerDate(n.dateKey));
  studySessions.forEach((s) => registerDate(s.dateKey));
  memories.forEach((m) => registerDate(m.dateKey));
  transactions.forEach((t) => registerDate(t.dateKey));

  const currentYearDateSet = activeDatesByYear.get(currentYear) || new Set<string>();
  const currentYearDateList = Array.from(currentYearDateSet).sort();

  const activeDaysThisYearSet = new Set<number>();
  let weekendActiveDaysThisYear = 0;
  for (const dk of currentYearDateList) {
    const parsed = dateKeyToCalendarDay366(dk);
    if (parsed) activeDaysThisYearSet.add(parsed.dayOfYear);
    const dt = new Date(`${dk}T12:00:00Z`);
    const dow = dt.getUTCDay();
    if (dow === 0 || dow === 6) weekendActiveDaysThisYear++;
  }
  const activeDaysThisYear = Array.from(activeDaysThisYearSet).sort((a, b) => a - b);

  // Compute longest consecutive streak within current calendar year (resets Jan 1)
  let longestActiveStreakThisYear = 0;
  let runningStreak = 0;
  let prevDayMs: number | null = null;
  let gentleResetCount = 0;
  for (const dk of currentYearDateList) {
    const ms = Date.parse(`${dk}T12:00:00Z`);
    if (prevDayMs === null) {
      runningStreak = 1;
    } else {
      const diffDays = Math.round((ms - prevDayMs) / 86_400_000);
      if (diffDays === 1) {
        runningStreak++;
      } else if (diffDays > 1) {
        gentleResetCount++;
        runningStreak = 1;
      }
    }
    if (runningStreak > longestActiveStreakThisYear) {
      longestActiveStreakThisYear = runningStreak;
    }
    prevDayMs = ms;
  }

  // Live metrics from real Firestore data (zero fake stats)
  const completedTasksTotal = tasks.filter((t) => t.completed).length;
  const completedTasksToday = tasks.filter((t) => t.completed && t.dueDate === todayKey).length;
  const completedTasksWeek = tasks.filter(
    (t) => t.completed && (last7Keys.has(t.dueDate) || t.dueDate === todayKey)
  ).length;
  const highPriorityTasksDone = tasks.filter((t) => t.completed && t.priority === 'high').length;

  const completedHabitsToday = habitLogs.filter(
    (l) => l.completed && l.dateKey === todayKey
  ).length;
  const completedHabitsWeek = habitLogs.filter(
    (l) => l.completed && last7Keys.has(l.dateKey)
  ).length;
  const bestHabitStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
  const effectiveStreakThisYear = Math.max(longestActiveStreakThisYear, bestHabitStreak);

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
  const hydrationGoalDays = wellnessLogs.filter(
    (w) => w.waterGlasses >= Math.max(4, w.waterTarget || 8)
  ).length;
  const balancedWellnessDays = wellnessLogs.filter(
    (w) => w.waterGlasses > 0 || w.sleepHours > 0
  ).length;

  const notesToday = notes.filter((n) => n.dateKey === todayKey).length;
  const voiceNotesCount = notes.filter((n) => n.source === 'voice').length;

  const studyMinutesTotal = studySessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0
  );
  const studyMinutesWeek = studySessions
    .filter((s) => last7Keys.has(s.dateKey))
    .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
  const studyToday = studySessions.filter((s) => s.dateKey === todayKey).length;

  const activeGoals = goals.filter((g) => g.status !== 'archived');
  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const completedMilestones = goals.reduce(
    (sum, g) => sum + (g.milestones || []).filter((m) => m.done).length,
    0
  );
  const shippedProjects = projects.filter((p) => p.status === 'done').length;

  // Vision Board live counts (from synced local cache)
  const visionState = profile?.uid ? loadVisionBoardLocal(profile.uid) : null;
  const visionPinnedItemsCount =
    activeGoals.length + (visionState ? visionState.items.length : 0);
  const customStickersCount = visionState ? visionState.customStickers.length : 0;

  // Finance metrics
  const currentMonthPrefix = todayKey.slice(0, 7);
  const thisMonthExpenses = transactions
    .filter((t) => t.type === 'expense' && (t.monthKey === currentMonthPrefix || t.dateKey.startsWith(currentMonthPrefix)))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const monthlyBudget = profile?.monthlyBudget ?? 0;
  const withinBudgetWithLogs =
    transactions.length >= 10 && (monthlyBudget <= 0 || thisMonthExpenses <= monthlyBudget);

  // Additional real triggers
  const pdfExportedDate = hasPdfTimeCapsuleExported(profile?.uid);
  const visitedUniverses = recordAndReadVisitedUniverses(profile?.uid, activeUniverse);
  const diaryConfigured = hasDiaryVaultConfigured(profile?.uid);

  const friendlyToday = formatFriendlyDate(todayKey);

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

  // =========================================================================
  // 24 OFFICIAL ACHIEVEMENT BADGES (EXACT MATCH TO ALL 10 THEME SHEETS)
  // =========================================================================
  const badges: AchievementBadge[] = [
    // --- Panel 0: WEEKLY & MONTHLY STREAKS (Reset Jan 1 into Hall of Eras) ---
    {
      id: '7-day-spark',
      slotIndex: 0,
      title: '7-Day Spark',
      group: 'weekly-monthly',
      groupLabel: BADGE_GROUP_LABELS['weekly-monthly'],
      category: 'Streaks',
      xpReward: 250,
      annualReset: true,
      description: 'Sustained a 7-day daily or habit streak inside your current era.',
      criteria: `Reach a 7-day streak in ${currentYear}`,
      progress: Math.min(7, effectiveStreakThisYear),
      target: 7,
      unlocked: effectiveStreakThisYear >= 7,
      unlockedDate: friendlyToday,
    },
    {
      id: 'two-week-rhythm',
      slotIndex: 1,
      title: 'Two-Week Rhythm',
      group: 'weekly-monthly',
      groupLabel: BADGE_GROUP_LABELS['weekly-monthly'],
      category: 'Streaks',
      xpReward: 400,
      annualReset: true,
      description: 'Fourteen days of steady rhythm turning intention into second nature.',
      criteria: `Reach a 14-day streak in ${currentYear}`,
      progress: Math.min(14, effectiveStreakThisYear),
      target: 14,
      unlocked: effectiveStreakThisYear >= 14,
      unlockedDate: friendlyToday,
    },
    {
      id: 'monthly-anchor',
      slotIndex: 2,
      title: 'Monthly Anchor',
      group: 'weekly-monthly',
      groupLabel: BADGE_GROUP_LABELS['weekly-monthly'],
      category: 'Streaks',
      xpReward: 750,
      annualReset: true,
      description: 'Anchored your year with 30 active check-in days.',
      criteria: `Log 30 active days in ${currentYear}`,
      progress: Math.min(30, activeDaysThisYear.length),
      target: 30,
      unlocked: activeDaysThisYear.length >= 30,
      unlockedDate: friendlyToday,
    },
    {
      id: 'weekend-warrior',
      slotIndex: 3,
      title: 'Weekend Warrior',
      group: 'weekly-monthly',
      groupLabel: BADGE_GROUP_LABELS['weekly-monthly'],
      category: 'Streaks',
      xpReward: 200,
      annualReset: true,
      description: 'Protected your personal momentum even across restful weekends.',
      criteria: `Stay active on 4 weekend days in ${currentYear}`,
      progress: Math.min(4, weekendActiveDaysThisYear),
      target: 4,
      unlocked: weekendActiveDaysThisYear >= 4,
      unlockedDate: friendlyToday,
    },

    // --- Panel 1: VISION BOARD & DREAM MILESTONES ---
    {
      id: 'first-pin-placed',
      slotIndex: 4,
      title: 'First Pin Placed',
      group: 'vision-dreams',
      groupLabel: BADGE_GROUP_LABELS['vision-dreams'],
      category: 'Vision Board',
      xpReward: 100,
      annualReset: false,
      description: 'Pinned your very first dream or sticker onto your tactile Vision Board.',
      criteria: 'Pin 1 dream or sticker on MY DREAMS',
      progress: Math.min(1, visionPinnedItemsCount),
      target: 1,
      unlocked: visionPinnedItemsCount >= 1,
      unlockedDate: friendlyToday,
    },
    {
      id: 'custom-sticker-creator',
      slotIndex: 5,
      title: 'Custom Sticker Creator',
      group: 'vision-dreams',
      groupLabel: BADGE_GROUP_LABELS['vision-dreams'],
      category: 'Vision Board',
      xpReward: 150,
      annualReset: false,
      description: 'Turned a personal photo into a custom die-cut Vision Board sticker.',
      criteria: 'Create 1 custom sticker in MY DREAMS',
      progress: Math.min(1, customStickersCount),
      target: 1,
      unlocked: customStickersCount >= 1,
      unlockedDate: friendlyToday,
    },
    {
      id: 'board-architect',
      slotIndex: 6,
      title: 'Board Architect',
      group: 'vision-dreams',
      groupLabel: BADGE_GROUP_LABELS['vision-dreams'],
      category: 'Vision Board',
      xpReward: 300,
      annualReset: false,
      description: 'Curated a rich, layered Vision Board filled with dreams and keepsakes.',
      criteria: 'Arrange 10+ dreams or stickers on your board',
      progress: Math.min(10, visionPinnedItemsCount),
      target: 10,
      unlocked: visionPinnedItemsCount >= 10,
      unlockedDate: friendlyToday,
    },
    {
      id: 'dream-realized',
      slotIndex: 7,
      title: 'Dream Realized',
      group: 'vision-dreams',
      groupLabel: BADGE_GROUP_LABELS['vision-dreams'],
      category: 'Vision Board',
      xpReward: 1000,
      annualReset: false,
      description: 'Carried a cherished dream all the way from Vision Board into real life.',
      criteria: 'Complete 1 dream in MY DREAMS',
      progress: Math.min(1, completedGoals),
      target: 1,
      unlocked: completedGoals >= 1,
      unlockedDate: friendlyToday,
    },

    // --- Panel 2: FOCUS, STUDY & PROJECTS ---
    {
      id: 'deep-work-diver',
      slotIndex: 8,
      title: 'Deep Work Diver',
      group: 'focus-study',
      groupLabel: BADGE_GROUP_LABELS['focus-study'],
      category: 'Focus & Study',
      xpReward: 200,
      annualReset: false,
      description: 'Completed deeply focused Pomodoro or study sessions with zero rush.',
      criteria: 'Log 60+ minutes of study sessions',
      progress: Math.min(60, studyMinutesTotal),
      target: 60,
      unlocked: studyMinutesTotal >= 60,
      unlockedDate: friendlyToday,
    },
    {
      id: 'exam-mode-ready',
      slotIndex: 9,
      title: 'Exam Mode Ready',
      group: 'focus-study',
      groupLabel: BADGE_GROUP_LABELS['focus-study'],
      category: 'Focus & Study',
      xpReward: 500,
      annualReset: false,
      description: 'Built dependable academic rhythm through steady class attendance and prep.',
      criteria: 'Attend 5 classes or log 4 study sessions',
      progress: Math.min(5, Math.max(attendedTotal, studySessions.length)),
      target: 5,
      unlocked: attendedTotal >= 5 || studySessions.length >= 4,
      unlockedDate: friendlyToday,
    },
    {
      id: 'builder-shipper',
      slotIndex: 10,
      title: 'Builder & Shipper',
      group: 'focus-study',
      groupLabel: BADGE_GROUP_LABELS['focus-study'],
      category: 'Focus & Study',
      xpReward: 1000,
      annualReset: false,
      description: 'Took a real project from first draft all the way across the finish line.',
      criteria: 'Finish 1 project in MY PROJECTS',
      progress: Math.min(1, shippedProjects),
      target: 1,
      unlocked: shippedProjects >= 1,
      unlockedDate: friendlyToday,
    },
    {
      id: 'early-bird',
      slotIndex: 11,
      title: 'Early Bird',
      group: 'focus-study',
      groupLabel: BADGE_GROUP_LABELS['focus-study'],
      category: 'Focus & Study',
      xpReward: 150,
      annualReset: false,
      description: 'Tackled key priority quests ahead of the curve.',
      criteria: 'Complete 3 tasks (or 2 high-priority quests)',
      progress: Math.min(3, Math.max(completedTasksTotal, highPriorityTasksDone)),
      target: 3,
      unlocked: completedTasksTotal >= 3 || highPriorityTasksDone >= 2,
      unlockedDate: friendlyToday,
    },

    // --- Panel 3: BRAIN, DIARY & MEMORIES ---
    {
      id: 'voice-keeper',
      slotIndex: 12,
      title: 'Voice Keeper',
      group: 'brain-memories',
      groupLabel: BADGE_GROUP_LABELS['brain-memories'],
      category: 'Memories & Brain',
      xpReward: 150,
      annualReset: false,
      description: 'Captured fleeting thoughts effortlessly using Brain voice or quick notes.',
      criteria: 'Record 1 voice note (or save 3 quick notes)',
      progress: voiceNotesCount >= 1 ? 1 : Math.min(3, notes.length),
      target: voiceNotesCount >= 1 ? 1 : 3,
      unlocked: voiceNotesCount >= 1 || notes.length >= 3,
      unlockedDate: friendlyToday,
    },
    {
      id: 'era-chronicler',
      slotIndex: 13,
      title: 'Era Chronicler',
      group: 'brain-memories',
      groupLabel: BADGE_GROUP_LABELS['brain-memories'],
      category: 'Memories & Brain',
      xpReward: 300,
      annualReset: false,
      description: 'Preserved treasured Polaroid moments inside your MY MEMORIES gallery.',
      criteria: 'Save 3 memories in MY MEMORIES',
      progress: Math.min(3, memories.length),
      target: 3,
      unlocked: memories.length >= 3,
      unlockedDate: friendlyToday,
    },
    {
      id: 'secret-vault-writer',
      slotIndex: 14,
      title: 'Secret Vault Writer',
      group: 'brain-memories',
      groupLabel: BADGE_GROUP_LABELS['brain-memories'],
      category: 'Memories & Brain',
      xpReward: 250,
      annualReset: false,
      description: 'Opened a private sanctuary for honest reflections in Secret Diary.',
      criteria: 'Configure Secret Diary vault or save 5 notes',
      progress: diaryConfigured ? 1 : Math.min(5, notes.length),
      target: diaryConfigured ? 1 : 5,
      unlocked: diaryConfigured || notes.length >= 5,
      unlockedDate: friendlyToday,
    },
    {
      id: 'pdf-time-capsule',
      slotIndex: 15,
      title: 'PDF Time Capsule',
      group: 'brain-memories',
      groupLabel: BADGE_GROUP_LABELS['brain-memories'],
      category: 'Memories & Brain',
      xpReward: 150,
      annualReset: false,
      description: 'Exported a keepsake Vision Board or Achievement Card to treasure offline.',
      criteria: 'Export your Vision Board or an Achievement PNG',
      progress: pdfExportedDate ? 1 : 0,
      target: 1,
      unlocked: Boolean(pdfExportedDate),
      unlockedDate: pdfExportedDate ? formatFriendlyDate(pdfExportedDate) : friendlyToday,
    },

    // --- Panel 4: WELLNESS & MY MONEY ---
    {
      id: 'hydration-hero',
      slotIndex: 16,
      title: 'Hydration Hero',
      group: 'wellness-money',
      groupLabel: BADGE_GROUP_LABELS['wellness-money'],
      category: 'Wellness & Money',
      xpReward: 200,
      annualReset: false,
      description: 'Met your daily hydration goal across multiple wellness check-ins.',
      criteria: 'Reach your daily water target on 3 days',
      progress: Math.min(3, hydrationGoalDays),
      target: 3,
      unlocked: hydrationGoalDays >= 3,
      unlockedDate: friendlyToday,
    },
    {
      id: 'balanced-era',
      slotIndex: 17,
      title: 'Balanced Era',
      group: 'wellness-money',
      groupLabel: BADGE_GROUP_LABELS['wellness-money'],
      category: 'Wellness & Money',
      xpReward: 300,
      annualReset: false,
      description: 'Balanced rest, water, and self-care routines with gentle consistency.',
      criteria: 'Log wellness or medication care across 5 days',
      progress: Math.min(5, balancedWellnessDays + Math.min(5, medsTakenTotal)),
      target: 5,
      unlocked: balancedWellnessDays + medsTakenTotal >= 5,
      unlockedDate: friendlyToday,
    },
    {
      id: 'smart-saver',
      slotIndex: 18,
      title: 'Smart Saver',
      group: 'wellness-money',
      groupLabel: BADGE_GROUP_LABELS['wellness-money'],
      category: 'Wellness & Money',
      xpReward: 300,
      annualReset: false,
      description: 'Brought mindful clarity to every rupee and expense in MY MONEY.',
      criteria: 'Log 5 transactions in MY MONEY',
      progress: Math.min(5, transactions.length),
      target: 5,
      unlocked: transactions.length >= 5,
      unlockedDate: friendlyToday,
    },
    {
      id: 'budget-boss',
      slotIndex: 19,
      title: 'Budget Boss',
      group: 'wellness-money',
      groupLabel: BADGE_GROUP_LABELS['wellness-money'],
      category: 'Wellness & Money',
      xpReward: 500,
      annualReset: false,
      description: 'Tracked your finances consistently while staying inside your monthly plan.',
      criteria: 'Log 10+ transactions within your monthly budget',
      progress: Math.min(10, transactions.length),
      target: 10,
      unlocked: withinBudgetWithLogs,
      unlockedDate: friendlyToday,
    },

    // --- Panel 5: FEEL-GOOD & ANNUAL SPECIALS ---
    {
      id: 'gentle-reset',
      slotIndex: 20,
      title: 'Gentle Reset',
      group: 'annual-specials',
      groupLabel: BADGE_GROUP_LABELS['annual-specials'],
      category: 'Annual Specials',
      xpReward: 200,
      annualReset: false,
      description: 'Returned with self-compassion after a pause — progress never demands perfection.',
      criteria: 'Return kindly after a quiet day (or 2+ active days)',
      progress: Math.min(2, gentleResetCount > 0 ? 2 : activeDaysThisYear.length),
      target: 2,
      unlocked: gentleResetCount > 0 || activeDaysThisYear.length >= 2,
      unlockedDate: friendlyToday,
    },
    {
      id: 'all-universe-collector',
      slotIndex: 21,
      title: 'All-Universe Collector',
      group: 'annual-specials',
      groupLabel: BADGE_GROUP_LABELS['annual-specials'],
      category: 'Annual Specials',
      xpReward: 1200,
      annualReset: false,
      description: 'Visited all 10 MY ERA theme worlds from Pastel Scrapbook to Cat & Mouse Chase.',
      criteria: 'Explore all 10 MY ERA themes',
      progress: Math.min(10, visitedUniverses.length),
      target: 10,
      unlocked: visitedUniverses.length >= 10,
      unlockedDate: friendlyToday,
    },
    {
      id: 'annual-era-keeper',
      slotIndex: 22,
      title: 'Annual Era Keeper',
      group: 'annual-specials',
      groupLabel: BADGE_GROUP_LABELS['annual-specials'],
      category: 'Annual Specials',
      xpReward: 2500,
      annualReset: true,
      description: 'Showed up for half the year — archived permanently in your Hall of Eras.',
      criteria: `Log 180 active days in ${currentYear}`,
      progress: Math.min(180, activeDaysThisYear.length),
      target: 180,
      unlocked: activeDaysThisYear.length >= 180,
      unlockedDate: friendlyToday,
    },
    {
      id: 'day-366-grand-master',
      slotIndex: 23,
      title: 'Day 366 · Grand Master',
      subtitle: 'You Have Done Well',
      group: 'annual-specials',
      groupLabel: BADGE_GROUP_LABELS['annual-specials'],
      category: 'Annual Specials',
      xpReward: 10000,
      annualReset: true,
      description: 'Completed a full year of dedication across MY ERA. You Have Done Well.',
      criteria: `Complete 366 active days in ${currentYear}`,
      progress: Math.min(366, activeDaysThisYear.length),
      target: 366,
      unlocked: activeDaysThisYear.length >= 366,
      unlockedDate: friendlyToday,
    },
  ];

  // Sync Hall of Eras archives (preserving past years on Jan 1 rollover)
  const storedArchives = syncHallOfErasLocal(
    profile?.uid,
    currentYear,
    activeDaysThisYear,
    badges
  );

  // Merge any historical years discovered in real Firestore timestamps with local Hall of Eras archive
  const allArchiveYears = new Set<number>([currentYear]);
  for (const yr of activeDatesByYear.keys()) allArchiveYears.add(yr);
  for (const yrKey of Object.keys(storedArchives)) {
    const n = Number(yrKey);
    if (Number.isFinite(n)) allArchiveYears.add(n);
  }

  const hallOfEras: EraYearArchive[] = Array.from(allArchiveYears)
    .sort((a, b) => b - a)
    .map((yr) => {
      const isCurr = yr === currentYear;
      if (isCurr) {
        const earned = badges
          .filter((b) => b.unlocked)
          .map((b) => ({
            id: b.id,
            slotIndex: b.slotIndex,
            title: b.title,
            xpReward: b.xpReward,
            category: b.category,
            unlockedDate: b.unlockedDate,
          }));
        return {
          year: yr,
          activeDays: activeDaysThisYear,
          earnedBadges: earned,
          totalBadgeXp: earned.reduce((s, b) => s + b.xpReward, 0),
          isCurrentYear: true,
        };
      }

      const stored = storedArchives[String(yr)];
      const firestoreDates = activeDatesByYear.get(yr);
      const daysSet = new Set<number>(stored?.activeDays || []);
      if (firestoreDates) {
        for (const dk of firestoreDates) {
          const parsed = dateKeyToCalendarDay366(dk);
          if (parsed) daysSet.add(parsed.dayOfYear);
        }
      }
      const activeDays = Array.from(daysSet).sort((a, b) => a - b);
      const earned = stored?.earnedBadges || [];

      return {
        year: yr,
        activeDays,
        earnedBadges: earned,
        totalBadgeXp: earned.reduce((s, b) => s + b.xpReward, 0),
        isCurrentYear: false,
      };
    });

  // Suppress unused variable lint if currentYearPrefix is kept for clarity
  void currentYearPrefix;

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
    currentYear,
    currentDayOfYear,
    activeDaysThisYear,
    hallOfEras,
    collectibles,
    activeUniverseCollectibles,
    equippedActiveCollectibles,
    claimableCount:
      dailyMissions.filter((m) => m.completed && !m.claimed).length +
      weeklyChallenges.filter((m) => m.completed && !m.claimed).length,
  };
}
