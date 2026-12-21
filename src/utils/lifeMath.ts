import type { HabitLog, UniverseId, UserHabit } from '../types';

export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function safeTimezone(tz?: string | null): string {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'UTC';
  }
}

export function getDateKeyInTimezone(tz?: string | null, date = new Date()): string {
  const validTz = safeTimezone(tz);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: validTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function getTimeKeyInTimezone(tz?: string | null, date = new Date()): string {
  const validTz = safeTimezone(tz);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: validTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hRaw = parts.find((p) => p.type === 'hour')?.value || '00';
  const h = hRaw === '24' ? '00' : hRaw.padStart(2, '0');
  const m = (parts.find((p) => p.type === 'minute')?.value || '00').padStart(2, '0');
  return `${h}:${m}`;
}

export function getDayOfWeekInTimezone(tz?: string | null, date = new Date()): number {
  const validTz = safeTimezone(tz);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: validTz,
    weekday: 'short',
  }).format(date);
  const idx = DAY_NAMES_SHORT.findIndex((d) => weekday.startsWith(d));
  return idx >= 0 ? idx : date.getDay();
}

export function getMonthKeyInTimezone(tz?: string | null, date = new Date()): string {
  return getDateKeyInTimezone(tz, date).slice(0, 7);
}

export function getPastDateKeys(tz?: string | null, count = 14): string[] {
  const keys: string[] = [];
  const now = Date.now();
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(now - i * 86_400_000);
    keys.push(getDateKeyInTimezone(tz, dt));
  }
  return keys;
}

export function formatLiveClock(tz?: string | null, date = new Date()) {
  const validTz = safeTimezone(tz);
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: validTz,
    hour: 'numeric',
    hour12: false,
  }).format(date);
  const hour = Number(hourStr) % 24;
  const greeting =
    hour < 5
      ? 'Late night focus'
      : hour < 12
        ? 'Good morning'
        : hour < 17
          ? 'Good afternoon'
          : 'Good evening';

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    timeZone: validTz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);

  const timeLabel = new Intl.DateTimeFormat(undefined, {
    timeZone: validTz,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  return { greeting, dateLabel, timeLabel, validTz };
}

export interface AttendanceStats {
  totalHeld: number;
  currentPct: number;
  safeToBunk: number;
  neededToRecover: number;
  status: 'safe' | 'caution' | 'danger';
}

export function computeAttendanceStats(
  attended: number,
  bunked: number,
  targetPct = 75
): AttendanceStats {
  const safeAttended = Math.max(0, attended);
  const safeBunked = Math.max(0, bunked);
  const totalHeld = safeAttended + safeBunked;
  const clampedTargetPct = Math.min(99, Math.max(1, targetPct));
  const target = clampedTargetPct / 100;

  if (totalHeld === 0) {
    return {
      totalHeld: 0,
      currentPct: 100,
      safeToBunk: 0,
      neededToRecover: 0,
      status: 'safe',
    };
  }

  const currentPct = (safeAttended / totalHeld) * 100;
  const rawSafe = Math.floor((safeAttended - target * totalHeld) / target);
  const safeToBunk = Math.max(0, rawSafe);
  const rawRecover = Math.ceil((target * totalHeld - safeAttended) / (1 - target));
  const neededToRecover = currentPct >= clampedTargetPct ? 0 : Math.max(1, rawRecover);

  const status: AttendanceStats['status'] =
    currentPct < clampedTargetPct
      ? 'danger'
      : currentPct < clampedTargetPct + 5
        ? 'caution'
        : 'safe';

  return {
    totalHeld,
    currentPct,
    safeToBunk,
    neededToRecover,
    status,
  };
}

export function getThemeAttendanceCue(
  universeId: UniverseId,
  stats: AttendanceStats,
  targetPct: number
): string {
  if (stats.totalHeld === 0) {
    return 'No classes logged yet — mark your first session to start live tracking.';
  }

  switch (universeId) {
    case 'space-odyssey':
      if (stats.status === 'danger') {
        return `Low Fuel Warning: Attend ${stats.neededToRecover} consecutive class${stats.neededToRecover === 1 ? '' : 'es'} to stabilize orbit above ${targetPct}%.`;
      }
      if (stats.status === 'caution') {
        return `Orbit Margin Tight: Fuel hovering near ${targetPct}% (${stats.safeToBunk} safe skip${stats.safeToBunk === 1 ? '' : 's'}).`;
      }
      return `Thrusters Optimal: ${stats.safeToBunk} safe-to-bunk orbit skip${stats.safeToBunk === 1 ? '' : 's'} available.`;

    case 'retro-arcade':
      if (stats.status === 'danger') {
        return `HP Drop Alert! Clear ${stats.neededToRecover} class${stats.neededToRecover === 1 ? '' : 'es'} in a row to recover ${targetPct}% HP.`;
      }
      return `Shield Full: ${stats.safeToBunk} 1UP safe bunk${stats.safeToBunk === 1 ? '' : 's'} banked.`;

    case 'cat-mouse-chase':
      if (stats.status === 'danger') {
        return `Trap Sprung! Attend ${stats.neededToRecover} class${stats.neededToRecover === 1 ? '' : 'es'} to reclaim your Swiss cheese buffer.`;
      }
      return `${stats.safeToBunk} free Swiss cheese wedge${stats.safeToBunk === 1 ? '' : 's'} (safe bunks) in stash!`;

    case 'parisian-bakery':
      if (stats.status === 'danger') {
        return `Oven Running Low: Attend ${stats.neededToRecover} session${stats.neededToRecover === 1 ? '' : 's'} to keep your showcase above ${targetPct}%.`;
      }
      return `Fresh Batch Ready: ${stats.safeToBunk} extra pastry break${stats.safeToBunk === 1 ? '' : 's'} safely available.`;

    case 'enchanted-studio':
      if (stats.status === 'danger') {
        return `Lanterns Dimming: Attend ${stats.neededToRecover} class${stats.neededToRecover === 1 ? '' : 'es'} to restore full island bloom.`;
      }
      return `Island Blooming: ${stats.safeToBunk} sunlit rest day${stats.safeToBunk === 1 ? '' : 's'} to spare.`;

    case 'alpine-chalet':
      if (stats.status === 'danger') {
        return `Trail Advisory: Attend ${stats.neededToRecover} session${stats.neededToRecover === 1 ? '' : 's'} to regain summit safety above ${targetPct}%.`;
      }
      return `Clear Ridge: ${stats.safeToBunk} hearth rest pass${stats.safeToBunk === 1 ? '' : 'es'} available.`;

    case 'vinyl-shop':
      if (stats.status === 'danger') {
        return `Needle Skipping: Spin ${stats.neededToRecover} class${stats.neededToRecover === 1 ? '' : 'es'} straight to restore smooth grooves.`;
      }
      return `Side A Spinning Clean: ${stats.safeToBunk} bonus track skip${stats.safeToBunk === 1 ? '' : 's'} safe.`;

    case 'comic-heroes':
      if (stats.status === 'danger') {
        return `Academy Alert! Complete ${stats.neededToRecover} patrol${stats.neededToRecover === 1 ? '' : 's'} to hold Hero Rank above ${targetPct}%.`;
      }
      return `Hero Rank Secure: ${stats.safeToBunk} off-duty pass${stats.safeToBunk === 1 ? '' : 'es'} banked.`;

    case 'storybook-treehouse':
      if (stats.status === 'danger') {
        return `Acorn Stash Low: Attend ${stats.neededToRecover} camp class${stats.neededToRecover === 1 ? '' : 'es'} to rebuild your treehouse reserve.`;
      }
      return `Canopy Clear: ${stats.safeToBunk} scout skip${stats.safeToBunk === 1 ? '' : 's'} safely stored.`;

    case 'pastel-scrapbook':
    default:
      if (stats.status === 'danger') {
        return `Gentle Reminder: Attend ${stats.neededToRecover} class${stats.neededToRecover === 1 ? '' : 'es'} to return above ${targetPct}%.`;
      }
      return `Pages Balanced: ${stats.safeToBunk} safe-to-bunk buffer slot${stats.safeToBunk === 1 ? '' : 's'} open.`;
  }
}

export function isHabitScheduledForDay(habit: UserHabit, dayOfWeek: number): boolean {
  if (habit.cadence === 'daily') return true;
  if (habit.cadence === 'weekdays') return dayOfWeek >= 1 && dayOfWeek <= 5;
  if (habit.cadence === 'weekly') return true;
  if (habit.cadence === 'custom' && Array.isArray(habit.customDays) && habit.customDays.length > 0) {
    return habit.customDays.includes(dayOfWeek);
  }
  return true;
}

export function computeHabitStreak(
  habit: UserHabit,
  logs: HabitLog[],
  timezone?: string | null
): number {
  const completedDates = new Set(
    logs.filter((l) => l.habitId === habit.id && l.completed).map((l) => l.dateKey)
  );
  if (completedDates.size === 0) return habit.completedToday ? Math.max(1, habit.streak) : 0;

  let streak = 0;
  const now = Date.now();
  const todayKey = getDateKeyInTimezone(timezone, new Date(now));

  for (let offset = 0; offset < 60; offset++) {
    const dt = new Date(now - offset * 86_400_000);
    const key = getDateKeyInTimezone(timezone, dt);
    const dow = getDayOfWeekInTimezone(timezone, dt);
    const scheduled = isHabitScheduledForDay(habit, dow);

    if (completedDates.has(key)) {
      streak += 1;
    } else if (key === todayKey) {
      // Today not checked yet doesn't break yesterday's active streak
      continue;
    } else if (!scheduled) {
      // Unscheduled days do not break custom/weekday streaks
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function computeLevelFromXp(xp = 0) {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 250;
  const level = 1 + Math.floor(safeXp / perLevel);
  const xpInLevel = safeXp % perLevel;
  const progressPct = Math.round((xpInLevel / perLevel) * 100);
  return { level, totalXp: safeXp, xpInLevel, xpForNext: perLevel, progressPct };
}

export function daysUntilDate(targetDateStr?: string | null, timezone?: string | null): number | null {
  if (!targetDateStr) return null;
  const todayKey = getDateKeyInTimezone(timezone);
  const start = new Date(`${todayKey}T00:00:00Z`).getTime();
  const end = new Date(`${targetDateStr}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000);
}
