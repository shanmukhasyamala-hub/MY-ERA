import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useTheme } from '../hooks/useTheme';

const BANNER_DISMISSED_KEY = 'my_era_pwa_mobile_banner_dismissed';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 px-3.5 py-2 text-xs font-semibold shadow-lg"
      style={{
        backgroundColor: '#d97706',
        color: '#ffffff',
        borderRadius: 'var(--era-radius-button)',
      }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached app shell active.</span>
    </div>
  );
};

export const MobilePWABanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { notify } = useTheme();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <>
      <div
        className="md:hidden mx-4 mt-3 px-3.5 py-2.5 flex items-center justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--era-surface)',
          border: '1px solid var(--era-accent)',
          borderRadius: 'var(--era-radius-input)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">Install MY ERA App</p>
            <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
              Full-screen access &amp; offline caching
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                const outcome = await install();
                if (outcome === 'accepted') {
                  notify('MY ERA Installed', 'Launch MY ERA directly from your home screen.', 'success');
                }
              }}
              className="px-3 py-1.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Install
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="px-3 py-1.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              How to Install
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install banner"
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div
            className="w-full max-w-sm p-5 space-y-3"
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h3 className="text-base font-bold era-display">Install MY ERA on iPhone / iPad</h3>
            <ol className="text-xs space-y-2 list-decimal list-inside" style={{ color: 'var(--era-text-secondary)' }}>
              <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              <li>Tap <strong>Add</strong> to launch MY ERA in standalone app mode.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 text-xs font-bold"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface PWAInstallCardProps {
  cardClass: string;
  buttonClass: string;
}

export const PWAInstallCard: React.FC<PWAInstallCardProps> = ({ cardClass, buttonClass }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const { notify } = useTheme();
  const [showManualSteps, setShowManualSteps] = useState(false);

  return (
    <div
      className={`p-5 space-y-4 ${cardClass}`}
      style={{
        backgroundColor: 'var(--era-surface)',
        borderRadius: 'var(--era-radius-card)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base font-bold era-display flex items-center gap-2">
            <Smartphone className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
            Install MY ERA (Progressive Web App)
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
            Install MY ERA on your phone or desktop for a standalone app experience, offline-friendly
            static asset caching, and instant home-screen launch.
          </p>
        </div>

        <span
          className="text-[11px] font-semibold px-2.5 py-1"
          style={{
            backgroundColor: isOnline ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.16)',
            color: isOnline ? 'var(--era-success)' : 'var(--era-warning)',
            borderRadius: 'var(--era-radius-input)',
          }}
        >
          {isOnline ? 'Online · Offline Cache Ready' : 'Offline Mode Active'}
        </span>
      </div>

      {isInstalled ? (
        <div
          className="flex items-center gap-2.5 p-3 text-xs font-semibold"
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid var(--era-success)',
            borderRadius: 'var(--era-radius-input)',
            color: 'var(--era-success)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          MY ERA is already installed and running in standalone app mode.
        </div>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={async () => {
            const outcome = await install();
            if (outcome === 'accepted') {
              notify('MY ERA Installed', 'You can now open MY ERA from your device apps.', 'success');
            }
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold ${buttonClass}`}
          style={{
            backgroundColor: 'var(--era-accent)',
            color: 'var(--era-accent-text)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          <Download className="w-4 h-4" />
          Install MY ERA App Now
        </button>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowManualSteps((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            {isIOS ? <Share className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {isIOS ? 'Install on iPhone / iPad' : 'Install App Guide'}
          </button>

          {showManualSteps && (
            <div
              className="p-3.5 text-xs space-y-1.5 leading-relaxed"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
                color: 'var(--era-text-secondary)',
              }}
            >
              {isIOS ? (
                <>
                  <p className="font-semibold" style={{ color: 'var(--era-text-primary)' }}>
                    Safari on iOS / iPadOS:
                  </p>
                  <p>1. Open MY ERA directly in Safari (outside embedded frames).</p>
                  <p>2. Tap the <strong>Share</strong> icon and select <strong>Add to Home Screen</strong>.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold" style={{ color: 'var(--era-text-primary)' }}>
                    Desktop &amp; Android Chromium Browsers:
                  </p>
                  <p>
                    1. Open MY ERA in its standalone browser tab (install prompts are suppressed inside preview iframes).
                  </p>
                  <p>
                    2. Click the <strong>Install MY ERA</strong> icon in the address bar or browser menu (<strong>⋮ → Install app</strong>).
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
