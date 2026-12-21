import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Flame,
  FolderKanban,
  GraduationCap,
  Heart,
  Lock,
  Pill,
  Pin,
  Sparkles,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { useFinanceData } from '../hooks/useFinanceData';
import { UNIVERSE_LIST, getThemeConfig } from '../themes/themeConfig';
import {
  evaluateGamificationSnapshot,
  type AchievementBadge,
  type MissionChallengeItem,
} from '../services/gamificationCatalog';
import { CollectibleSymbol } from './CollectibleSymbol';
import type { UniverseId, WorkspaceView } from '../types';

interface RewardsAndXpViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate: (view: WorkspaceView) => void;
}

type RewardsTab = 'missions' | 'badges' | 'collectibles';

function renderBadgeIcon(iconKey: AchievementBadge['iconKey']) {
  const cls = 'w-5 h-5';
  switch (iconKey) {
    case 'quest':
      return <CheckCircle2 className={cls} />;
    case 'streak':
      return <Flame className={cls} />;
    case 'study':
    case 'attendance':
      return <GraduationCap className={cls} />;
    case 'meds':
      return <Pill className={cls} />;
    case 'hydration':
      return <Heart className={cls} />;
    case 'dream':
    case 'milestone':
      return <Target className={cls} />;
    case 'project':
      return <FolderKanban className={cls} />;
    case 'memory':
      return <Camera className={cls} />;
    case 'finance':
      return <Wallet className={cls} />;
    case 'note':
      return <BookOpen className={cls} />;
    case 'mission':
      return <Compass className={cls} />;
    case 'level':
    default:
      return <Trophy className={cls} />;
  }
}

export const RewardsAndXpView: React.FC<RewardsAndXpViewProps> = ({
  cardClass,
  buttonClass,
  onNavigate,
}) => {
  const { profile, goals, habits, claimMissionReward, toggleEquippedDecoration } = useAuth();
  const { theme, playThemeTapSound, triggerWow } = useTheme();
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

  const [tab, setTab] = useState<RewardsTab>('missions');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [collectibleScope, setCollectibleScope] = useState<'active' | UniverseId>('active');
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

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
    ]
  );

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'unlocked') return snapshot.badges.filter((b) => b.unlocked);
    if (badgeFilter === 'locked') return snapshot.badges.filter((b) => !b.unlocked);
    return snapshot.badges;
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
              {theme.name} · Life Progress &amp; Collectibles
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
              Unlocked Badges
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.unlockedBadgeCount} / {snapshot.badges.length}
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
              {theme.name} Collectibles
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.activeUniverseCollectibles.filter((c) => c.unlocked).length} /{' '}
              {snapshot.activeUniverseCollectibles.length}
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Pinned on Dashboard
            </p>
            <p className="text-xl font-bold era-mono tabular-nums mt-0.5">
              {snapshot.equippedActiveCollectibles.length}
            </p>
          </div>
        </div>
      </section>

      {/* Segmented Navigation Controls */}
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
              id: 'missions',
              label:
                snapshot.claimableCount > 0
                  ? `Missions & Challenges (${snapshot.claimableCount})`
                  : 'Missions & Challenges',
            },
            {
              id: 'badges',
              label: `Achievement Badges (${snapshot.unlockedBadgeCount}/${snapshot.badges.length})`,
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

      {/* TAB 2: ACHIEVEMENT BADGES GALLERY */}
      {tab === 'badges' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--era-text-secondary)' }}>
              {snapshot.unlockedBadgeCount} of {snapshot.badges.length} badges earned from your
              real progress.
            </p>
            <div
              className="inline-flex p-1 gap-1"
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
          </div>

          {filteredBadges.length === 0 ? (
            <div
              className={`p-8 text-center space-y-2 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <Award className="w-8 h-8 mx-auto" style={{ color: 'var(--era-text-muted)' }} />
              <p className="text-sm font-semibold">No badges in this filter yet</p>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Switch to All to see clear criteria for your next unlock.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredBadges.map((badge) => {
                const pct = Math.min(100, Math.round((badge.progress / badge.target) * 100));
                return (
                  <article
                    key={badge.id}
                    className={`p-4 flex flex-col justify-between gap-3 ${cardClass}`}
                    style={{
                      backgroundColor: badge.unlocked
                        ? 'var(--era-surface)'
                        : 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-card)',
                      opacity: badge.unlocked ? 1 : 0.84,
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: badge.unlocked
                              ? 'var(--era-accent-soft)'
                              : 'var(--era-surface)',
                            color: badge.unlocked
                              ? 'var(--era-accent)'
                              : 'var(--era-text-muted)',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          {badge.unlocked ? (
                            renderBadgeIcon(badge.iconKey)
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                        </div>
                        <span
                          className="text-[11px] font-semibold"
                          style={{
                            color: badge.unlocked
                              ? 'var(--era-success)'
                              : 'var(--era-text-muted)',
                          }}
                        >
                          {badge.unlocked ? 'Unlocked' : 'Locked'} · {badge.category}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold">{badge.title}</h3>
                        <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                          {badge.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span style={{ color: 'var(--era-text-muted)' }}>{badge.criteria}</span>
                        <span className="era-mono tabular-nums font-semibold">
                          {badge.progress}/{badge.target}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--era-canvas)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: badge.unlocked
                              ? 'var(--era-success)'
                              : 'var(--era-accent)',
                          }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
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
