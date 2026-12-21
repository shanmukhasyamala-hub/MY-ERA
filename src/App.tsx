import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { CustomCursorLayer } from './components/CustomCursorLayer';
import { CompanionBadge } from './components/CompanionBadge';
import { WowCelebration } from './components/WowCelebration';
import { ToastStack } from './components/ToastStack';
import { OfflineIndicator } from './components/PWAInstallControls';
import { ThemeSwitcherModal } from './components/ThemeSwitcherModal';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { DailyDataProvider } from './hooks/useDailyData';
import { Phase4DataProvider } from './hooks/usePhase4Data';
import { FinanceDataProvider } from './hooks/useFinanceData';
import { NotificationsProvider } from './hooks/useNotifications';
import { OpeningScreen } from './pages/OpeningScreen';
import { UniverseSelectionPage } from './pages/UniverseSelectionPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { WorkspaceShell } from './pages/WorkspaceShell';
import { isFirebaseConfigured, missingFirebaseEnvKeys } from './services/firebase';
import type { AppStage } from './types';

const EraAppContent: React.FC = () => {
  const {
    authReady,
    user,
    profile,
    profileLoading,
    profileError,
    retryHydration,
    logout,
    emailVerificationPending,
    switchUniverseAndPersist,
    updateThemeTogglesAndPersist,
  } = useAuth();
  const { theme } = useTheme();

  const [manualStage, setManualStage] = useState<AppStage>('opening');
  const [hasSeenSessionRedirect, setHasSeenSessionRedirect] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [companionSignal, setCompanionSignal] = useState(0);
  const [openAiSettingsSignal, setOpenAiSettingsSignal] = useState(0);

  // Automatic session persistence routing once Firebase Auth resolves
  useEffect(() => {
    if (!authReady || profileLoading) return;
    if (user) {
      if (emailVerificationPending) {
        setManualStage('auth');
      } else if (profile) {
        if (!hasSeenSessionRedirect || manualStage === 'auth' || manualStage === 'onboarding') {
          setManualStage('app');
          setHasSeenSessionRedirect(true);
        }
      } else if (!profileError) {
        setManualStage('onboarding');
        setHasSeenSessionRedirect(true);
      }
    } else if (manualStage === 'app' || manualStage === 'onboarding') {
      setManualStage('opening');
      setHasSeenSessionRedirect(false);
    }
  }, [
    authReady,
    user,
    profile,
    profileLoading,
    profileError,
    emailVerificationPending,
    hasSeenSessionRedirect,
    manualStage,
  ]);

  if (!isFirebaseConfigured) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{
          backgroundColor: 'var(--era-canvas)',
          color: 'var(--era-text-primary)',
        }}
      >
        <div
          className="w-full max-w-lg p-6 space-y-4"
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '1.5px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-card)',
            boxShadow: 'var(--era-card-shadow)',
          }}
        >
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--era-accent)' }}>
              Firebase Configuration Needed
            </p>
            <h1 className="text-xl font-extrabold era-display">Connect MY ERA to Firebase</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
              Add these environment variables from your Firebase project (<code>my-era-66103</code>)
              in Secrets / Environment Variables, then refresh:
            </p>
          </div>
          <ul className="space-y-1.5 text-xs era-mono">
            {missingFirebaseEnvKeys.map((key) => (
              <li
                key={key}
                className="px-3 py-2 flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <span>{key}</span>
                <span style={{ color: 'var(--era-warning)' }}>Missing</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
            Optional: <code>VITE_FIREBASE_VAPID_KEY</code> (push notifications) and{' '}
            <code>VITE_GEMINI_API_KEY</code> (or add your Gemini key in Settings via BYOK).
          </p>
        </div>
      </div>
    );
  }

  if (!authReady || (user && profileLoading)) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4"
        style={{
          backgroundColor: 'var(--era-canvas)',
          color: 'var(--era-text-primary)',
        }}
      >
        <div
          className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
          style={{ borderColor: 'var(--era-accent)', borderTopColor: 'transparent' }}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="text-lg font-bold era-display">MY ERA</p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            {theme.vocabulary.loadingPhrase}
          </p>
        </div>
      </div>
    );
  }

  if (user && !emailVerificationPending && !profile && profileError) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{
          backgroundColor: 'var(--era-canvas)',
          color: 'var(--era-text-primary)',
        }}
      >
        <div
          className="w-full max-w-lg p-6 space-y-4"
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '1.5px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-card)',
            boxShadow: 'var(--era-card-shadow)',
          }}
        >
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--era-warning)' }}>
              Cloud Firestore Connection Needed
            </p>
            <h1 className="text-xl font-extrabold era-display">Unable to reach your database</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
              {profileError}
            </p>
          </div>
          <div
            className="p-3.5 text-xs space-y-1.5"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-input)',
              color: 'var(--era-text-secondary)',
            }}
          >
            <p className="font-semibold" style={{ color: 'var(--era-text-primary)' }}>
              Quick Firebase Console check:
            </p>
            <p>1. Open Firebase Console → Build → Firestore Database and make sure your <code>default</code> database is created.</p>
            <p>2. Publish your <code>firestore.rules</code> under the Rules tab.</p>
            <p>3. Click Retry Connection below.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void retryHydration()}
              className="px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showThemeLayer = manualStage !== 'opening';

  return (
    <div className="relative min-h-screen">
      {showThemeLayer && <AmbientBackdrop />}
      {showThemeLayer && <CustomCursorLayer />}
      <WowCelebration />
      <ToastStack />
      <OfflineIndicator />

      <AnimatePresence mode="wait">
        {manualStage === 'opening' && (
          <motion.div
            key="opening"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <OpeningScreen
              onStartJourney={() => setManualStage('universe-select')}
              onDirectSignIn={() => {
                if (user && !emailVerificationPending) {
                  setManualStage(profile ? 'app' : 'onboarding');
                } else {
                  setManualStage('auth');
                }
              }}
            />
          </motion.div>
        )}

        {manualStage === 'universe-select' && (
          <motion.div
            key="universe-select"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <UniverseSelectionPage
              isAuthenticated={Boolean(user && !emailVerificationPending)}
              onBackToOpening={() => setManualStage('opening')}
              onConfirmUniverse={(chosenId) => {
                if (user && !emailVerificationPending) {
                  void switchUniverseAndPersist(chosenId);
                  setManualStage(profile ? 'app' : 'onboarding');
                } else {
                  setManualStage('auth');
                }
              }}
            />
          </motion.div>
        )}

        {manualStage === 'auth' && (
          <motion.div
            key="auth"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <AuthPage
              onBackToUniverses={() => setManualStage('universe-select')}
              onOpenThemeSwitcher={() => setThemeModalOpen(true)}
            />
          </motion.div>
        )}

        {manualStage === 'onboarding' && (
          <motion.div
            key="onboarding"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <OnboardingPage />
          </motion.div>
        )}

        {manualStage === 'app' && (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <WorkspaceShell
              onOpenThemeSwitcher={() => setThemeModalOpen(true)}
              onReplayOpening={() => setManualStage('opening')}
              onOpenCompanion={() => setCompanionSignal((s) => s + 1)}
              openAiSettingsSignal={openAiSettingsSignal}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Draggable Floating AI Companion Badge (present across Universe Selection, Onboarding, and Workspace) */}
      {(manualStage === 'universe-select' ||
        manualStage === 'onboarding' ||
        manualStage === 'app') && (
        <CompanionBadge
          externalExpandSignal={companionSignal}
          bottomOffsetClass={
            manualStage === 'app'
              ? 'bottom-36 right-4 lg:bottom-24 lg:right-6'
              : 'bottom-6 right-6'
          }
          onOpenThemeSwitcher={() => setThemeModalOpen(true)}
          onOpenSettings={
            manualStage === 'app'
              ? () => setOpenAiSettingsSignal((n) => n + 1)
              : undefined
          }
          onSelectArchetype={(archId) => {
            if (user && profile) {
              void switchUniverseAndPersist(theme.id, archId);
            }
          }}
        />
      )}

      {/* Global Instant Theme Switcher Modal */}
      <ThemeSwitcherModal
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        onSelectUniverse={(id, compId) => void switchUniverseAndPersist(id, compId)}
        onToggleCustomCursor={(enabled) =>
          void updateThemeTogglesAndPersist({ customCursorEnabled: enabled })
        }
        onToggleChiptune={(enabled) =>
          void updateThemeTogglesAndPersist({ chiptuneAudioEnabled: enabled })
        }
        onToggleSfx={(enabled) =>
          void updateThemeTogglesAndPersist({ sfxEnabled: enabled })
        }
        onToggleAmbient3d={(enabled) =>
          void updateThemeTogglesAndPersist({ ambient3dEnabled: enabled })
        }
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <DailyDataProvider>
            <FinanceDataProvider>
              <Phase4DataProvider>
                <NotificationsProvider>
                  <EraAppContent />
                </NotificationsProvider>
              </Phase4DataProvider>
            </FinanceDataProvider>
          </DailyDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
