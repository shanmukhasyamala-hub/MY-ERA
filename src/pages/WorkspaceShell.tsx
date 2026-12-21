import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  Box,
  Calendar,
  Camera,
  CheckSquare,
  ChevronDown,
  Compass,
  Flame,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  Home,
  Lock,
  LogOut,
  Menu,
  MousePointer2,
  Palette,
  Search,
  Sparkles,
  Sun,
  Target,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useNotifications } from '../hooks/useNotifications';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { BentoDashboard } from '../components/BentoDashboard';
import { FloatingDockAndFab } from '../components/FloatingDockAndFab';
import { EducationView } from '../components/EducationView';
import { MedicationView } from '../components/MedicationView';
import { HabitsView, TasksView } from '../components/TasksAndHabitsView';
import { DiaryView } from '../components/MoneyAndDiaryViews';
import { SecretDiaryView } from '../components/SecretDiaryView';
import { MyMoneyView } from '../components/MyMoneyView';
import { MyDayView } from '../components/MyDayView';
import { MyJourneyView } from '../components/MyJourneyView';
import { MyProjectsView } from '../components/MyProjectsView';
import { MyDreamsView } from '../components/MyDreamsView';
import { MyMemoriesView } from '../components/MyMemoriesView';
import { RewardsAndXpView } from '../components/RewardsAndXpView';
import { NotificationsView } from '../components/NotificationsView';
import { SettingsAndPrivacyView, type SettingsTab } from '../components/SettingsAndPrivacyView';
import { CommandPalette } from '../components/CommandPalette';
import {
  WeeklyDigestModal,
  getSundayEveningTriggerInfo,
} from '../components/WeeklyDigestModal';
import { MobilePWABanner } from '../components/PWAInstallControls';
import { computeLevelFromXp, formatLiveClock } from '../utils/lifeMath';
import type { UniverseId, WorkspaceView } from '../types';

interface WorkspaceShellProps {
  onOpenThemeSwitcher: () => void;
  onReplayOpening: () => void;
  onOpenCompanion: () => void;
  openAiSettingsSignal?: number;
}

const TOP_BAR_TABS: Array<{ id: WorkspaceView; label: string }> = [
  { id: 'overview', label: 'My Home' },
  { id: 'day', label: 'My Day' },
  { id: 'journey', label: 'My Journey' },
  { id: 'money', label: 'My Money' },
  { id: 'diary', label: 'My Secret Diary' },
];

const BrandEmblem: React.FC<{ universeId: UniverseId }> = ({ universeId }) => {
  switch (universeId) {
    case 'space-odyssey':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <circle cx="16" cy="16" r="9" fill="#38bdf8" opacity="0.9" />
          <ellipse cx="16" cy="16" rx="14" ry="4.5" transform="rotate(-22 16 16)" fill="none" stroke="#a78bfa" strokeWidth="2.2" />
          <circle cx="13" cy="13" r="2.2" fill="#e0f2fe" />
        </svg>
      );
    case 'retro-arcade':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <rect x="4" y="4" width="24" height="24" rx="2" fill="#1e1945" stroke="#56d4ff" strokeWidth="2.2" />
          <rect x="10" y="10" width="4" height="4" fill="#facc15" />
          <rect x="18" y="10" width="4" height="4" fill="#ff4d94" />
          <rect x="10" y="18" width="12" height="4" fill="#4ade80" />
        </svg>
      );
    case 'vinyl-shop':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0 era-spin-vinyl">
          <circle cx="16" cy="16" r="13" fill="#140d0a" stroke="#d9a066" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="8.5" fill="none" stroke="#473226" strokeWidth="1" />
          <circle cx="16" cy="16" r="4.5" fill="#c84b18" />
          <circle cx="16" cy="16" r="1.5" fill="#f8efe2" />
        </svg>
      );
    case 'alpine-chalet':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <polygon points="16,3 28,10 28,22 16,29 4,22 4,10" fill="#1c2432" stroke="#d6a156" strokeWidth="1.8" />
          <polygon points="8,21 16,10 24,21" fill="#e39a46" />
          <polygon points="16,10 13.5,14 16,13 18.5,14" fill="#f6efe4" />
        </svg>
      );
    case 'comic-heroes':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <polygon
            points="16,2 20,10 29,8 23,16 30,24 20,23 16,30 12,23 2,24 9,16 3,8 12,10"
            fill="#f5b700"
            stroke="#0f172a"
            strokeWidth="2"
          />
          <circle cx="16" cy="16" r="4.5" fill="#c81e3a" />
        </svg>
      );
    case 'enchanted-studio':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <path d="M16 26 V13" stroke="#2c7a53" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 15 C8 14 6 8 11 5 C15 7 16 11 16 15 Z" fill="#6fb07c" stroke="#2c7a53" strokeWidth="1.3" />
          <path d="M16 18 C24 17 26 11 21 8 C17 10 16 14 16 18 Z" fill="#9bd08a" stroke="#2c7a53" strokeWidth="1.3" />
          <circle cx="16" cy="7" r="2" fill="#facc15" />
        </svg>
      );
    case 'parisian-bakery':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <path d="M7 20 C7 12 25 12 25 20 C25 24 7 24 7 20 Z" fill="#e6b06b" stroke="#784c34" strokeWidth="1.6" />
          <path d="M12 14 C14 18 14 21 12 23 M20 14 C18 18 18 21 20 23" stroke="#784c34" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case 'storybook-treehouse':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <ellipse cx="16" cy="18" rx="8.5" ry="9" fill="#c88a32" stroke="#5c3618" strokeWidth="1.8" />
          <path d="M6 15 C6 9 26 9 26 15 Z" fill="#7a4b27" stroke="#5c3618" strokeWidth="1.8" />
          <line x1="16" y1="6" x2="16" y2="10" stroke="#5c3618" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'cat-mouse-chase':
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <polygon points="5,23 26,12 26,24" fill="#facc15" stroke="#5c371b" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="5,23 16,8 26,12" fill="#fde047" stroke="#5c371b" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="18" cy="19" r="2.2" fill="#d97706" />
          <circle cx="12" cy="18" r="1.4" fill="#d97706" />
        </svg>
      );
    default:
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
          <rect x="5" y="6" width="22" height="20" rx="5" fill="#f9d8e1" stroke="#b54569" strokeWidth="1.8" />
          <path d="M16 21 C11 17.5 10 13 13 11.5 C14.8 10.6 16 12.2 16 13.4 C16 12.2 17.2 10.6 19 11.5 C22 13 21 17.5 16 21 Z" fill="#b54569" />
        </svg>
      );
  }
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  onOpenThemeSwitcher,
  onReplayOpening,
  onOpenCompanion,
  openAiSettingsSignal = 0,
}) => {
  const {
    user,
    profile,
    logout,
    switchUniverseAndPersist,
    updateThemeTogglesAndPersist,
  } = useAuth();

  const {
    theme,
    companion,
    customCursorEnabled,
    chiptuneAudioEnabled,
    sfxEnabled,
    ambient3dEnabled,
    triggerWow,
    playThemeTapSound,
  } = useTheme();

  const { unreadCount } = useNotifications();

  const [view, setView] = useState<WorkspaceView>('overview');
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab | undefined>(undefined);
  const [diarySection, setDiarySection] = useState<'vault' | 'notes'>('vault');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exploreExpanded, setExploreExpanded] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [digestOpen, setDigestOpen] = useState(false);

  // Jump directly to Settings -> AI Companion & API Key when triggered from Companion drawer
  useEffect(() => {
    if (openAiSettingsSignal > 0) {
      setSettingsInitialTab('universe');
      setView('account');
      setDrawerOpen(false);
    }
  }, [openAiSettingsSignal]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette + Escape to close drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // Auto-open Sunday Evening Weekly Time Capsule Digest once per week (after 6:00 PM in user's timezone)
  useEffect(() => {
    if (!user?.uid || !profile) return;
    const { isSundayEvening, weekKey } = getSundayEveningTriggerInfo(profile.timezone);
    if (!isSundayEvening) return;
    const seenKey = `my_era_weekly_digest_seen_${user.uid}_${weekKey}`;
    try {
      if (!window.localStorage.getItem(seenKey)) {
        window.localStorage.setItem(seenKey, '1');
        setDigestOpen(true);
      }
    } catch {
      // ignore storage access issues
    }
  }, [user?.uid, profile?.timezone]);

  // Live clock in user's timezone
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const clock = useMemo(
    () => formatLiveClock(profile?.timezone, now),
    [profile?.timezone, now]
  );

  // Life XP level bar
  const xpStats = useMemo(
    () => computeLevelFromXp(profile?.lifeXp ?? 0),
    [profile?.lifeXp]
  );



  // Map ALL 10 living universe card & button classes for Home AND every inner page
  const cardClass = useMemo(() => {
    switch (theme.cardStyle) {
      case 'retro-3d':
        return 'era-card-retro-3d';
      case 'nebula-glass':
        return 'era-card-nebula-glass';
      case 'polaroid-note':
        return 'era-card-polaroid-note';
      case 'comic-ink':
        return 'era-card-comic-ink';
      case 'painted-soft':
        return 'era-card-painted-soft';
      case 'chalet-slate':
        return 'era-card-chalet-slate';
      case 'vinyl-sleeve':
        return 'era-card-vinyl-sleeve';
      case 'wooden-sign':
        return 'era-card-wooden-sign';
      case 'bakery-menu':
        return 'era-card-bakery-menu';
      case 'vintage-cel':
        return 'era-card-vintage-cel';
      default:
        return 'era-card-default';
    }
  }, [theme.cardStyle]);

  const buttonClass = useMemo(() => {
    switch (theme.buttonStyle) {
      case 'chunky-3d':
        return 'era-btn-chunky-3d';
      case 'comic-slam':
        return 'era-btn-comic-slam';
      case 'carved-wood':
      case 'slapstick-bold':
        return 'era-btn-wood-press';
      case 'brass-trim':
        return 'era-btn-brass-trim';
      default:
        return '';
    }
  }, [theme.buttonStyle]);

  const exploreModuleItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'day', label: 'My Day', icon: Sun },
    { id: 'journey', label: 'My Journey', icon: Calendar },
    { id: 'tasks', label: theme.vocabulary.tasks, icon: CheckSquare },
    { id: 'education', label: 'My Education', icon: GraduationCap },
    { id: 'wellness', label: 'Wellness & Meds', icon: HeartPulse },
    { id: 'habits', label: theme.vocabulary.habits, icon: Flame },
    { id: 'projects', label: 'My Projects', icon: FolderKanban },
    { id: 'goals', label: 'My Dreams', icon: Target },
    { id: 'memories', label: 'Memories & Wrapped', icon: Camera },
    { id: 'money', label: 'My Money', icon: Wallet },
    { id: 'diary', label: 'My Secret Diary', icon: BookOpen },
  ];

  const isExploreModuleActive = exploreModuleItems.some((item) => item.id === view);

  const coreBottomNavItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'rewards', label: 'Badges', icon: Trophy },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'account', label: 'Settings', icon: UserIcon },
  ];

  const renderDrawerContent = () => (
    <div className="flex flex-col h-full justify-between p-4 gap-4 overflow-y-auto">
      <div className="space-y-4">
        <div className="px-2 pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandEmblem universeId={theme.id} />
            <div className="min-w-0">
              <p className="text-base font-extrabold tracking-wide era-display leading-tight">
                MY ERA
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                {clock.greeting}, {profile?.displayName || user?.displayName || 'Explorer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-lg"
            style={{ backgroundColor: 'var(--era-surface-alt)' }}
            aria-label="Close workspace navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Minimal Sidebar Menu with Collapsible Explore / All Modules */}
        <nav className="space-y-1" aria-label="Workspace navigation">
          {/* Core Item 1: My Home */}
          <button
            type="button"
            aria-current={view === 'overview' ? 'page' : undefined}
            onClick={() => {
              playThemeTapSound();
              setView('overview');
              setDrawerOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
            style={{
              backgroundColor: view === 'overview' ? 'var(--era-accent)' : 'transparent',
              color: view === 'overview' ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate flex-1 text-left">My Home</span>
          </button>

          {/* Core Item 2: Collapsible Explore / All Modules Accordion (collapsed by default) */}
          <div>
            <button
              type="button"
              aria-expanded={exploreExpanded}
              onClick={() => {
                playThemeTapSound();
                setExploreExpanded((prev) => !prev);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor:
                  !exploreExpanded && isExploreModuleActive
                    ? 'var(--era-surface-alt)'
                    : 'transparent',
                color:
                  exploreExpanded || isExploreModuleActive
                    ? 'var(--era-text-primary)'
                    : 'var(--era-text-secondary)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Compass
                className="w-4 h-4 shrink-0"
                style={{
                  color: isExploreModuleActive ? 'var(--era-accent)' : 'currentColor',
                }}
              />
              <span className="truncate flex-1 text-left">Explore / All Modules</span>
              {!exploreExpanded && isExploreModuleActive && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--era-accent)' }}
                />
              )}
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  exploreExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {exploreExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div
                    className="mt-1 ml-4 pl-2.5 py-1 space-y-0.5 border-l"
                    style={{ borderColor: 'var(--era-border)' }}
                  >
                    {exploreModuleItems.map((item) => {
                      const Icon = item.icon;
                      const active = view === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            playThemeTapSound();
                            setView(item.id);
                            setDrawerOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                          style={{
                            backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                            color: active
                              ? 'var(--era-accent-text)'
                              : 'var(--era-text-secondary)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate flex-1 text-left">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Core Items 3–5: Badges, Notifications, Settings */}
          {coreBottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  playThemeTapSound();
                  setView(item.id);
                  setDrawerOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                  color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span
                    className="px-1.5 py-0.5 text-[10px] font-bold rounded-full era-mono tabular-nums shrink-0"
                    style={{
                      backgroundColor: active ? 'rgba(0,0,0,0.2)' : 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Drawer Footer */}
      <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--era-border)' }}>
        <button
          type="button"
          onClick={() => {
            playThemeTapSound();
            setDrawerOpen(false);
            onOpenThemeSwitcher();
          }}
          className="w-full p-2.5 text-left flex items-center gap-2.5 transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            border: '1px solid var(--era-border)',
            borderRadius: 'var(--era-radius-input)',
          }}
        >
          <CompanionAvatar companionId={companion.id} size={32} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">{theme.name}</p>
            <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
              {companion.name} · Switch theme
            </p>
          </div>
        </button>

        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              onReplayOpening();
            }}
            className="text-xs font-medium hover:underline whitespace-nowrap"
            style={{ color: 'var(--era-text-muted)' }}
          >
            Replay Intro
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80 whitespace-nowrap"
            style={{ color: 'var(--era-text-secondary)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Keyboard Accessibility Skip Link */}
      <a
        href="#era-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:text-xs focus:font-bold"
        style={{
          backgroundColor: 'var(--era-accent)',
          color: 'var(--era-accent-text)',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        Skip to main content
      </a>

      {/* Slide-Over Workspace Drawer (keeps full-bleed scenic background open edge-to-edge on desktop) */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/55"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-72 max-w-[84vw] h-full z-10"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-text-primary)',
                borderRight: '2px solid var(--era-border-strong)',
              }}
            >
              {renderDrawerContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* SCREENSHOT-MATCHED FULL-BLEED THEMED TOP BAR */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--era-header-bg)',
          color: 'var(--era-header-text)',
          borderColor: 'var(--era-border-strong)',
          boxShadow: '0 6px 24px rgba(0, 0, 0, 0.16)',
        }}
      >
        <div className="max-w-[1400px] mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          {/* LEFT: Menu Drawer Trigger + Brand Emblem + MY ERA + Tagline */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setDrawerOpen(true);
              }}
              aria-label="Open all workspaces menu"
              title="All Workspaces & Settings"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'rgba(128, 128, 128, 0.14)',
                color: 'var(--era-header-text)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setView('overview');
              }}
              className="flex items-center gap-2.5 text-left min-w-0"
            >
              <BrandEmblem universeId={theme.id} />
              <div className="min-w-0 leading-tight">
                <p className="text-sm sm:text-base font-extrabold tracking-wide era-display whitespace-nowrap">
                  MY ERA
                </p>
                <p
                  className="hidden md:block text-[10px] truncate max-w-[230px]"
                  style={{ color: 'var(--era-header-muted)' }}
                >
                  Every Moment. Every Goal. Every Version of You.
                </p>
              </div>
            </button>
          </div>

          {/* CENTER: Clean Desktop Primary Navigation Strip */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 px-1.5 py-1"
            style={{
              backgroundColor: 'rgba(128, 128, 128, 0.12)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            {TOP_BAR_TABS.map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    playThemeTapSound();
                    setView(tab.id);
                  }}
                  className="px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                    color: active ? 'var(--era-accent-text)' : 'var(--era-header-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* RIGHT: Search Toggle + User Level/XP Bar + Notifications + Active Theme Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setCommandOpen(true);
              }}
              aria-label="Open Command Palette (Ctrl+K)"
              title="Command Palette & Search (Ctrl+K / ⌘K)"
              className="min-w-[36px] min-h-[36px] px-2 flex items-center justify-center gap-1.5 transition-opacity hover:opacity-85"
              style={{
                backgroundColor: commandOpen
                  ? 'var(--era-accent)'
                  : 'rgba(128, 128, 128, 0.14)',
                color: commandOpen ? 'var(--era-accent-text)' : 'var(--era-header-text)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Search className="w-3.5 h-3.5" />
              <span
                className="hidden xl:inline text-[10px] font-bold era-mono opacity-80"
                aria-hidden="true"
              >
                ⌘K
              </span>
            </button>

            {/* User Level / XP Bar */}
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setView('rewards');
              }}
              className="flex flex-col w-24 sm:w-36 gap-1 px-2.5 py-1.5 text-left transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'rgba(128, 128, 128, 0.14)',
                border:
                  view === 'rewards'
                    ? '1.5px solid var(--era-accent)'
                    : '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
              title={`Level ${xpStats.level} · ${xpStats.totalXp} XP — Open Rewards & Badges`}
              aria-label={`Level ${xpStats.level}, ${xpStats.totalXp} XP. Open Rewards and Badges`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold era-mono tabular-nums">
                <span style={{ color: 'var(--era-accent)' }}>Lvl {xpStats.level}</span>
                <span className="hidden sm:inline" style={{ color: 'var(--era-header-muted)' }}>
                  {xpStats.totalXp} XP
                </span>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.max(6, xpStats.progressPct)}%`,
                    backgroundColor: 'var(--era-accent)',
                  }}
                />
              </div>
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                setView('notifications');
              }}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              title="Notifications & Reminders"
              className="relative min-w-[36px] min-h-[36px] flex items-center justify-center transition-opacity hover:opacity-85"
              style={{
                backgroundColor:
                  view === 'notifications'
                    ? 'var(--era-accent)'
                    : 'rgba(128, 128, 128, 0.14)',
                color:
                  view === 'notifications'
                    ? 'var(--era-accent-text)'
                    : 'var(--era-header-text)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold rounded-full era-mono tabular-nums"
                  style={{
                    backgroundColor: 'var(--era-danger)',
                    color: '#ffffff',
                  }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Active Theme Badge / Switcher */}
            <button
              type="button"
              onClick={() => {
                playThemeTapSound();
                onOpenThemeSwitcher();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{theme.name}</span>
              <span className="sm:hidden">Themes</span>
            </button>
          </div>
        </div>

      </header>

      {/* Subtle Dismissible Mobile PWA Install Banner */}
      <MobilePWABanner />

      {/* Main Full-Bleed Scenic Viewport */}
      <main
        id="era-main-content"
        data-view={view}
        tabIndex={-1}
        className="flex-1 w-full max-w-[1400px] mx-auto px-3.5 sm:px-6 py-5 pb-24 space-y-5 outline-none"
      >
        {/* Clean Personal Greeting + Live Date/Time & Timezone Card + Weekly Recap Trigger */}
        <div
          className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <span className="text-xs sm:text-sm font-bold truncate">
            {clock.greeting}, {profile?.displayName || user?.displayName || 'Explorer'}
          </span>
          <div className="flex items-center gap-2.5 flex-wrap">
            {view === 'overview' && (
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setDigestOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent-soft)',
                  color: 'var(--era-accent)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Sparkles className="w-3 h-3" />
                Weekly Recap
              </button>
            )}
            <span className="text-[11px] era-mono tabular-nums" style={{ color: 'var(--era-text-muted)' }}>
              {clock.dateLabel} · {clock.timeLabel} ({clock.validTz})
            </span>
          </div>
        </div>

        {/* ================= MY HOME (2x3 BENTO DASHBOARD) ================= */}
        {view === 'overview' && (
          <BentoDashboard
            onNavigate={(next) => setView(next)}
            cardClass={cardClass}
            buttonClass={buttonClass}
          />
        )}

        {/* ================= MY DAY DEDICATED WORKSPACE ================= */}
        {view === 'day' && (
          <MyDayView
            cardClass={cardClass}
            buttonClass={buttonClass}
            onNavigate={(next) => setView(next)}
          />
        )}

        {/* ================= MY JOURNEY MULTI-SCALE CALENDAR ================= */}
        {view === 'journey' && (
          <MyJourneyView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= TASKS FULL VIEW ================= */}
        {view === 'tasks' && <TasksView cardClass={cardClass} buttonClass={buttonClass} />}

        {/* ================= EDUCATION / TIMETABLE / BUNK + EXTRAS ================= */}
        {view === 'education' && (
          <EducationView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= WELLNESS, MEDICATIONS & PRIVATE CYCLE ================= */}
        {view === 'wellness' && (
          <MedicationView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= HABITS FULL VIEW ================= */}
        {view === 'habits' && <HabitsView cardClass={cardClass} buttonClass={buttonClass} />}

        {/* ================= MY PROJECTS KANBAN WORKSPACE ================= */}
        {view === 'projects' && (
          <MyProjectsView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= MY DREAMS VISION BOARD ================= */}
        {view === 'goals' && (
          <MyDreamsView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= MY MEMORIES & MY ERA WRAPPED ================= */}
        {view === 'memories' && (
          <MyMemoriesView cardClass={cardClass} buttonClass={buttonClass} />
        )}

        {/* ================= MY MONEY FULL FINANCIAL WORKSPACE ================= */}
        {view === 'money' && <MyMoneyView cardClass={cardClass} buttonClass={buttonClass} />}

        {/* ================= MY SECRET DIARY (ENCRYPTED VAULT) + QUICK NOTES ================= */}
        {view === 'diary' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex p-1 gap-1"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1.5px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setDiarySection('vault');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold transition-colors"
                  style={{
                    backgroundColor:
                      diarySection === 'vault' ? 'var(--era-accent)' : 'transparent',
                    color:
                      diarySection === 'vault'
                        ? 'var(--era-accent-text)'
                        : 'var(--era-text-secondary)',
                    borderRadius: 'calc(var(--era-radius-button) - 2px)',
                  }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  My Secret Diary (Encrypted Vault)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setDiarySection('notes');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      diarySection === 'notes' ? 'var(--era-accent)' : 'transparent',
                    color:
                      diarySection === 'notes'
                        ? 'var(--era-accent-text)'
                        : 'var(--era-text-secondary)',
                    borderRadius: 'calc(var(--era-radius-button) - 2px)',
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Quick Notes &amp; Voice Brain Dump
                </button>
              </div>
            </div>

            {diarySection === 'vault' ? (
              <SecretDiaryView />
            ) : (
              <DiaryView cardClass={cardClass} buttonClass={buttonClass} />
            )}
          </div>
        )}

        {/* ================= UNIVERSES STUDIO (10 LIVING UNIVERSES) ================= */}
        {view === 'universes' && (
          <div className="space-y-6">
            <div
              className={`p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  10 Living Universes
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  Switch worlds anytime. All your personal data, timetable, medications, goals,
                  and habits remain safely synced.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      customCursorEnabled: !customCursorEnabled,
                    })
                  }
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                  Desktop Cursor: {customCursorEnabled ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      sfxEnabled: !sfxEnabled,
                    })
                  }
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {sfxEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  Sound Effects: {sfxEnabled ? 'On' : 'Muted'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      ambient3dEnabled: !ambient3dEnabled,
                    })
                  }
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Box className="w-3.5 h-3.5" />
                  3D Ambient: {ambient3dEnabled ? 'On' : 'Off'}
                </button>

                {theme.hasChiptuneAudio && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateThemeTogglesAndPersist({
                        chiptuneAudioEnabled: !chiptuneAudioEnabled,
                      })
                    }
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {chiptuneAudioEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    Chiptune Audio: {chiptuneAudioEnabled ? 'On' : 'Off'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => triggerWow()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Preview Celebration
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {UNIVERSE_LIST.map((u) => {
                const isActive = u.id === theme.id;
                return (
                  <div
                    key={u.id}
                    className={`p-5 flex flex-col justify-between gap-4 ${cardClass}`}
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: isActive
                        ? '2.5px solid var(--era-accent)'
                        : undefined,
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <div className="space-y-3">
                      <div
                        className="h-16 rounded-lg px-4 flex items-center justify-between"
                        style={{ background: u.previewGradient }}
                      >
                        <div className="flex items-center gap-3">
                          <CompanionAvatar companionId={u.companions[0].id} size={38} />
                          <div>
                            <h2
                              className="text-base font-bold"
                              style={{
                                color: u.palette.isDark || u.id === 'vinyl-shop' || u.id === 'comic-heroes' ? '#ffffff' : '#1e1b18',
                              }}
                            >
                              {u.name}
                            </h2>
                            <p
                              className="text-xs"
                              style={{
                                color: u.palette.isDark || u.id === 'vinyl-shop' || u.id === 'comic-heroes' ? 'rgba(255,255,255,0.88)' : 'rgba(30,27,24,0.8)',
                              }}
                            >
                              {u.companions[0].name} · {u.cursor.label}
                            </p>
                          </div>
                        </div>
                        {isActive && (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-white text-slate-900 shadow-sm">
                            Active
                          </span>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                        {u.vocabulary.mechanicDescription}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        Vocabulary: {u.vocabulary.keywords.join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--era-border)' }}>
                      {u.companions.length > 1 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {u.companions.map((arch) => {
                            const picked = isActive && companion.id === arch.id;
                            return (
                              <button
                                key={arch.id}
                                type="button"
                                onClick={() => void switchUniverseAndPersist(u.id, arch.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                                style={{
                                  backgroundColor: picked
                                    ? 'var(--era-accent)'
                                    : 'var(--era-surface-alt)',
                                  color: picked
                                    ? 'var(--era-accent-text)'
                                    : 'var(--era-text-primary)',
                                  borderRadius: 'var(--era-radius-button)',
                                }}
                              >
                                {arch.name} ({arch.role})
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                          Celebration: {u.vocabulary.wowTitle}
                        </span>
                      )}

                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => void switchUniverseAndPersist(u.id, u.defaultCompanionId)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
                          style={{
                            backgroundColor: 'var(--era-accent)',
                            color: 'var(--era-accent-text)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          <Compass className="w-3.5 h-3.5" />
                          Apply Theme
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= LIFE XP, BADGES, MISSIONS & COLLECTIBLES ================= */}
        {view === 'rewards' && (
          <RewardsAndXpView
            cardClass={cardClass}
            buttonClass={buttonClass}
            onNavigate={(next) => setView(next)}
          />
        )}

        {/* ================= NOTIFICATIONS HISTORY & DEVICE MANAGER ================= */}
        {view === 'notifications' && (
          <NotificationsView
            cardClass={cardClass}
            buttonClass={buttonClass}
            onNavigate={(next) => setView(next)}
          />
        )}

        {/* ================= COMPLETE SETTINGS, PRIVACY, EXPORT & DELETION ================= */}
        {view === 'account' && (
          <SettingsAndPrivacyView
            cardClass={cardClass}
            buttonClass={buttonClass}
            onNavigate={(next) => setView(next)}
            initialTab={settingsInitialTab}
          />
        )}
      </main>

      {/* Global Spotlight Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        currentView={view}
        onNavigate={(next) => setView(next)}
        onOpenWeeklyDigest={() => setDigestOpen(true)}
        onOpenCompanion={onOpenCompanion}
      />

      {/* Celebratory Sunday Evening "Time Capsule" Weekly Digest Modal */}
      <WeeklyDigestModal
        open={digestOpen}
        onClose={() => setDigestOpen(false)}
        cardClass={cardClass}
        buttonClass={buttonClass}
      />

      {/* Single Floating Themed Bottom Dock + Universal Quick-Add "+" FAB */}
      <FloatingDockAndFab
        activeView={view}
        onNavigate={(next) => setView(next)}
        onOpenCompanion={onOpenCompanion}
      />
    </div>
  );
};
