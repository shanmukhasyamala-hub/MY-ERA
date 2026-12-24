import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Crown,
  Download,
  Flame,
  History,
  ImageDown,
  Loader2,
  Lock,
  Pin,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { useFinanceData } from '../hooks/useFinanceData';
import { UNIVERSE_LIST, getThemeConfig } from '../themes/themeConfig';
import {
  BADGE_GROUP_LABELS,
  evaluateGamificationSnapshot,
  formatFriendlyDate,
  markPdfTimeCapsuleExported,
  type AchievementBadge,
  type BadgeGroupId,
  type MissionChallengeItem,
} from '../services/gamificationCatalog';
import {
  QUARTER_GRID_CONFIGS,
  extractDailyBadgeUrl,
  extractThemeBadgeUrl,
  getDailyBadgeLookup,
  prewarmQuarterDailyBadges,
  prewarmThemeBadges,
  type BadgeQuarterId,
} from '../utils/badgeSheetSlicer';
import {
  downloadAchievementSummaryPosterPng,
  downloadSingleAchievementPng,
  slugifyBadgeTitle,
} from '../utils/achievementCardExport';
import { DailyBadgeImage, ThemeBadgeImage } from './SheetBadgeImage';
import { CollectibleSymbol } from './CollectibleSymbol';
import type { UniverseId, WorkspaceView } from '../types';

interface RewardsAndXpViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate: (view: WorkspaceView) => void;
}

type RewardsTab = 'missions' | 'badges' | 'collectibles';
type BadgeSubTab = 'daily' | 'weekly-monthly' | 'milestones' | 'hall-of-eras';

const MILESTONE_GROUPS: BadgeGroupId[] = [
  'vision-dreams',
  'focus-study',
  'brain-memories',
  'wellness-money',
  'annual-specials',
];

const QUARTER_TABS: Array<{ id: BadgeQuarterId; shortLabel: string; range: string }> = [
  { id: 'q1', shortLabel: 'Q1', range: 'Jan – Mar' },
  { id: 'q2', shortLabel: 'Q2', range: 'Apr – Jun' },
  { id: 'q3', shortLabel: 'Q3', range: 'Jul – Sep' },
  { id: 'q4', shortLabel: 'Q4', range: 'Oct – Dec' },
];

function getQuarterForDay(dayOfYear: number): BadgeQuarterId {
  if (dayOfYear <= 91) return 'q1';
  if (dayOfYear <= 182) return 'q2';
  if (dayOfYear <= 274) return 'q3';
  return 'q4';
}

export const RewardsAndXpView: React.FC<RewardsAndXpViewProps> = ({
  cardClass,
  buttonClass,
  onNavigate,
}) => {
  const { profile, goals, habits, claimMissionReward, toggleEquippedDecoration } = useAuth();
  const { theme, playThemeTapSound, triggerWow, notify } = useTheme();
  const {
    todayKey,
    tasks,
    habitLogs,
    attendanceLogs,
    medicationLogs,
    wellnessLogs,
    notes,
  } = useDailyData();
  const { studySessions, projects, memories } = usePhase4Data();
  const { unifiedTransactions } = useFinanceData();

  const [tab, setTab] = useState<RewardsTab>('badges');
  const [badgeSubTab, setBadgeSubTab] = useState<BadgeSubTab>('milestones');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [selectedQuarter, setSelectedQuarter] = useState<BadgeQuarterId>('q1');
  const [collectibleScope, setCollectibleScope] = useState<'active' | UniverseId>('active');
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [downloadingBadgeId, setDownloadingBadgeId] = useState<string | null>(null);
  const [downloadingSummary, setDownloadingSummary] = useState(false);
  const [exportRefreshTick, setExportRefreshTick] = useState(0);

  const snapshot = useMemo(
    () =>
      evaluateGamificationSnapshot({
        profile,
        activeUniverse: theme.id,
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
        transactions: unifiedTransactions,
      }),
    [
      profile,
      theme.id,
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
      unifiedTransactions,
      exportRefreshTick,
    ]
  );

  // Sync default quarter to today's actual quarter on mount
  useEffect(() => {
    setSelectedQuarter(getQuarterForDay(snapshot.currentDayOfYear));
  }, [snapshot.currentDayOfYear]);

  // Prewarm active theme's 24 official badge cutouts
  useEffect(() => {
    if (tab === 'badges') {
      prewarmThemeBadges(theme.id);
    }
  }, [tab, theme.id]);

  // Prewarm selected quarter's daily badges when viewing the 366-Day Calendar
  useEffect(() => {
    if (tab === 'badges' && badgeSubTab === 'daily') {
      prewarmQuarterDailyBadges(selectedQuarter);
    }
  }, [tab, badgeSubTab, selectedQuarter]);

  const activeDaySet = useMemo(
    () => new Set<number>(snapshot.activeDaysThisYear),
    [snapshot.activeDaysThisYear]
  );

  const weeklyMonthlyBadges = useMemo(
    () => snapshot.badges.filter((b) => b.group === 'weekly-monthly'),
    [snapshot.badges]
  );

  const milestoneGroups = useMemo(() => {
    return MILESTONE_GROUPS.map((groupId) => {
      const items = snapshot.badges.filter((b) => {
        if (b.group !== groupId) return false;
        if (badgeFilter === 'unlocked') return b.unlocked;
        if (badgeFilter === 'locked') return !b.unlocked;
        return true;
      });
      return {
        groupId,
        label: BADGE_GROUP_LABELS[groupId],
        items,
      };
    }).filter((g) => g.items.length > 0);
  }, [snapshot.badges, badgeFilter]);

  const visibleCollectibles = useMemo(() => {
    const targetUniverse = collectibleScope === 'active' ? theme.id : collectibleScope;
    return snapshot.collectibles.filter((c) => c.universeId === targetUniverse);
  }, [snapshot.collectibles, collectibleScope, theme.id]);

  const handleClaim = async (item: MissionChallengeItem) => {
    if (!item.completed || item.claimed || claimingKey) return;
    playThemeTapSound();
    setClaimingKey(item.key);
    try {
      await claimMissionReward(item.key, item.xpReward, item.title);
    } finally {
      setClaimingKey(null);
    }
  };

  const handleToggleEquip = async (collectibleId: string) => {
    if (togglingId) return;
    playThemeTapSound();
    setTogglingId(collectibleId);
    try {
      await toggleEquippedDecoration(collectibleId);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDownloadThemeBadge = async (badge: AchievementBadge) => {
    if (!badge.unlocked || downloadingBadgeId) return;
    playThemeTapSound();
    setDownloadingBadgeId(badge.id);
    try {
      const badgeSrc = await extractThemeBadgeUrl(theme.id, badge.slotIndex);
      const filename = await downloadSingleAchievementPng({
        badgeSrc,
        title: badge.title,
        subtitle: badge.subtitle,
        description: badge.description,
        categoryLabel: badge.groupLabel,
        xpReward: badge.xpReward,
        unlockedDate: badge.unlockedDate,
        theme,
        slug: slugifyBadgeTitle(badge.title),
        ownerName: profile?.displayName,
      });
      markPdfTimeCapsuleExported(profile?.uid, todayKey);
      setExportRefreshTick((n) => n + 1);
      notify('Achievement card downloaded', filename, 'success');
    } catch (err) {
      notify(
        'Could not export achievement',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setDownloadingBadgeId(null);
    }
  };

  const handleDownloadDailyBadge = async (dayOfYear: number) => {
    const key = `daily-${dayOfYear}`;
    if (!activeDaySet.has(dayOfYear) || downloadingBadgeId) return;
    playThemeTapSound();
    setDownloadingBadgeId(key);
    try {
      const lookup = getDailyBadgeLookup(dayOfYear);
      const badgeSrc = await extractDailyBadgeUrl(dayOfYear);
      const monthStr = String(lookup.monthIndex + 1).padStart(2, '0');
      const dayStr = String(lookup.dayOfMonth).padStart(2, '0');
      const unlockedDate = formatFriendlyDate(`${snapshot.currentYear}-${monthStr}-${dayStr}`);

      const filename = await downloadSingleAchievementPng({
        badgeSrc,
        title: lookup.isGrandMaster
          ? 'Day 366 · Grand Master'
          : `Day ${dayOfYear} · ${lookup.monthName} ${lookup.dayOfMonth}`,
        subtitle: lookup.isGrandMaster ? 'You Have Done Well' : `${snapshot.currentYear} Daily Calendar`,
        description: lookup.isGrandMaster
          ? 'Completed the ultimate 366-day MY ERA annual journey. Archived forever in your Hall of Eras.'
          : `Showed up for your personal era on ${lookup.monthName} ${lookup.dayOfMonth}, ${snapshot.currentYear}.`,
        categoryLabel: `366-Day Calendar · ${lookup.monthName}`,
        xpReward: lookup.isGrandMaster ? 10000 : 25,
        unlockedDate,
        theme,
        slug: lookup.isGrandMaster ? 'day-366-grand-master' : `day-${dayOfYear}-${snapshot.currentYear}`,
        ownerName: profile?.displayName,
      });
      markPdfTimeCapsuleExported(profile?.uid, todayKey);
      setExportRefreshTick((n) => n + 1);
      notify('Daily badge card downloaded', filename, 'success');
    } catch (err) {
      notify(
        'Could not export daily badge',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setDownloadingBadgeId(null);
    }
  };

  const handleDownloadFullSummary = async () => {
    if (downloadingSummary) return;
    playThemeTapSound();
    setDownloadingSummary(true);
    try {
      const unlockedBadges = snapshot.badges
        .filter((b) => b.unlocked)
        .map((b) => ({
          slotIndex: b.slotIndex,
          title: b.title,
          xpReward: b.xpReward,
          unlockedDate: b.unlockedDate,
        }));

      const filename = await downloadAchievementSummaryPosterPng({
        theme,
        year: snapshot.currentYear,
        level: snapshot.levelInfo.level,
        levelTitle: snapshot.levelInfo.title,
        totalXp: snapshot.levelInfo.totalXp,
        ownerName: profile?.displayName,
        unlockedThemeBadges: unlockedBadges,
        totalThemeBadges: snapshot.badges.length,
        unlockedDailyDays: snapshot.activeDaysThisYear,
        hallOfErasYears: snapshot.hallOfEras.map((y) => ({
          year: y.year,
          activeDays: y.activeDays.length,
          earnedBadgeCount: y.earnedBadges.length,
        })),
      });
      markPdfTimeCapsuleExported(profile?.uid, todayKey);
      setExportRefreshTick((n) => n + 1);
      notify('Full Achievement Summary downloaded', filename, 'success');
    } catch (err) {
      notify(
        'Could not export summary poster',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setDownloadingSummary(false);
    }
  };

  const renderBadgeCard = (badge: AchievementBadge) => {
    const pct = Math.min(100, Math.round((badge.progress / Math.max(1, badge.target)) * 100));
    const isDownloading = downloadingBadgeId === badge.id;

    return (
      <article
        key={badge.id}
        className={`p-4 flex flex-col justify-between gap-3 transition-transform ${cardClass}`}
        style={{
          backgroundColor: badge.unlocked ? 'var(--era-surface)' : 'var(--era-surface-alt)',
          border: badge.unlocked
            ? '1.5px solid var(--era-border-strong)'
            : '1px solid var(--era-border)',
          borderRadius: 'var(--era-radius-card)',
          opacity: badge.unlocked ? 1 : 0.86,
        }}
      >
        <div className="space-y-3">
          {/* Top Status & XP Row */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-bold era-mono tabular-nums"
              style={{ color: badge.unlocked ? 'var(--era-accent)' : 'var(--era-text-muted)' }}
            >
              +{badge.xpReward.toLocaleString()} XP
            </span>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold"
              style={{
                color: badge.unlocked ? 'var(--era-success)' : 'var(--era-text-muted)',
              }}
            >
              {badge.unlocked ? (
                <>
                  <Check className="w-3 h-3" />
                  Unlocked
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  Locked
                </>
              )}
            </span>
          </div>

          {/* Exact Cropped Theme Badge Artwork */}
          <div className="flex flex-col items-center text-center gap-2 pt-1">
            <div
              className="w-24 h-24 rounded-2xl flex items-center justify-center relative"
              style={{
                backgroundColor: badge.unlocked ? 'var(--era-surface-alt)' : 'var(--era-canvas)',
                border: badge.unlocked
                  ? '1px solid var(--era-border-strong)'
                  : '1px dashed var(--era-border)',
              }}
            >
              <ThemeBadgeImage
                universeId={theme.id}
                slotIndex={badge.slotIndex}
                alt={`${badge.title} — ${theme.name} achievement badge`}
                size={84}
                locked={!badge.unlocked}
              />
            </div>

            <div>
              <h3 className="text-sm font-bold leading-snug">{badge.title}</h3>
              {badge.subtitle && (
                <p
                  className="text-[11px] italic font-semibold mt-0.5"
                  style={{ color: 'var(--era-accent)' }}
                >
                  “{badge.subtitle}”
                </p>
              )}
              <p
                className="text-xs mt-1 leading-relaxed"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                {badge.description}
              </p>
            </div>
          </div>
        </div>

        {/* Progress + Download Achievement Action */}
        <div className="space-y-2.5 pt-2.5 border-t" style={{ borderColor: 'var(--era-border)' }}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate" style={{ color: 'var(--era-text-muted)' }}>
                {badge.criteria}
              </span>
              <span className="era-mono tabular-nums font-semibold shrink-0">
                {badge.progress}/{badge.target}
              </span>
            </div>
            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--era-canvas)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: badge.unlocked ? 'var(--era-success)' : 'var(--era-accent)',
                }}
              />
            </div>
          </div>

          {badge.unlocked && (
            <button
              type="button"
              disabled={Boolean(downloadingBadgeId)}
              onClick={() => void handleDownloadThemeBadge(badge)}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {isDownloading ? 'Creating PNG...' : 'Download Achievement'}
            </button>
          )}
        </div>
      </article>
    );
  };

  const xpNeeded = snapshot.levelInfo.xpForNext - snapshot.levelInfo.xpInLevel;
  const currentQuarterCfg = QUARTER_GRID_CONFIGS[selectedQuarter];

  return (
    <div className="space-y-6">
      {/* Header & Level Banner */}
      <section
        className={`p-5 sm:p-6 space-y-5 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold" style={{ color: 'var(--era-accent)' }}>
              {theme.name} · Life Progress &amp; Collectible Badges
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold era-display">
              Level {snapshot.levelInfo.level} — {snapshot.levelInfo.title}
            </h1>
            <p className="text-sm max-w-2xl" style={{ color: 'var(--era-text-secondary)' }}>
              Every task, habit, class log, medication dose, study session, and goal milestone
              adds permanent Life XP. Missing a day never subtracts XP or resets your progress.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloadingSummary}
              onClick={() => void handleDownloadFullSummary()}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {downloadingSummary ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImageDown className="w-4 h-4" />
              )}
              {downloadingSummary ? 'Generating Poster...' : 'Download Full Summary'}
            </button>

            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                triggerWow();
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Sparkles className="w-4 h-4" />
              Preview {theme.name} Celebration
            </button>
          </div>
        </div>

        {/* Smooth Level Progress Bar */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold era-mono tabular-nums">
              {snapshot.levelInfo.totalXp.toLocaleString()} Total XP
            </span>
            <span className="era-mono tabular-nums" style={{ color: 'var(--era-text-muted)' }}>
              {snapshot.levelInfo.xpInLevel} / {snapshot.levelInfo.xpForNext} XP · {xpNeeded} XP to
              Level {snapshot.levelInfo.level + 1}
            </span>
          </div>
          <div
            className="h-3 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--era-surface-alt)' }}
            role="progressbar"
            aria-valuenow={snapshot.levelInfo.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Level ${snapshot.levelInfo.level} progress`}
          >
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${Math.max(4, snapshot.levelInfo.progressPct)}%`,
                backgroundColor: 'var(--era-accent)',
              }}
            />
          </div>
        </div>

        {/* Quiet Quantitative Summary Row */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t"
          style={{ borderColor: 'var(--era-border)' }}
        >
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Theme Badges ({theme.name})
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.unlockedBadgeCount} / {snapshot.badges.length}
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              {snapshot.currentYear} Daily Calendar
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.activeDaysThisYear.length} / 366
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Ready to Claim
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.claimableCount}
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Pinned Collectibles
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.equippedActiveCollectibles.length} / {snapshot.activeUniverseCollectibles.length}
            </p>
          </div>
        </div>
      </section>

      {/* Primary Segmented Navigation Controls */}
      <div
        className="inline-flex flex-wrap p-1 gap-1"
        role="tablist"
        aria-label="Rewards sections"
        style={{
          backgroundColor: 'var(--era-surface)',
          border: '1px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        {(
          [
            {
              id: 'badges',
              label: `Achievement Badges (${snapshot.unlockedBadgeCount}/${snapshot.badges.length})`,
            },
            {
              id: 'missions',
              label:
                snapshot.claimableCount > 0
                  ? `Missions & Challenges (${snapshot.claimableCount})`
                  : 'Missions & Challenges',
            },
            { id: 'collectibles', label: 'Theme Collectibles' },
          ] as Array<{ id: RewardsTab; label: string }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                playThemeTapSound();
                setTab(item.id);
              }}
              className="px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                borderRadius: 'calc(var(--era-radius-button) - 2px)',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY MISSIONS & WEEKLY CHALLENGES */}
      {tab === 'missions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Missions */}
            <div
              className={`p-5 space-y-4 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold era-display">Daily Missions</h2>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Gentle daily goals for {todayKey} · Never penalized if skipped
                  </p>
                </div>
                <span className="text-xs font-semibold era-mono tabular-nums" style={{ color: 'var(--era-accent)' }}>
                  {snapshot.dailyMissions.filter((m) => m.completed).length}/{snapshot.dailyMissions.length}
                </span>
              </div>

              <div className="divide-y" style={{ borderColor: 'var(--era-border)' }}>
                {snapshot.dailyMissions.map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                  return (
                    <div key={m.key} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{m.title}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                            {m.description}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {m.claimed ? (
                            <span
                              className="inline-flex items-center gap-1 text-xs font-semibold"
                              style={{ color: 'var(--era-success)' }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Claimed
                            </span>
                          ) : m.completed ? (
                            <button
                              type="button"
                              disabled={claimingKey === m.key}
                              onClick={() => void handleClaim(m)}
                              className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
                              style={{
                                backgroundColor: 'var(--era-accent)',
                                color: 'var(--era-accent-text)',
                                borderRadius: 'var(--era-radius-button)',
                              }}
                            >
                              {claimingKey === m.key ? 'Claiming...' : `Claim +${m.xpReward} XP`}
                            </button>
                          ) : (
                            <span
                              className="text-xs font-semibold era-mono tabular-nums"
                              style={{ color: 'var(--era-text-secondary)' }}
                            >
                              +{m.xpReward} XP
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div
                          className="h-1.5 flex-1 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--era-surface-alt)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: m.completed
                                ? 'var(--era-success)'
                                : 'var(--era-accent)',
                            }}
                          />
                        </div>
                        <span
                          className="text-[11px] era-mono tabular-nums shrink-0"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          {m.progress}/{m.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Weekly Challenges */}
            <div
              className={`p-5 space-y-4 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold era-display">Weekly Challenges</h2>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    7-day rolling milestones · Pick up anytime without losing progress
                  </p>
                </div>
                <span className="text-xs font-semibold era-mono tabular-nums" style={{ color: 'var(--era-accent)' }}>
                  {snapshot.weeklyChallenges.filter((m) => m.completed).length}/{snapshot.weeklyChallenges.length}
                </span>
              </div>

              <div className="divide-y" style={{ borderColor: 'var(--era-border)' }}>
                {snapshot.weeklyChallenges.map((c) => {
                  const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
                  return (
                    <div key={c.key} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{c.title}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                            {c.description}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {c.claimed ? (
                            <span
                              className="inline-flex items-center gap-1 text-xs font-semibold"
                              style={{ color: 'var(--era-success)' }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Claimed
                            </span>
                          ) : c.completed ? (
                            <button
                              type="button"
                              disabled={claimingKey === c.key}
                              onClick={() => void handleClaim(c)}
                              className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
                              style={{
                                backgroundColor: 'var(--era-accent)',
                                color: 'var(--era-accent-text)',
                                borderRadius: 'var(--era-radius-button)',
                              }}
                            >
                              {claimingKey === c.key ? 'Claiming...' : `Claim +${c.xpReward} XP`}
                            </button>
                          ) : (
                            <span
                              className="text-xs font-semibold era-mono tabular-nums"
                              style={{ color: 'var(--era-text-secondary)' }}
                            >
                              +{c.xpReward} XP
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div
                          className="h-1.5 flex-1 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--era-surface-alt)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: c.completed
                                ? 'var(--era-success)'
                                : 'var(--era-accent)',
                            }}
                          />
                        </div>
                        <span
                          className="text-[11px] era-mono tabular-nums shrink-0"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          {c.progress}/{c.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Transparent XP Earn Guide & Quick Jump Links */}
          <div
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display">Ways You Earn Life XP</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                { label: 'Priority Tasks', xp: '+15 to +40 XP', view: 'tasks' as WorkspaceView },
                { label: 'Habit Check-ins', xp: '+20 XP each', view: 'habits' as WorkspaceView },
                { label: 'Class Attendance', xp: '+20 XP (+5 honest log)', view: 'education' as WorkspaceView },
                { label: 'Medication Doses', xp: '+10 XP taken', view: 'wellness' as WorkspaceView },
                { label: 'Study Sessions', xp: '+15 to +60 XP', view: 'education' as WorkspaceView },
                { label: 'Goal Milestones', xp: '+30 XP each', view: 'goals' as WorkspaceView },
                { label: 'Dreams Completed', xp: '+100 XP', view: 'goals' as WorkspaceView },
                { label: 'Projects Shipped', xp: '+60 XP (+25 milestone)', view: 'projects' as WorkspaceView },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    onNavigate(row.view);
                  }}
                  className="p-3 text-left flex items-center justify-between gap-2 transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  <span className="font-semibold">{row.label}</span>
                  <span className="era-mono tabular-nums font-bold" style={{ color: 'var(--era-accent)' }}>
                    {row.xp}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OFFICIAL COLLECTIBLE ACHIEVEMENT BADGES (10 THEMES + 366-DAY CALENDAR + HALL OF ERAS) */}
      {tab === 'badges' && (
        <div className="space-y-5">
          {/* Sub-Navigation Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap p-1 gap-1"
              role="tablist"
              aria-label="Achievement badge views"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {(
                [
                  { id: 'daily', label: 'Daily (366-Day Calendar)', icon: Calendar },
                  { id: 'weekly-monthly', label: 'Weekly & Monthly', icon: Flame },
                  { id: 'milestones', label: 'Milestones', icon: Trophy },
                  { id: 'hall-of-eras', label: 'Hall of Eras', icon: History },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = badgeSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      playThemeTapSound();
                      setBadgeSubTab(sub.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                      color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                      borderRadius: 'calc(var(--era-radius-button) - 2px)',
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {sub.label}
                  </button>
                );
              })}
            </div>

            {badgeSubTab === 'milestones' && (
              <div
                className="inline-flex p-1 gap-1 self-start md:self-auto"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {(['all', 'unlocked', 'locked'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      setBadgeFilter(f);
                    }}
                    className="px-3 py-1 text-xs font-semibold capitalize whitespace-nowrap"
                    style={{
                      backgroundColor: badgeFilter === f ? 'var(--era-accent)' : 'transparent',
                      color:
                        badgeFilter === f
                          ? 'var(--era-accent-text)'
                          : 'var(--era-text-secondary)',
                      borderRadius: 'calc(var(--era-radius-button) - 2px)',
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* SUB-TAB A: 366-DAY DAILY BADGE CALENDAR (Q1 - Q4) */}
          {badgeSubTab === 'daily' && (
            <div className="space-y-5">
              {/* Calendar Banner & Quarter Switcher */}
              <div
                className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    <h2 className="text-lg font-bold era-display">
                      {snapshot.currentYear} · 366-Day Collectible Calendar
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    Every active day unlocks a unique collectible badge. Resets cleanly on January 1
                    and archives your earned year into the <strong>Hall of Eras</strong>. Click any
                    unlocked day to download its shareable PNG card.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {QUARTER_TABS.map((q) => {
                    const active = selectedQuarter === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          playThemeTapSound();
                          setSelectedQuarter(q.id);
                        }}
                        className="px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <span className="font-bold">{q.shortLabel}</span>{' '}
                        <span className="opacity-80">({q.range})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Months in Selected Quarter */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {currentQuarterCfg.months.map((month) => {
                  const days = Array.from({ length: month.days }, (_, i) => ({
                    dayOfMonth: i + 1,
                    dayOfYear: month.startDayOfYear + i,
                  }));
                  const earnedInMonth = days.filter((d) => activeDaySet.has(d.dayOfYear)).length;

                  return (
                    <section
                      key={month.name}
                      className={`p-4 space-y-3 ${cardClass}`}
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        borderRadius: 'var(--era-radius-card)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold era-display">{month.name}</h3>
                          <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                            {month.themesLabel}
                          </p>
                        </div>
                        <span
                          className="text-xs font-bold era-mono tabular-nums"
                          style={{ color: 'var(--era-accent)' }}
                        >
                          {earnedInMonth}/{month.days}
                        </span>
                      </div>

                      <div className="grid grid-cols-7 gap-1.5">
                        {days.map(({ dayOfMonth, dayOfYear }) => {
                          const unlocked = activeDaySet.has(dayOfYear);
                          const isToday = dayOfYear === snapshot.currentDayOfYear;
                          const isGrandMaster = dayOfYear === 366;
                          const isDownloading = downloadingBadgeId === `daily-${dayOfYear}`;

                          return (
                            <button
                              key={dayOfYear}
                              type="button"
                              disabled={!unlocked || Boolean(downloadingBadgeId)}
                              onClick={() => void handleDownloadDailyBadge(dayOfYear)}
                              title={
                                unlocked
                                  ? `Day ${dayOfYear} (${month.name} ${dayOfMonth}) — Click to download PNG`
                                  : `Day ${dayOfYear} (${month.name} ${dayOfMonth}) — Locked`
                              }
                              className="group relative flex flex-col items-center justify-between p-1.5 rounded-lg transition-transform hover:scale-105 disabled:hover:scale-100"
                              style={{
                                backgroundColor: isGrandMaster
                                  ? 'var(--era-accent-soft)'
                                  : unlocked
                                  ? 'var(--era-surface-alt)'
                                  : 'var(--era-canvas)',
                                border: isToday
                                  ? '2px solid var(--era-accent)'
                                  : unlocked
                                  ? '1px solid var(--era-border-strong)'
                                  : '1px solid var(--era-border)',
                                cursor: unlocked ? 'pointer' : 'default',
                              }}
                            >
                              <DailyBadgeImage
                                dayOfYear={dayOfYear}
                                alt={`Day ${dayOfYear} collectible badge`}
                                size={36}
                                locked={!unlocked}
                              />
                              <span
                                className="text-[9px] font-bold era-mono tabular-nums mt-0.5 leading-none"
                                style={{
                                  color: unlocked
                                    ? 'var(--era-text-primary)'
                                    : 'var(--era-text-muted)',
                                }}
                              >
                                {isDownloading ? '...' : `D${dayOfYear}`}
                              </span>
                              {unlocked && (
                                <span
                                  className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                  style={{ color: 'var(--era-accent)' }}
                                >
                                  <Download className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-TAB B: WEEKLY & MONTHLY STREAKS */}
          {badgeSubTab === 'weekly-monthly' && (
            <div className="space-y-4">
              <div
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div>
                  <h2 className="text-base font-bold era-display">
                    {theme.name} · Weekly &amp; Monthly Streaks
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
                    Resets annually on January 1 — all earned streak badges are safely archived in
                    your Hall of Eras.
                  </p>
                </div>
                <span className="text-xs font-bold era-mono tabular-nums" style={{ color: 'var(--era-accent)' }}>
                  {weeklyMonthlyBadges.filter((b) => b.unlocked).length} / {weeklyMonthlyBadges.length} unlocked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {weeklyMonthlyBadges.map(renderBadgeCard)}
              </div>
            </div>
          )}

          {/* SUB-TAB C: MILESTONES (ALL 5 OFFICIAL PANELS) */}
          {badgeSubTab === 'milestones' && (
            <div className="space-y-6">
              {milestoneGroups.length === 0 ? (
                <div
                  className={`p-8 text-center space-y-2 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <Award className="w-8 h-8 mx-auto" style={{ color: 'var(--era-text-muted)' }} />
                  <p className="text-sm font-semibold">No milestone badges match this filter</p>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Switch to All to see clear criteria for every collectible badge in {theme.name}.
                  </p>
                </div>
              ) : (
                milestoneGroups.map((group) => (
                  <section key={group.groupId} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold era-display">{group.label}</h2>
                      <span
                        className="text-xs font-semibold era-mono tabular-nums"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        {group.items.filter((b) => b.unlocked).length}/{group.items.length} unlocked
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {group.items.map(renderBadgeCard)}
                    </div>
                  </section>
                ))
              )}
            </div>
          )}

          {/* SUB-TAB D: HALL OF ERAS (ANNUAL ROLLOVER ARCHIVE + DOWNLOAD FULL SUMMARY) */}
          {badgeSubTab === 'hall-of-eras' && (
            <div className="space-y-5">
              <div
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="space-y-1">
                  <h2 className="text-lg font-bold era-display">Hall of Eras · Permanent Archive</h2>
                  <p className="text-xs max-w-2xl leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    Every January 1, your 366-Day Calendar and annual streak badges roll over cleanly
                    so you can begin a fresh era — while every past year’s earned badges and daily
                    counts remain preserved here forever.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={downloadingSummary}
                  onClick={() => void handleDownloadFullSummary()}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {downloadingSummary ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImageDown className="w-4 h-4" />
                  )}
                  {downloadingSummary
                    ? 'Generating Poster...'
                    : 'Download Full Achievement Summary'}
                </button>
              </div>

              {snapshot.hallOfEras.map((era) => (
                <section
                  key={era.year}
                  className={`p-5 space-y-4 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--era-border)' }}>
                    <div>
                      <h3 className="text-lg font-bold era-display">
                        Era {era.year} {era.isCurrentYear ? '· Active Year' : '· Archived'}
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        {era.activeDays.length} / 366 Daily Calendar Badges ·{' '}
                        {era.earnedBadges.length} Collectible Badges ·{' '}
                        {era.totalBadgeXp.toLocaleString()} Badge XP
                      </p>
                    </div>
                  </div>

                  {era.earnedBadges.length === 0 ? (
                    <p className="text-xs py-2" style={{ color: 'var(--era-text-muted)' }}>
                      No collectible badges unlocked in {era.year} yet — complete quests, log habits,
                      or pin your first dream to illuminate this shelf.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                      {era.earnedBadges.map((eb) => {
                        const liveBadge = snapshot.badges.find((b) => b.id === eb.id);
                        const isDownloading = downloadingBadgeId === eb.id;
                        return (
                          <div
                            key={`${era.year}-${eb.id}`}
                            className="p-3 flex flex-col items-center text-center justify-between gap-2 rounded-xl"
                            style={{
                              backgroundColor: 'var(--era-surface-alt)',
                              border: '1px solid var(--era-border-strong)',
                            }}
                          >
                            <ThemeBadgeImage
                              universeId={theme.id}
                              slotIndex={eb.slotIndex}
                              alt={eb.title}
                              size={64}
                            />
                            <div>
                              <p className="text-xs font-bold leading-snug">{eb.title}</p>
                              <p
                                className="text-[10px] era-mono font-semibold mt-0.5"
                                style={{ color: 'var(--era-accent)' }}
                              >
                                +{eb.xpReward.toLocaleString()} XP
                              </p>
                              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                                {eb.unlockedDate}
                              </p>
                            </div>
                            {liveBadge && (
                              <button
                                type="button"
                                disabled={Boolean(downloadingBadgeId)}
                                onClick={() => void handleDownloadThemeBadge(liveBadge)}
                                className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-md"
                                style={{
                                  backgroundColor: 'var(--era-surface)',
                                  color: 'var(--era-text-primary)',
                                  border: '1px solid var(--era-border-strong)',
                                }}
                              >
                                {isDownloading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                PNG
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: THEME-SPECIFIC UNLOCKABLE COLLECTIBLES */}
      {tab === 'collectibles' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold era-display">
                Unlockable Universe Collectibles
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                Pin unlocked decorations from your current universe to display them on MY HOME.
              </p>
            </div>

            <select
              aria-label="Filter collectibles by universe"
              value={collectibleScope}
              onChange={(e) => {
                playThemeTapSound();
                setCollectibleScope(e.target.value as 'active' | UniverseId);
              }}
              className="px-3.5 py-2 text-xs font-semibold outline-none"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="active">Active Universe ({theme.name})</option>
              {UNIVERSE_LIST.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleCollectibles.map((item) => {
              const ownerUniverse = getThemeConfig(item.universeId);
              const isCurrentTheme = item.universeId === theme.id;
              return (
                <article
                  key={item.id}
                  className={`p-5 flex flex-col justify-between gap-4 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                    opacity: item.unlocked ? 1 : 0.78,
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          border: `1px solid ${item.unlocked ? item.accentColor : 'var(--era-border)'}`,
                        }}
                      >
                        {item.unlocked ? (
                          <CollectibleSymbol
                            symbolKey={item.symbolKey}
                            color={item.accentColor}
                            size={26}
                          />
                        ) : (
                          <Lock className="w-5 h-5" style={{ color: 'var(--era-text-muted)' }} />
                        )}
                      </div>
                      <span
                        className="text-[11px] font-semibold era-mono tabular-nums"
                        style={{
                          color: item.unlocked ? 'var(--era-success)' : 'var(--era-text-muted)',
                        }}
                      >
                        {item.unlocked ? 'Unlocked' : `Level ${item.requiredLevel}`}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {ownerUniverse.name} · {item.kindLabel}
                      </p>
                      <h3 className="text-sm font-bold mt-0.5">{item.name}</h3>
                      <p
                        className="text-xs mt-1 leading-relaxed"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
                    {item.unlocked ? (
                      <button
                        type="button"
                        disabled={togglingId === item.id}
                        onClick={() => void handleToggleEquip(item.id)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
                        style={{
                          backgroundColor: item.equipped
                            ? 'var(--era-accent)'
                            : 'var(--era-surface-alt)',
                          color: item.equipped
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <Pin className="w-3.5 h-3.5" />
                        {item.equipped
                          ? isCurrentTheme
                            ? 'Pinned on MY HOME'
                            : 'Pinned for this theme'
                          : 'Pin to Dashboard'}
                      </button>
                    ) : (
                      <p
                        className="text-xs text-center py-1.5"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        Unlocks at Life Level {item.requiredLevel}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
