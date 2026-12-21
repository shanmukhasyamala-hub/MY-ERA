import React from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface BankConnectionsPanelProps {
  onGoToManual: () => void;
  cardClass?: string;
  buttonClass?: string;
}

const SUPPORTED_AA_NETWORKS = [
  { name: 'Setu Account Aggregator (FIU)', handle: '@onemoney / @anumati / @finvu' },
  { name: 'Finvu AA', handle: '@finvu' },
  { name: 'OneMoney AA', handle: '@onemoney' },
  { name: 'Perfios Anumati AA', handle: '@anumati' },
  { name: 'CAMSfinserv AA', handle: '@camsfinserv' },
];

const SECURITY_COMMITMENTS = [
  'MY ERA never asks for, transmits, or stores bank passwords, UPI PINs, MPINs, CVVs, or OTPs.',
  'No fake or demo bank connections or fabricated transactions are ever displayed.',
  'Live read-only sync will only activate once authorized RBI Account Aggregator credentials are configured.',
  'Full Manual Finance Mode is 100% active right now with Firestore cloud sync and Undo support.',
];

export const BankConnectionsPanel: React.FC<BankConnectionsPanelProps> = ({
  onGoToManual,
  cardClass = '',
  buttonClass = '',
}) => {
  return (
    <div className="space-y-4">
      {/* Main Coming Soon Banner */}
      <div
        className={`era-card p-6 space-y-5 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-accent)',
                border: '1px solid var(--era-border)',
              }}
            >
              <Building2 className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold era-display">
                  Auto-Sync via India Account Aggregator
                </h2>
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded uppercase tracking-wider inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--era-warning)',
                    color: '#ffffff',
                  }}
                >
                  <Clock className="w-3 h-3" /> Coming Soon
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                Live read-only bank sync through India&apos;s RBI-regulated Account Aggregator
                framework will be unlocked here once authorized FIU provider credentials are
                configured. Until then, MY MONEY runs in{' '}
                <strong style={{ color: 'var(--era-text-primary)' }}>
                  100% Manual Finance Mode
                </strong>{' '}
                so every balance, chart, and alert reflects your real manual records.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToManual}
            className={`era-btn px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Back to Manual Finance Mode
          </button>
        </div>

        {/* Disabled Action Bar — explicitly non-interactive Coming Soon state */}
        <div
          className="p-4 rounded-lg border border-dashed flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            borderColor: 'var(--era-border-strong)',
          }}
        >
          <div className="flex items-center gap-2.5 text-xs" style={{ color: 'var(--era-text-secondary)' }}>
            <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--era-text-muted)' }} />
            <span>
              Bank consent initiation is disabled while operating in Manual Finance Mode. No bank
              accounts are connected.
            </span>
          </div>
          <button
            type="button"
            disabled
            className="px-3.5 py-1.5 text-xs font-semibold rounded border opacity-50 cursor-not-allowed"
            style={{
              backgroundColor: 'var(--era-surface)',
              borderColor: 'var(--era-border-strong)',
              color: 'var(--era-text-muted)',
            }}
          >
            Connect Bank (Coming Soon)
          </button>
        </div>

        {/* Strict Zero-Credential Security Commitments */}
        <div
          className="p-4 rounded-lg border space-y-2.5"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            borderColor: 'var(--era-border)',
          }}
        >
          <p className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--era-success)' }}>
            <ShieldCheck className="w-4 h-4" /> Zero-Credential &amp; Privacy Guarantee
          </p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs" style={{ color: 'var(--era-text-secondary)' }}>
            {SECURITY_COMMITMENTS.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--era-success)' }} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Planned RBI AA Ecosystem Overview */}
      <div
        className={`era-card p-5 space-y-3 ${cardClass}`}
        style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
      >
        <h3 className="text-sm font-bold era-display">
          Planned RBI Account Aggregator Network Compatibility
        </h3>
        <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
          Our backend adapter is architected for Sahamati-standard RBI Account Aggregators using
          read-only consent redirects (never screen-scraping or credential collection):
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SUPPORTED_AA_NETWORKS.map((net) => (
            <div
              key={net.name}
              className="p-3 rounded-lg border flex flex-col justify-between gap-1 text-xs"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border)',
              }}
            >
              <span className="font-semibold">{net.name}</span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--era-text-muted)' }}>
                {net.handle}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
