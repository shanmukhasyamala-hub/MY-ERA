import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  createVaultCryptoBundle,
  evaluatePassphraseStrength,
  resetPassphraseWithRecoveryKey,
  unlockVaultWithPassphrase,
  VAULT_PBKDF2_ITERATIONS,
} from '../services/diaryCrypto';
import {
  permanentlyWipeEntireDiaryVault,
  saveNewDiaryVaultConfig,
  updateDiaryVaultConfig,
} from '../services/diaryVaultService';
import { useTheme } from '../hooks/useTheme';
import type { DiaryVaultConfig } from '../types';

interface DiaryLockScreenProps {
  uid: string;
  config: DiaryVaultConfig | null;
  onUnlocked: (vaultKey: CryptoKey, activeConfig: DiaryVaultConfig) => void;
  onConfigChanged: (nextConfig: DiaryVaultConfig | null) => void;
}

type LockMode = 'setup' | 'unlock' | 'recover' | 'wipe' | 'recovery-reveal';

const STRENGTH_BAR_COLORS: Record<number, string> = {
  0: '#ef4444',
  1: '#f59e0b',
  2: '#eab308',
  3: '#22c55e',
  4: '#10b981',
};

export const DiaryLockScreen: React.FC<DiaryLockScreenProps> = ({
  uid,
  config,
  onUnlocked,
  onConfigChanged,
}) => {
  const { theme, notify, playThemeTapSound } = useTheme();
  const [mode, setMode] = useState<LockMode>(config ? 'unlock' : 'setup');

  // Form states (cleared immediately after crypto operations)
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(config?.autoLockMinutes ?? 5);
  const [showSecret, setShowSecret] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');

  // Status states
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [acknowledgedRecovery, setAcknowledgedRecovery] = useState(false);

  // Pending post-setup/reset recovery reveal
  const [pendingReveal, setPendingReveal] = useState<{
    vaultKey: CryptoKey;
    activeConfig: DiaryVaultConfig;
    recoveryKeyDisplay: string;
    isReset: boolean;
  } | null>(null);

  const effectiveMode: LockMode =
    mode === 'recovery-reveal' ? 'recovery-reveal' : !config ? 'setup' : mode === 'setup' ? 'unlock' : mode;

  const strength = useMemo(() => evaluatePassphraseStrength(passphrase), [passphrase]);

  const downloadRecoverySheet = (recoveryKey: string) => {
    const content = [
      'MY ERA — SECRET DIARY ENCRYPTION RECOVERY SHEET',
      '===============================================',
      `Generated: ${new Date().toISOString()}`,
      '',
      'RECOVERY KEY:',
      `  ${recoveryKey}`,
      '',
      'IMPORTANT SECURITY NOTES:',
      '- Your Secret Diary is encrypted client-side using PBKDF2-SHA-256 (310,000 iterations) and AES-GCM 256-bit.',
      '- Neither Firebase nor MY ERA servers ever receive your passphrase or this Recovery Key.',
      '- Store this sheet offline in a safe place (password manager, printed folder, or encrypted drive).',
      '- If you forget your vault passphrase, enter this Recovery Key to reset it without losing entries.',
      '- If you lose both your passphrase and this Recovery Key, your diary cannot be decrypted and can only be wiped.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-era-secret-diary-recovery-key.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Recovery Sheet Downloaded', 'Store this file offline in a private, safe place.', 'success');
  };

  const handleCopyRecovery = async (recoveryKey: string) => {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopiedRecovery(true);
      notify('Recovery Key Copied', 'Paste it into your password manager right away.', 'info');
      window.setTimeout(() => setCopiedRecovery(false), 2500);
    } catch {
      notify('Copy Unavailable', 'Please select and copy the key manually or download the recovery sheet.', 'warning');
    }
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (passphrase.length < 6) {
      setError('Passphrase must be at least 6 characters.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Passphrases do not match.');
      return;
    }

    setBusy(true);
    try {
      const bundle = await createVaultCryptoBundle(passphrase, autoLockMinutes);
      const savedConfig = await saveNewDiaryVaultConfig(uid, bundle.header);
      setPassphrase('');
      setConfirmPassphrase('');
      setAcknowledgedRecovery(false);
      setPendingReveal({
        vaultKey: bundle.vaultKey,
        activeConfig: savedConfig,
        recoveryKeyDisplay: bundle.recoveryKeyDisplay,
        isReset: false,
      });
      onConfigChanged(savedConfig);
      setMode('recovery-reveal');
      playThemeTapSound();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize encrypted vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setError('');
    if (!passphrase.trim()) {
      setError('Enter your Secret Diary passphrase to decrypt your vault.');
      return;
    }

    setBusy(true);
    try {
      const vaultKey = await unlockVaultWithPassphrase(config, passphrase);
      setPassphrase('');
      playThemeTapSound();
      onUnlocked(vaultKey, config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect passphrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setError('');
    if (!recoveryInput.trim()) {
      setError('Enter your 24-character Recovery Key.');
      return;
    }
    if (passphrase.length < 6) {
      setError('New passphrase must be at least 6 characters.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('New passphrases do not match.');
      return;
    }

    setBusy(true);
    try {
      const result = await resetPassphraseWithRecoveryKey(config, recoveryInput, passphrase);
      await updateDiaryVaultConfig(uid, result.headerUpdates);
      const updatedConfig: DiaryVaultConfig = {
        ...config,
        ...result.headerUpdates,
      };
      setPassphrase('');
      setConfirmPassphrase('');
      setRecoveryInput('');
      setAcknowledgedRecovery(false);
      onConfigChanged(updatedConfig);
      setPendingReveal({
        vaultKey: result.vaultKey,
        activeConfig: updatedConfig,
        recoveryKeyDisplay: result.newRecoveryKeyDisplay,
        isReset: true,
      });
      setMode('recovery-reveal');
      notify('Passphrase Reset', 'Your encrypted entries are preserved. Save your new Recovery Key.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset passphrase with that Recovery Key.');
    } finally {
      setBusy(false);
    }
  };

  const handlePermanentWipe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (wipeConfirmText.trim() !== 'WIPE DIARY') {
      setError('Type WIPE DIARY in uppercase to confirm permanent deletion.');
      return;
    }
    setBusy(true);
    try {
      await permanentlyWipeEntireDiaryVault(uid);
      setWipeConfirmText('');
      setPassphrase('');
      setConfirmPassphrase('');
      onConfigChanged(null);
      setMode('setup');
      notify('Secret Diary Wiped', 'All encrypted diary entries and media blobs have been permanently deleted.', 'warning');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not wipe diary vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinishReveal = () => {
    if (!pendingReveal) return;
    const { vaultKey, activeConfig } = pendingReveal;
    setPendingReveal(null);
    playThemeTapSound();
    onUnlocked(vaultKey, activeConfig);
  };

  return (
    <div
      className="relative overflow-hidden p-6 sm:p-10"
      style={{
        background:
          'radial-gradient(circle at top right, color-mix(in srgb, var(--era-accent) 20%, rgba(214, 178, 114, 0.14)), transparent 52%), linear-gradient(160deg, #0b0d14 0%, #121521 55%, #0c0e16 100%)',
        border: '1.5px solid color-mix(in srgb, var(--era-accent) 48%, rgba(214, 178, 114, 0.35))',
        borderRadius: 'var(--era-radius-card)',
        boxShadow: 'var(--era-card-shadow)',
        color: '#f3efe6',
        fontFamily: 'var(--era-font-body)',
      }}
    >
      {/* Subtle archival corner rule */}
      <div
        className="pointer-events-none absolute inset-3"
        style={{
          border: '1px solid color-mix(in srgb, var(--era-accent) 22%, rgba(214, 178, 114, 0.14))',
          borderRadius: 'calc(var(--era-radius-card) - 4px)',
        }}
      />

      <div className="relative z-10 max-w-xl mx-auto space-y-6">
        {/* Vault Crest Header */}
        <div className="text-center space-y-3">
          <div
            className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{
              background:
                'linear-gradient(145deg, color-mix(in srgb, var(--era-accent) 26%, rgba(214, 178, 114, 0.22)), rgba(214, 178, 114, 0.06))',
              border: '1px solid color-mix(in srgb, var(--era-accent) 55%, rgba(214, 178, 114, 0.45))',
              boxShadow: '0 0 28px rgba(214, 178, 114, 0.16)',
            }}
          >
            {effectiveMode === 'recovery-reveal' ? (
              <KeyRound className="w-6 h-6" style={{ color: '#e6c88a' }} />
            ) : effectiveMode === 'wipe' ? (
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            ) : (
              <Lock className="w-6 h-6" style={{ color: '#e6c88a' }} />
            )}
          </div>

          <div>
            <p
              className="text-[11px] uppercase tracking-[0.24em] font-semibold"
              style={{ color: '#d6b272' }}
            >
              {theme.name} · End-to-End Encrypted Vault
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold mt-1"
              style={{ fontFamily: 'var(--era-font-display)', color: '#faf6ee' }}
            >
              {effectiveMode === 'setup'
                ? 'Seal Your Secret Diary'
                : effectiveMode === 'recovery-reveal'
                  ? pendingReveal?.isReset
                    ? 'Save Your New Recovery Key'
                    : 'Save Your One-Time Recovery Key'
                  : effectiveMode === 'recover'
                    ? 'Reset Vault Passphrase'
                    : effectiveMode === 'wipe'
                      ? 'Permanently Wipe Secret Diary'
                      : 'My Secret Diary is Locked'}
            </h2>
            <p className="text-xs sm:text-sm mt-1.5 leading-relaxed" style={{ color: '#b7b1a4' }}>
              {effectiveMode === 'setup'
                ? 'Create a dedicated vault passphrase separate from your MY ERA login. Every entry, photo, voice note, and video is encrypted in your browser with AES-GCM before leaving your device.'
                : effectiveMode === 'recovery-reveal'
                  ? 'This 24-character key is shown once. Keep it offline—it is the only way to regain access if you forget your vault passphrase.'
                  : effectiveMode === 'recover'
                    ? 'Enter your 24-character Recovery Key to decrypt your vault master key and set a new passphrase without losing any entries.'
                    : effectiveMode === 'wipe'
                      ? 'If you lost both your passphrase and Recovery Key, you can permanently destroy all encrypted entries and media to start a fresh vault.'
                      : 'Your encryption key is never stored on any server. Enter your vault passphrase to derive your key in memory and unlock your private journal.'}
            </p>
          </div>
        </div>

        {/* Cryptographic Trust Strip */}
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl p-3 text-[11px]"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#c9c2b2',
          }}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: '#d6b272' }} />
            <span>PBKDF2-SHA256 ({(config?.iterations ?? VAULT_PBKDF2_ITERATIONS).toLocaleString()} iter)</span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: '#d6b272' }} />
            <span>AES-GCM 256-bit · Unique IV</span>
          </div>
          <div className="flex items-center gap-2">
            <KeyRound className="w-3.5 h-3.5 shrink-0" style={{ color: '#d6b272' }} />
            <span>100% Isolated from AI</span>
          </div>
        </div>

        {/* MODE 1: FIRST-TIME VAULT SETUP */}
        {effectiveMode === 'setup' && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleCreateVault}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                Vault Passphrase (separate from your Firebase account password)
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter a strong passphrase (10+ mixed characters recommended)"
                  autoComplete="new-password"
                  className="w-full rounded-xl pl-3.5 pr-10 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(214, 178, 114, 0.35)',
                    color: '#faf6ee',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-75 hover:opacity-100"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Honest Passphrase Strength Meter */}
              {passphrase.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span style={{ color: '#b7b1a4' }}>Encryption key strength</span>
                    <span
                      className="font-semibold"
                      style={{ color: STRENGTH_BAR_COLORS[strength.score] }}
                    >
                      {strength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className="rounded-full transition-colors"
                        style={{
                          backgroundColor:
                            strength.score >= step
                              ? STRENGTH_BAR_COLORS[strength.score]
                              : 'rgba(255,255,255,0.1)',
                        }}
                      />
                    ))}
                  </div>
                  {strength.warning && (
                    <div
                      className="flex items-start gap-2 rounded-lg p-2.5 text-[11px] leading-relaxed"
                      style={{
                        backgroundColor: strength.isNumericOnly
                          ? 'rgba(245, 158, 11, 0.14)'
                          : 'rgba(255, 255, 255, 0.04)',
                        border: strength.isNumericOnly
                          ? '1px solid rgba(245, 158, 11, 0.45)'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                        color: strength.isNumericOnly ? '#fde68a' : '#d6cfc0',
                      }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{strength.warning}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                Confirm Vault Passphrase
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Re-enter your passphrase"
                autoComplete="new-password"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(214, 178, 114, 0.35)',
                  color: '#faf6ee',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                Idle Auto-Lock Timeout (wipes key from memory automatically)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[2, 5, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setAutoLockMinutes(mins)}
                    className="py-2 rounded-xl text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        autoLockMinutes === mins
                          ? 'rgba(214, 178, 114, 0.22)'
                          : 'rgba(255, 255, 255, 0.04)',
                      border:
                        autoLockMinutes === mins
                          ? '1px solid rgba(214, 178, 114, 0.7)'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                      color: autoLockMinutes === mins ? '#f5dca4' : '#b7b1a4',
                    }}
                  >
                    {mins} minutes
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs rounded-xl px-3 py-2 bg-rose-500/15 border border-rose-500/40 text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                color: '#12100c',
              }}
            >
              <Lock className="w-4 h-4" />
              {busy ? 'Deriving 256-bit Encryption Keys...' : 'Initialize Encrypted Vault & Generate Recovery Key'}
            </button>
          </motion.form>
        )}

        {/* MODE 2: ONE-TIME RECOVERY KEY REVEAL */}
        {effectiveMode === 'recovery-reveal' && pendingReveal && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div
              className="rounded-xl p-4 text-center space-y-2"
              style={{
                backgroundColor: 'rgba(214, 178, 114, 0.1)',
                border: '1px dashed rgba(214, 178, 114, 0.6)',
              }}
            >
              <p className="text-[11px] uppercase tracking-[0.2em]" style={{ color: '#d6b272' }}>
                24-Character Cryptographic Recovery Key
              </p>
              <p
                className="text-lg sm:text-xl font-bold era-mono tracking-wider select-all break-all"
                style={{ color: '#fff7e6' }}
              >
                {pendingReveal.recoveryKeyDisplay}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleCopyRecovery(pendingReveal.recoveryKeyDisplay)}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  color: '#faf6ee',
                }}
              >
                {copiedRecovery ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRecovery ? 'Copied' : 'Copy Key'}
              </button>
              <button
                type="button"
                onClick={() => downloadRecoverySheet(pendingReveal.recoveryKeyDisplay)}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  color: '#faf6ee',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                Download .txt
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  color: '#faf6ee',
                }}
              >
                <Printer className="w-3.5 h-3.5" />
                Print Sheet
              </button>
            </div>

            <label
              className="flex items-start gap-2.5 rounded-xl p-3 cursor-pointer text-xs leading-relaxed"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#d9d2c3',
              }}
            >
              <input
                type="checkbox"
                checked={acknowledgedRecovery}
                onChange={(e) => setAcknowledgedRecovery(e.target.checked)}
                className="mt-0.5 accent-amber-400"
              />
              <span>
                I have saved this Recovery Key offline. I understand it will never be shown again and that
                lost passphrases cannot be reset without it.
              </span>
            </label>

            <button
              type="button"
              disabled={!acknowledgedRecovery}
              onClick={handleFinishReveal}
              className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-opacity disabled:opacity-40"
              style={{
                background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                color: '#12100c',
              }}
            >
              <Unlock className="w-4 h-4" />
              Enter My Secret Diary
            </button>
          </motion.div>
        )}

        {/* MODE 3: LOCKED VAULT UNLOCK */}
        {effectiveMode === 'unlock' && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleUnlockVault}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                Secret Diary Passphrase
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter your vault passphrase..."
                  autoComplete="current-password"
                  autoFocus
                  className="w-full rounded-xl pl-3.5 pr-10 py-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(214, 178, 114, 0.4)',
                    color: '#faf6ee',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-75 hover:opacity-100"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs rounded-xl px-3 py-2 bg-rose-500/15 border border-rose-500/40 text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                color: '#12100c',
              }}
            >
              <Unlock className="w-4 h-4" />
              {busy ? 'Decrypting Vault Key in Memory...' : 'Unlock Secret Vault'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setPassphrase('');
                  setMode('recover');
                }}
                className="underline underline-offset-4 hover:opacity-100 opacity-80"
                style={{ color: '#e6c88a' }}
              >
                Reset passphrase with Recovery Key
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setPassphrase('');
                  setMode('wipe');
                }}
                className="underline underline-offset-4 hover:opacity-100 opacity-75 text-rose-300"
              >
                Forgot both? Permanently wipe vault
              </button>
            </div>
          </motion.form>
        )}

        {/* MODE 4: RECOVERY KEY PASSPHRASE RESET */}
        {effectiveMode === 'recover' && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleRecoverVault}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                24-Character Recovery Key
              </label>
              <input
                type="text"
                value={recoveryInput}
                onChange={(e) => setRecoveryInput(e.target.value)}
                placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm era-mono uppercase outline-none"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(214, 178, 114, 0.4)',
                  color: '#faf6ee',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                New Vault Passphrase
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter a strong new passphrase"
                autoComplete="new-password"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(214, 178, 114, 0.35)',
                  color: '#faf6ee',
                }}
              />
              {passphrase.length > 0 && strength.warning && (
                <p className="text-[11px] mt-1.5 text-amber-200">{strength.warning}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#e6decb' }}>
                Confirm New Passphrase
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Re-enter your new passphrase"
                autoComplete="new-password"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(214, 178, 114, 0.35)',
                  color: '#faf6ee',
                }}
              />
            </div>

            {error && (
              <p className="text-xs rounded-xl px-3 py-2 bg-rose-500/15 border border-rose-500/40 text-rose-200">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('unlock');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#d9d2c3',
                }}
              >
                Back to Unlock
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                style={{
                  background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                  color: '#12100c',
                }}
              >
                <RefreshCw className="w-4 h-4" />
                {busy ? 'Re-wrapping Vault Master Key...' : 'Reset Passphrase & Keep Entries'}
              </button>
            </div>
          </motion.form>
        )}

        {/* MODE 5: PERMANENT VAULT WIPE */}
        {effectiveMode === 'wipe' && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handlePermanentWipe}
            className="space-y-4"
          >
            <div className="rounded-xl p-4 bg-rose-500/10 border border-rose-500/35 text-xs text-rose-100 space-y-1.5 leading-relaxed">
              <p className="font-bold flex items-center gap-1.5 text-rose-200">
                <AlertTriangle className="w-4 h-4" />
                Irreversible Cryptographic Erasure
              </p>
              <p>
                This permanently deletes every encrypted entry in Firestore, every encrypted photo,
                voice recording, and video in Firebase Storage, and your vault header. There is no undo.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 text-rose-200">
                Type <span className="era-mono font-bold">WIPE DIARY</span> to confirm
              </label>
              <input
                type="text"
                value={wipeConfirmText}
                onChange={(e) => setWipeConfirmText(e.target.value)}
                placeholder="WIPE DIARY"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm era-mono outline-none"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(244, 63, 94, 0.45)',
                  color: '#faf6ee',
                }}
              />
            </div>

            {error && (
              <p className="text-xs rounded-xl px-3 py-2 bg-rose-500/15 border border-rose-500/40 text-rose-200">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setWipeConfirmText('');
                  setMode('unlock');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#d9d2c3',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || wipeConfirmText.trim() !== 'WIPE DIARY'}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
                {busy ? 'Wiping Encrypted Entries & Media...' : 'Permanently Wipe Secret Diary'}
              </button>
            </div>
          </motion.form>
        )}
      </div>
    </div>
  );
};
