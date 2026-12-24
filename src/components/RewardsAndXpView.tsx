import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Download,
  Flame,
  History,
  ImageDown,
  Loader2,
  Lock,
  Pin,
  PinOff,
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
  markPdfTimeCapsuleExported,
  type AchievementBadge,
  type BadgeGroupId,
  type MissionChallengeItem,
} from '../services/gamificationCatalog';
import {
  extractThemeBadgeUrl,
  prewarmThemeBadges,
} from '../utils/badgeSheetSlicer';
import {
  downloadAllEarnedBadgesPosterPng,
  downloadSingleAchievementPng,
  slugifyPart,
} from '../utils/achievementCardExport';
import { ThemeBadgeImage } from './SheetBadgeImage';
import { CollectibleSymbol } from './CollectibleSymbol';
import type { UniverseId, WorkspaceView } from '../types';

interface RewardsAndXpViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate: (view: WorkspaceView) => void;
}

type RewardsTab = 'missions' | 'badges' | 'collectibles';
type BadgeSubTab = 'all' | 'weekly-monthly' | 'milestones' | 'hall-of-eras';

const ALL_BADGE_GROUPS: BadgeGroupId[] = [
  'weekly-monthly',
  'vision-dreams',
  'focus-study',
  'brain-memories',
  'wellness-money',
  'annual-specials',
];

const MILESTONE_GROUPS: BadgeGroupId[] = [
  'vision-dreams',
  'focus-study',
  'brain-memories',
  'wellness-money',
  'annual-specials',
];

export const RewardsAndXpView: React.FC<RewardsAndXpViewProps> = ({
  cardClass,
  buttonClass,
  onNavigate,
}) => {
  const {
    profile,
    goals,
    habits,
    claimMissionReward,
    toggleEquippedDecoration,
    togglePinnedBadge,
  } = useAuth();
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
  const [badgeSubTab, setBadgeSubTab] = useState<BadgeSubTab>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [collectibleScope, setCollectibleScope] = useState<'active' | UniverseId>('active');
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pinningBadgeId, setPinningBadgeId] = useState<string | null>(null);
  const [downloadingBadgeId, setDownloadingBadgeId] = useState<string | null>(null);
  const [downloadingAllEarned, setDownloadingAllEarned] = useState(false);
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

  // Prewarm active theme's 24 official high-res badge cutouts whenever theme changes
  useEffect(() => {
    if (tab === 'badges') {
      prewarmThemeBadges(theme.id);
    }
  }, [tab, theme.id]);

  const pinnedBadgeSet = useMemo(
    () => new Set<string>(profile?.gamification?.pinnedBadges || []),
    [profile?.gamification?.pinnedBadges]
  );

  const weeklyMonthlyBadges = useMemo(
    () => snapshot.badges.filter((b) => b.group === 'weekly-monthly'),
    [snapshot.badges]
  );

  const groupedBadges = useMemo(() => {
    const groupOrder = badgeSubTab === 'milestones' ? MILESTONE_GROUPS : ALL_BADGE_GROUPS;
    return groupOrder
      .map((groupId) => {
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
      })
      .filter((g) => g.items.length > 0);
  }, [snapshot.badges, badgeSubTab, badgeFilter]);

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

  const handleTogglePinBadge = async (badge: AchievementBadge) => {
    if (!badge.unlocked || pinningBadgeId) return;
    playThemeTapSound();
    setPinningBadgeId(badge.id);
    try {
      await togglePinnedBadge(badge.id, badge.title);
    } finally {
      setPinningBadgeId(null);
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
        requirement: badge.criteria,
        description: badge.description,
        categoryLabel: badge.groupLabel,
        xpReward: badge.xpReward,
        unlockedDate: badge.unlockedDate,
        theme,
        badgeSlug: slugifyPart(badge.title),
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

  const handleDownloadAllEarned = async () => {
    if (downloadingAllEarned) return;
    playThemeTapSound();
    setDownloadingAllEarned(true);
    try {
      const unlockedBadges = snapshot.badges
        .filter((b) => b.unlocked)
        .map((b) => ({
          slotIndex: b.slotIndex,
          title: b.title,
          criteria: b.criteria,
          xpReward: b.xpReward,
          unlockedDate: b.unlockedDate,
        }));

      const filename = await downloadAllEarnedBadgesPosterPng({
        theme,
        year: snapshot.currentYear,
        level: snapshot.levelInfo.level,
        levelTitle: snapshot.levelInfo.title,
        totalXp: snapshot.levelInfo.totalXp,
        ownerName: profile?.displayName,
        unlockedThemeBadges: unlockedBadges,
        totalThemeBadges: snapshot.badges.length,
        hallOfErasCount: snapshot.hallOfEras.length,
      });
      markPdfTimeCapsuleExported(profile?.uid, todayKey);
      setExportRefreshTick((n) => n + 1);
      notify('Earned badges poster downloaded', filename, 'success');
    } catch (err) {
      notify(
        'Could not export earned badges poster',
        err instanceof Error ? err.message : 'Please try again.',
        'danger'
      );
    } finally {
      setDownloadingAllEarned(false);
    }
  };

  const renderBadgeCard = (badge: AchievementBadge) => {
    const pct = Math.min(100, Math.round((badge.progress / Math.max(1, badge.target)) * 100));
    const isDownloading = downloadingBadgeId === badge.id;
    const isPinned = pinnedBadgeSet.has(badge.id);
    const isPinning = pinningBadgeId === badge.id;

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

          {/* Exact Cropped High-Res Theme Badge Artwork (Zero SVG Redraws) */}
          <div className="flex flex-col items-center text-center gap-2 pt-1">
            <div
              className="w-28 h-28 rounded-2xl flex items-center justify-center relative"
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
                size={96}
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

        {/* Progress + Pin to Home & Download Achievement Controls */}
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
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={Boolean(pinningBadgeId)}
                onClick={() => void handleTogglePinBadge(badge)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60 transition-colors"
                style={{
                  backgroundColor: isPinned ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                  color: isPinned ? 'var(--era-accent)' : 'var(--era-text-primary)',
                  border: isPinned
                    ? '1.5px solid var(--era-accent)'
                    : '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {isPinning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isPinned ? (
                  <PinOff className="w-3.5 h-3.5" />
                ) : (
                  <Pin className="w-3.5 h-3.5" />
                )}
                {isPinned ? 'Pinned on Home' : 'Pin to Home'}
              </button>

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
            </div>
          )}
        </div>
      </article>
    );
  };

  const xpNeeded = snapshot.levelInfo.xpForNext - snapshot.levelInfo.xpInLevel;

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
              adds permanent Life XP. Pin up to 6 earned badges to MY HOME or download them in your
              active theme.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloadingAllEarned}
              onClick={() => void handleDownloadAllEarned()}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {downloadingAllEarned ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImageDown className="w-4 h-4" />
              )}
              {downloadingAllEarned ? 'Generating Poster...' : 'Download All Earned'}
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
              Earned Badges ({theme.name})
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.unlockedBadgeCount} / {snapshot.badges.length}
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Pinned on MY HOME
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {pinnedBadgeSet.size} / 6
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
              Hall of Eras
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.hallOfEras.length}{' '}
              {snapshot.hallOfEras.length === 1 ? 'Era' : 'Eras'}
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

      {/* TAB 2: OFFICIAL COLLECTIBLE ACHIEVEMENT BADGES (EXACT 10 THEME SHEETS ONLY) */}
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
                  { id: 'all', label: 'All Badges (24)', icon: Award },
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

            {(badgeSubTab === 'all' || badgeSubTab === 'milestones') && (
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

          {/* SUB-TAB A: WEEKLY & MONTHLY STREAKS */}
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
                    Resets cleanly on January 1 each year — all past-year earned streak badges are
                    permanently archived in your Hall of Eras.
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

          {/* SUB-TAB B: ALL BADGES (24) OR MILESTONES (5 PANELS) */}
          {(badgeSubTab === 'all' || badgeSubTab === 'milestones') && (
            <div className="space-y-6">
              {groupedBadges.length === 0 ? (
                <div
                  className={`p-8 text-center space-y-2 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <Award className="w-8 h-8 mx-auto" style={{ color: 'var(--era-text-muted)' }} />
                  <p className="text-sm font-semibold">No badges match this filter yet</p>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Switch to All to see clear criteria for every collectible badge in {theme.name}.
                  </p>
                </div>
              ) : (
                groupedBadges.map((group) => (
                  <section key={group.groupId} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold era-display">{group.label}</h2>
                        {group.groupId === 'weekly-monthly' && (
                          <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                            Resets annually on Jan 1 into your Hall of Eras
                          </p>
                        )}
                      </div>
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

          {/* SUB-TAB C: HALL OF ERAS (ANNUAL ROLLOVER ARCHIVE + DOWNLOAD ALL EARNED) */}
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
                    Every January 1, your Weekly &amp; Monthly Streak badges roll over cleanly so
                    you can begin a fresh era — while every past year’s earned badges remain
                    archived here forever in your active theme’s artwork.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={downloadingAllEarned}
                  onClick={() => void handleDownloadAllEarned()}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {downloadingAllEarned ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImageDown className="w-4 h-4" />
                  )}
                  {downloadingAllEarned ? 'Generating Poster...' : 'Download All Earned'}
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
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
                    style={{ borderColor: 'var(--era-border)' }}
                  >
                    <div>
                      <h3 className="text-lg font-bold era-display">
                        Era {era.year} {era.isCurrentYear ? '· Active Year' : '· Archived'}
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        {era.earnedBadges.length} Collectible Badges Earned ·{' '}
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
                        const isPinned = pinnedBadgeSet.has(eb.id);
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
                              size={72}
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
                              <div className="w-full flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={Boolean(pinningBadgeId)}
                                  onClick={() => void handleTogglePinBadge(liveBadge)}
                                  title={isPinned ? 'Unpin from Home' : 'Pin to Home'}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-md"
                                  style={{
                                    backgroundColor: isPinned
                                      ? 'var(--era-accent-soft)'
                                      : 'var(--era-surface)',
                                    color: isPinned
                                      ? 'var(--era-accent)'
                                      : 'var(--era-text-primary)',
                                    border: '1px solid var(--era-border-strong)',
                                  }}
                                >
                                  {isPinned ? (
                                    <PinOff className="w-3 h-3" />
                                  ) : (
                                    <Pin className="w-3 h-3" />
                                  )}
                                  {isPinned ? 'Pinned' : 'Pin'}
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(downloadingBadgeId)}
                                  onClick={() => void handleDownloadThemeBadge(liveBadge)}
                                  title="Download PNG card"
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-md"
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
                              </div>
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
