import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookLock,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MousePointer2,
  Palette,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { formatAuthError, useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useNotifications } from '../hooks/useNotifications';
import { CompanionAvatar } from './CompanionAvatar';
import { PWAInstallCard } from './PWAInstallControls';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import { NOTIFICATION_TYPES } from '../services/notificationTemplates';
import {
  buildUserDataCsv,
  detectTimezone,
  exportAllUserDataBundle,
  uploadUserAvatar,
} from '../services/userService';
import {
  changePassphraseWithCurrent,
  evaluatePassphraseStrength,
  regenerateRecoveryKeyWithPassphrase,
} from '../services/diaryCrypto';
import {
  getCachedDiaryVaultConfig,
  getDiaryVaultConfig,
  hasCachedDiaryVaultConfig,
  permanentlyWipeEntireDiaryVault,
  updateDiaryVaultConfig,
} from '../services/diaryVaultService';
import {
  clearByokGeminiKey,
  getEnvGeminiKey,
  getStoredByokGeminiKey,
  saveByokGeminiKey,
  testGeminiConnection,
} from '../services/geminiService';
import type { CompanionTone, DiaryVaultConfig, WorkspaceView } from '../types';

export type SettingsTab =
  | 'profile'
  | 'account'
  | 'universe'
  | 'notifications'
  | 'privacy'
  | 'diary'
  | 'data';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];
const LANGUAGES = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Portuguese',
  'Korean',
];
const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC',
];
const LIFE_AREAS = [
  'Academics & Learning',
  'Career & Projects',
  'Health & Fitness',
  'Finances & Budget',
  'Daily Habits',
  'Creativity',
  'Relationships',
  'Mindfulness & Rest',
];
const COMPANION_TONES: Array<{ id: CompanionTone; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced', desc: 'Warm, structured, and steady guidance.' },
  { id: 'encouraging', label: 'Encouraging', desc: 'Uplifting praise and gentle nudges.' },
  { id: 'direct', label: 'Direct & Crisp', desc: 'Concise action steps with zero fluff.' },
  { id: 'playful', label: 'Playful', desc: 'Extra in-universe charm and wit.' },
];

interface SettingsAndPrivacyViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate: (view: WorkspaceView) => void;
  initialTab?: SettingsTab;
}

export const SettingsAndPrivacyView: React.FC<SettingsAndPrivacyViewProps> = ({
  cardClass,
  buttonClass,
  onNavigate,
  initialTab,
}) => {
  const {
    user,
    profile,
    logout,
    saveProfileChanges,
    switchUniverseAndPersist,
    updateThemeTogglesAndPersist,
    sendPasswordReset,
    updateAccountEmail,
    updateAccountPassword,
    deleteAccount,
  } = useAuth();

  const {
    theme,
    companion,
    customCursorEnabled,
    chiptuneAudioEnabled,
    sfxEnabled,
    ambient3dEnabled,
    playThemeTapSound,
    notify,
  } = useTheme();

  const {
    permission,
    preferences,
    devices,
    enablePushNotifications,
    toggleMasterNotifications,
    toggleClassReminder5Min,
    toggleNotificationType,
    removeDevice,
  } = useNotifications();

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'profile');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // --- BYOK Gemini API Key state (stored strictly in browser localStorage) ---
  const [byokInput, setByokInput] = useState<string>(() => getStoredByokGeminiKey());
  const [hasSavedByokKey, setHasSavedByokKey] = useState<boolean>(() =>
    Boolean(getStoredByokGeminiKey())
  );
  const [showByokKey, setShowByokKey] = useState(false);
  const [testingByok, setTestingByok] = useState(false);
  const [byokStatus, setByokStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const hasEnvFallbackKey = Boolean(getEnvGeminiKey());

  // --- Tab 1: Profile & Localization ---
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [birthday, setBirthday] = useState(profile?.birthday || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || user?.photoURL || '');
  const [timezone, setTimezone] = useState(profile?.timezone || detectTimezone());
  const [language, setLanguage] = useState(profile?.language || 'English');
  const [attendanceTarget, setAttendanceTarget] = useState(profile?.attendanceTarget ?? 75);
  const [monthlyBudget, setMonthlyBudget] = useState(profile?.monthlyBudget ?? 1000);
  const [currency, setCurrency] = useState(profile?.currency || 'INR');
  const [lifeAreas, setLifeAreas] = useState<string[]>(profile?.lifeAreas || []);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // --- Tab 2: Account Management (Email / Password) ---
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountMsg, setAccountMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // --- Tab 4: Push button busy ---
  const [busyPush, setBusyPush] = useState(false);

  // --- Tab 6: Diary Security ---
  const [vaultConfig, setVaultConfig] = useState<DiaryVaultConfig | null>(null);
  const [loadingVault, setLoadingVault] = useState(false);
  const [diaryCurPass, setDiaryCurPass] = useState('');
  const [diaryNewPass, setDiaryNewPass] = useState('');
  const [diaryConfirmPass, setDiaryConfirmPass] = useState('');
  const [regenPass, setRegenPass] = useState('');
  const [rotatedRecoveryKey, setRotatedRecoveryKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [diaryWipeText, setDiaryWipeText] = useState('');
  const [diaryBusy, setDiaryBusy] = useState(false);
  const [diaryErr, setDiaryErr] = useState('');

  // --- Tab 7: Export & Double-Confirmed Account Deletion ---
  const [exportBusy, setExportBusy] = useState<'json' | 'csv' | null>(null);
  const [deleteStep1Checked, setDeleteStep1Checked] = useState(false);
  const [deleteStep2Text, setDeleteStep2Text] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setBirthday(profile.birthday || '');
    setPhotoURL(profile.photoURL || user?.photoURL || '');
    setTimezone(profile.timezone || detectTimezone());
    setLanguage(profile.language || 'English');
    setAttendanceTarget(profile.attendanceTarget ?? 75);
    setMonthlyBudget(profile.monthlyBudget ?? 1000);
    setCurrency(profile.currency || 'INR');
    setLifeAreas(profile.lifeAreas || []);
  }, [profile, user?.photoURL]);

  const uid = user?.uid ?? null;
  useEffect(() => {
    if (activeTab !== 'diary' || !uid) return;
    let active = true;
    const isCached = hasCachedDiaryVaultConfig(uid);
    if (isCached) {
      setVaultConfig(getCachedDiaryVaultConfig(uid));
      setLoadingVault(false);
    } else {
      setLoadingVault(true);
    }
    getDiaryVaultConfig(uid)
      .then((cfg) => {
        if (active) setVaultConfig(cfg);
      })
      .catch(() => {
        if (active && !isCached) setVaultConfig(null);
      })
      .finally(() => {
        if (active) setLoadingVault(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, uid]);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  // Handlers
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadUserAvatar(user.uid, file);
      setPhotoURL(url);
      await saveProfileChanges({ photoURL: url });
    } catch (err) {
      notify(
        'Avatar Upload Failed',
        err instanceof Error ? err.message : 'Unable to upload avatar.',
        'danger'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfileChanges({
        displayName: displayName.trim() || 'Explorer',
        birthday: birthday.trim(),
        photoURL: photoURL.trim(),
        timezone: timezone.trim() || detectTimezone(),
        language,
        attendanceTarget,
        monthlyBudget,
        currency,
        lifeAreas,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMsg(null);
    setAccountBusy(true);
    try {
      await updateAccountEmail(newEmail, emailCurrentPassword || undefined);
      setNewEmail('');
      setEmailCurrentPassword('');
      setAccountMsg({
        type: 'ok',
        text: 'Verification link sent to your new email address. Click it to finalize the update.',
      });
    } catch (err) {
      setAccountMsg({ type: 'err', text: formatAuthError(err) });
    } finally {
      setAccountBusy(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMsg(null);
    if (newPassword.length < 6) {
      setAccountMsg({ type: 'err', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAccountMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setAccountBusy(true);
    try {
      await updateAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setAccountMsg({ type: 'ok', text: 'Account password updated successfully.' });
    } catch (err) {
      setAccountMsg({ type: 'err', text: formatAuthError(err) });
    } finally {
      setAccountBusy(false);
    }
  };

  const handleChangeDiaryPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vaultConfig) return;
    setDiaryErr('');
    if (diaryNewPass.length < 6) {
      setDiaryErr('New vault passphrase must be at least 6 characters.');
      return;
    }
    if (diaryNewPass !== diaryConfirmPass) {
      setDiaryErr('New vault passphrases do not match.');
      return;
    }
    setDiaryBusy(true);
    try {
      const res = await changePassphraseWithCurrent(vaultConfig, diaryCurPass, diaryNewPass);
      await updateDiaryVaultConfig(user.uid, res.headerUpdates);
      setVaultConfig({ ...vaultConfig, ...res.headerUpdates });
      setDiaryCurPass('');
      setDiaryNewPass('');
      setDiaryConfirmPass('');
      notify('Vault Passphrase Changed', 'Your Secret Diary encryption key was re-wrapped safely.', 'success');
    } catch (err) {
      setDiaryErr(err instanceof Error ? err.message : 'Unable to change vault passphrase.');
    } finally {
      setDiaryBusy(false);
    }
  };

  const handleRegenerateRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vaultConfig) return;
    setDiaryErr('');
    setDiaryBusy(true);
    try {
      const res = await regenerateRecoveryKeyWithPassphrase(vaultConfig, regenPass);
      await updateDiaryVaultConfig(user.uid, res.headerUpdates);
      setVaultConfig({ ...vaultConfig, ...res.headerUpdates });
      setRotatedRecoveryKey(res.newRecoveryKeyDisplay);
      setRegenPass('');
      notify(
        'New Recovery Key Issued',
        'Your old Recovery Key is invalidated. Save the new key offline immediately.',
        'success'
      );
    } catch (err) {
      setDiaryErr(err instanceof Error ? err.message : 'Could not regenerate recovery key.');
    } finally {
      setDiaryBusy(false);
    }
  };

  const downloadRecoveryKeyTxt = (keyText: string) => {
    const content = [
      'MY ERA — SECRET DIARY REGENERATED RECOVERY KEY',
      '==============================================',
      `Generated: ${new Date().toISOString()}`,
      '',
      `RECOVERY KEY: ${keyText}`,
      '',
      'Store this file offline in a safe place. Previous recovery keys are no longer valid.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-era-secret-diary-recovery-key.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleClearDiaryVault = async () => {
    if (!user || diaryWipeText.trim() !== 'WIPE DIARY') return;
    setDiaryErr('');
    setDiaryBusy(true);
    try {
      await permanentlyWipeEntireDiaryVault(user.uid);
      setVaultConfig(null);
      setDiaryWipeText('');
      setRotatedRecoveryKey('');
      notify(
        'Secret Diary Vault Cleared',
        'All encrypted diary entries, media blobs, and vault headers were permanently erased.',
        'warning'
      );
    } catch (err) {
      setDiaryErr(err instanceof Error ? err.message : 'Could not clear diary vault.');
    } finally {
      setDiaryBusy(false);
    }
  };

  const handleExportData = async (format: 'json' | 'csv') => {
    if (!user) return;
    setExportBusy(format);
    try {
      const bundle = await exportAllUserDataBundle(user.uid);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const content =
        format === 'json' ? JSON.stringify(bundle, null, 2) : buildUserDataCsv(bundle);
      const mime = format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-era-export-${dateStamp}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(
        `${format.toUpperCase()} Export Downloaded`,
        'Your personal archive was exported cleanly (Secret Diary stays ciphertext).',
        'success'
      );
    } catch (err) {
      notify(
        'Export Failed',
        err instanceof Error ? err.message : 'Unable to export user data.',
        'danger'
      );
    } finally {
      setExportBusy(null);
    }
  };

  const handlePermanentAccountDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteErr('');
    if (!deleteStep1Checked || deleteStep2Text.trim() !== 'DELETE MY ERA') {
      setDeleteErr('Complete both confirmations to delete your account.');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteAccount();
    } catch (err) {
      setDeleteErr(formatAuthError(err));
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSaveByokKey = (e: React.FormEvent) => {
    e.preventDefault();
    playThemeTapSound();
    const cleaned = byokInput.trim();
    if (!cleaned) {
      setByokStatus({ ok: false, text: 'Paste your Gemini API key before saving.' });
      return;
    }
    saveByokGeminiKey(cleaned);
    setHasSavedByokKey(true);
    setByokStatus({
      ok: true,
      text: 'Saved locally in your browser. Click "Test Connection" to verify.',
    });
    notify('Gemini API Key Saved', 'Stored privately in this browser only.', 'success');
  };

  const handleTestByokKey = async () => {
    playThemeTapSound();
    const keyToTest = byokInput.trim() || getStoredByokGeminiKey();
    if (!keyToTest) {
      setByokStatus({ ok: false, text: 'Enter a Gemini API key first to test the connection.' });
      return;
    }
    setTestingByok(true);
    setByokStatus(null);
    try {
      const res = await testGeminiConnection(keyToTest);
      setByokStatus({ ok: res.ok, text: res.message });
      if (res.ok) {
        saveByokGeminiKey(keyToTest);
        setHasSavedByokKey(true);
        notify('Gemini Connected', res.message, 'success');
      } else {
        notify('Connection Failed', res.message, 'warning');
      }
    } finally {
      setTestingByok(false);
    }
  };

  const handleRemoveByokKey = () => {
    playThemeTapSound();
    clearByokGeminiKey();
    setByokInput('');
    setHasSavedByokKey(false);
    setByokStatus({ ok: true, text: 'Personal Gemini API key removed from this browser.' });
    notify('Gemini API Key Removed', 'Cleared from local browser storage.', 'info');
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'Profile & Locale', icon: UserIcon },
    { id: 'account', label: 'Account & Sign-In', icon: KeyRound },
    { id: 'universe', label: 'AI Companion & API Key', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'privacy', label: 'Privacy & Banking', icon: Shield },
    { id: 'diary', label: 'Diary Vault Security', icon: BookLock },
    { id: 'data', label: 'PWA, Export & Delete', icon: Download },
  ];

  const diaryPassStrength = evaluatePassphraseStrength(diaryNewPass);

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold era-display">
          Settings &amp; Privacy Control Center
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
          Manage your profile, security, 10-universe studio, AI companion voice, push reminders,
          Secret Diary vault keys, PWA installation, and complete data portability.
        </p>
      </div>

      {/* Section Tabs */}
      <div
        className="flex flex-wrap gap-1.5 p-1.5"
        style={{
          backgroundColor: 'var(--era-surface)',
          border: '1px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setActiveTab(t.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: PROFILE & LOCALIZATION ================= */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className={`p-6 space-y-5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          {/* Avatar Editor */}
          <div
            className="flex flex-wrap items-center gap-4 pb-4 border-b"
            style={{ borderColor: 'var(--era-border)' }}
          >
            {photoURL && /^https?:\/\//i.test(photoURL) ? (
              <img
                src={photoURL}
                alt={displayName || 'Profile avatar'}
                className="w-16 h-16 rounded-2xl object-cover border"
                style={{ borderColor: 'var(--era-border-strong)' }}
              />
            ) : (
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold era-display"
                style={{
                  backgroundColor: 'var(--era-accent-soft)',
                  color: 'var(--era-accent)',
                  border: '1px solid var(--era-accent)',
                }}
              >
                {(displayName || user?.email || 'E').charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-2 flex-1 min-w-[200px]">
              <p className="text-xs font-bold">Profile Avatar</p>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingAvatar ? 'Uploading...' : 'Upload Photo (max 2 MB)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingAvatar}
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => setPhotoURL('')}
                    className="px-2.5 py-1.5 text-xs font-semibold"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Remove Avatar
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="set-name" className="block text-xs font-semibold">
                Display Name
              </label>
              <input
                id="set-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-bday" className="block text-xs font-semibold">
                Birthday
              </label>
              <input
                id="set-bday"
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="set-tz" className="text-xs font-semibold flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> Timezone
                </label>
                <button
                  type="button"
                  onClick={() => setTimezone(detectTimezone())}
                  className="text-[11px] font-semibold hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Auto-detect
                </button>
              </div>
              <select
                id="set-tz"
                value={COMMON_TIMEZONES.includes(timezone) ? timezone : 'CUSTOM'}
                onChange={(e) => {
                  if (e.target.value !== 'CUSTOM') setTimezone(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
                {!COMMON_TIMEZONES.includes(timezone) && (
                  <option value="CUSTOM">{timezone} (Detected / Custom)</option>
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-lang" className="block text-xs font-semibold">
                Preferred Language
              </label>
              <select
                id="set-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-att" className="block text-xs font-semibold">
                Attendance Target ({attendanceTarget}%)
              </label>
              <input
                id="set-att"
                type="range"
                min={50}
                max={100}
                value={attendanceTarget}
                onChange={(e) => setAttendanceTarget(Number(e.target.value))}
                className="w-full mt-2"
                style={{ accentColor: 'var(--era-accent)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-budget" className="block text-xs font-semibold">
                Monthly Budget &amp; Currency
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-3 py-2 text-sm font-semibold outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  id="set-budget"
                  type="number"
                  min={0}
                  max={100000000}
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(Math.max(0, Number(e.target.value)))}
                  className="flex-1 px-3 py-2 text-sm era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
            <p className="text-xs font-semibold">Active Life Areas</p>
            <div className="flex flex-wrap gap-2">
              {LIFE_AREAS.map((area) => {
                const active = lifeAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() =>
                      setLifeAreas((prev) =>
                        prev.includes(area)
                          ? prev.filter((a) => a !== area)
                          : [...prev, area].slice(0, 12)
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                      color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className={`px-5 py-2.5 text-xs font-bold disabled:opacity-60 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {savingProfile ? 'Saving Profile...' : 'Save Profile & Locale'}
            </button>
          </div>
        </form>
      )}

      {/* ================= TAB 2: ACCOUNT & SIGN-IN ================= */}
      {activeTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Email Update */}
          <form
            onSubmit={handleUpdateEmail}
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div>
              <h2 className="text-base font-bold era-display flex items-center gap-2">
                <Mail className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Update Account Email
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                Current email: <span className="era-mono font-semibold">{user?.email || profile?.email}</span>
              </p>
            </div>

            <div className="space-y-2.5">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="New email address"
                className="w-full px-3.5 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              {hasPasswordProvider && (
                <input
                  type="password"
                  value={emailCurrentPassword}
                  onChange={(e) => setEmailCurrentPassword(e.target.value)}
                  placeholder="Current password (for security confirmation)"
                  autoComplete="current-password"
                  className="w-full px-3.5 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              )}
            </div>

            <button
              type="submit"
              disabled={accountBusy || !newEmail.trim()}
              className={`px-4 py-2 text-xs font-bold disabled:opacity-50 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              Send Verification &amp; Update Email
            </button>
          </form>

          {/* Password Update & Session Controls */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display flex items-center gap-2">
              <KeyRound className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Password &amp; Session
            </h2>

            {hasPasswordProvider ? (
              <form onSubmit={handleUpdatePassword} className="space-y-2.5">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  autoComplete="current-password"
                  className="w-full px-3.5 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (6+ characters)"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <input
                  type="password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={accountBusy}
                  className={`px-4 py-2 text-xs font-bold disabled:opacity-50 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Update Password
                </button>
              </form>
            ) : (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                You signed in with Google. Your password and 2-Step Verification are managed
                directly by your Google Account, or you can request a password reset email below.
              </p>
            )}

            <div
              className="flex flex-wrap items-center gap-2.5 pt-3 border-t"
              style={{ borderColor: 'var(--era-border)' }}
            >
              {user?.email && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await sendPasswordReset(user.email!);
                      notify('Reset Link Sent', `Sent password reset email to ${user.email}.`, 'success');
                    } catch (err) {
                      notify('Reset Failed', formatAuthError(err), 'danger');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Send Password Reset Email
                </button>
              )}

              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {accountMsg && (
            <div
              className="lg:col-span-2 p-3 text-xs font-semibold"
              style={{
                backgroundColor:
                  accountMsg.type === 'ok'
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(239, 68, 68, 0.14)',
                color: accountMsg.type === 'ok' ? 'var(--era-success)' : 'var(--era-danger)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              {accountMsg.text}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: UNIVERSES & AI COMPANION + BYOK GEMINI KEY ================= */}
      {activeTab === 'universe' && (
        <div className="space-y-5">
          {/* BYOK Gemini API Key Card */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--era-accent-soft)',
                    color: 'var(--era-accent)',
                  }}
                >
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold era-display">
                    Connect Your Own Gemini API Key
                  </h2>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    Power {companion.name}, AI timetable parsing, and Weekly Digest reflections directly
                    from your browser with your own free Google AI Studio key.
                  </p>
                </div>
              </div>

              <span
                className="text-[11px] font-bold px-2.5 py-1 rounded-md shrink-0"
                style={{
                  backgroundColor: hasSavedByokKey
                    ? 'rgba(16, 185, 129, 0.16)'
                    : hasEnvFallbackKey
                      ? 'var(--era-accent-soft)'
                      : 'var(--era-surface-alt)',
                  color: hasSavedByokKey
                    ? 'var(--era-success)'
                    : hasEnvFallbackKey
                      ? 'var(--era-accent)'
                      : 'var(--era-text-muted)',
                  border: '1px solid var(--era-border)',
                }}
              >
                {hasSavedByokKey
                  ? 'Personal Key Active'
                  : hasEnvFallbackKey
                    ? 'Default App Key Active'
                    : 'Using Server / Not Set'}
              </span>
            </div>

            <form onSubmit={handleSaveByokKey} className="space-y-3">
              <div className="relative">
                <input
                  type={showByokKey ? 'text' : 'password'}
                  value={byokInput}
                  onChange={(e) => setByokInput(e.target.value)}
                  placeholder="AIzaSy... (paste your Gemini API key)"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowByokKey((s) => !s)}
                  aria-label={showByokKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  {showByokKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Key
                </button>

                <button
                  type="button"
                  disabled={testingByok}
                  onClick={() => void handleTestByokKey()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {testingByok ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                  )}
                  {testingByok ? 'Testing...' : 'Test Connection'}
                </button>

                {hasSavedByokKey && (
                  <button
                    type="button"
                    onClick={handleRemoveByokKey}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.12)',
                      color: 'var(--era-danger)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Key
                  </button>
                )}

                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Get a free API key at Google AI Studio
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {byokStatus && (
                <div
                  className="p-2.5 text-xs font-semibold flex items-center gap-2"
                  style={{
                    backgroundColor: byokStatus.ok
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(239, 68, 68, 0.14)',
                    color: byokStatus.ok ? 'var(--era-success)' : 'var(--era-danger)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  {byokStatus.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{byokStatus.text}</span>
                </div>
              )}

              <p className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--era-text-muted)' }}>
                <Lock className="w-3.5 h-3.5 shrink-0" />
                Stored strictly in your browser&apos;s local storage — never uploaded to Firestore or
                shared with any other account.
              </p>
            </form>
          </div>

          {/* AI Companion Archetype, Voice & Tone */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CompanionAvatar companionId={companion.id} size={44} />
                <div>
                  <h2 className="text-base font-bold era-display">
                    AI Companion · {companion.name}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                    {companion.role} in {theme.name}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void saveProfileChanges({
                      companionVoiceEnabled: !(profile?.companionVoiceEnabled ?? true),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor:
                      (profile?.companionVoiceEnabled ?? true)
                        ? 'var(--era-accent-soft)'
                        : 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Voice &amp; Audio Hints: {(profile?.companionVoiceEnabled ?? true) ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      customCursorEnabled: !customCursorEnabled,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                  Custom Cursor: {customCursorEnabled ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      sfxEnabled: !sfxEnabled,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: sfxEnabled
                      ? 'var(--era-accent-soft)'
                      : 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Sound Effects: {sfxEnabled ? 'On' : 'Muted'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updateThemeTogglesAndPersist({
                      ambient3dEnabled: !ambient3dEnabled,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: ambient3dEnabled
                      ? 'var(--era-accent-soft)'
                      : 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: chiptuneAudioEnabled
                        ? 'var(--era-accent-soft)'
                        : 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Chiptune SFX: {chiptuneAudioEnabled ? 'On' : 'Off'}
                  </button>
                )}
              </div>
            </div>

            {/* Companion Archetype Selector */}
            {theme.companions.length > 1 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold">Select Companion Archetype ({theme.name})</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {theme.companions.map((c) => {
                    const selected = c.id === companion.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => void switchUniverseAndPersist(theme.id, c.id)}
                        className="p-3 text-left flex items-center gap-2.5"
                        style={{
                          backgroundColor: selected
                            ? 'var(--era-accent-soft)'
                            : 'var(--era-surface-alt)',
                          border: selected
                            ? '2px solid var(--era-accent)'
                            : '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <CompanionAvatar companionId={c.id} size={34} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{c.name}</p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                            {c.role}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Companion Tone Selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold">Companion Coaching Tone</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {COMPANION_TONES.map((tone) => {
                  const active = (profile?.companionTone || 'balanced') === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => void saveProfileChanges({ companionTone: tone.id })}
                      className="p-3 text-left space-y-0.5"
                      style={{
                        backgroundColor: active
                          ? 'var(--era-accent-soft)'
                          : 'var(--era-surface-alt)',
                        border: active
                          ? '2px solid var(--era-accent)'
                          : '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      <p className="text-xs font-bold">{tone.label}</p>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {tone.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 10 Living Universes Instant Switcher (Zero Data Loss) */}
          <div
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div>
              <h2 className="text-base font-bold era-display">Switch Active Universe (10 Themes)</h2>
              <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                Switch seamlessly between all 10 worlds with zero data loss across your tasks,
                money, timetable, diary, and notifications.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {UNIVERSE_LIST.map((u) => {
                const active = u.id === theme.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      void switchUniverseAndPersist(u.id, u.defaultCompanionId);
                    }}
                    className="p-2.5 text-left space-y-2 transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: active ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                      border: active
                        ? '2px solid var(--era-accent)'
                        : '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <div
                      className="h-10 rounded-md flex items-center px-2"
                      style={{ background: u.previewGradient }}
                    >
                      <CompanionAvatar companionId={u.companions[0].id} size={26} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{u.name}</p>
                      <p className="text-[10px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                        {active ? 'Active World' : 'Tap to switch'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 4: NOTIFICATIONS PREFERENCES ================= */}
      {activeTab === 'notifications' && (
        <div
          className={`p-5 space-y-5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--era-border)' }}>
            <div>
              <h2 className="text-base font-bold era-display">Notification Preferences</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
                Master control + individual toggles for all 10 reminder categories. Browser push
                permission is only requested when you click Enable Push.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer px-3 py-2"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <input
                  type="checkbox"
                  checked={preferences.masterEnabled}
                  onChange={(e) => void toggleMasterNotifications(e.target.checked)}
                  style={{ accentColor: 'var(--era-accent)' }}
                />
                Master Reminders: {preferences.masterEnabled ? 'Enabled' : 'Paused'}
              </label>

              {permission !== 'denied' && permission !== 'unsupported' && (
                <button
                  type="button"
                  disabled={busyPush}
                  onClick={async () => {
                    setBusyPush(true);
                    try {
                      await enablePushNotifications();
                    } finally {
                      setBusyPush(false);
                    }
                  }}
                  className={`px-3.5 py-2 text-xs font-bold ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {busyPush
                    ? 'Registering...'
                    : permission === 'granted'
                      ? 'Push Active (Refresh Token)'
                      : 'Enable Browser Push'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Open Notification History
              </button>
            </div>
          </div>

          <label
            className="flex items-start justify-between gap-3 p-3.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--era-accent-soft)',
              border: '1px solid var(--era-accent)',
              borderRadius: 'var(--era-radius-input)',
            }}
          >
            <div>
              <p className="text-xs font-bold">Remind me 5 min before each class</p>
              <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                Automatically triggers a pre-class notification (“Class in 5 min: Subject”) for every scheduled class in your timetable.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.classReminder5Min !== false}
              disabled={!preferences.masterEnabled}
              onChange={(e) => void toggleClassReminder5Min(e.target.checked)}
              className="mt-1 shrink-0"
              style={{ accentColor: 'var(--era-accent)' }}
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {NOTIFICATION_TYPES.map((item) => (
              <label
                key={item.type}
                className="flex items-start justify-between gap-3 p-3 cursor-pointer"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div>
                  <p className="text-xs font-bold">{item.label}</p>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    {item.description}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.types[item.type]}
                  disabled={!preferences.masterEnabled}
                  onChange={(e) => void toggleNotificationType(item.type, e.target.checked)}
                  className="mt-1 shrink-0"
                  style={{ accentColor: 'var(--era-accent)' }}
                />
              </label>
            ))}
          </div>

          {devices.length > 0 && (
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--era-border)' }}>
              <p className="text-xs font-bold">Registered Push Devices ({devices.length})</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {devices.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <span className="truncate font-semibold">{d.deviceLabel}</span>
                    <button
                      type="button"
                      onClick={() => void removeDevice(d.id)}
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--era-danger)' }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 5: PRIVACY, SERVICES & BANKING ================= */}
      {activeTab === 'privacy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Privacy & Connected Services */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Privacy &amp; Connected Services
            </h2>

            <label
              className="flex items-start justify-between gap-3 p-3.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div>
                <p className="text-xs font-bold">Share Non-Private Workspace Summary with AI Companion</p>
                <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--era-text-muted)' }}>
                  Allows your Coach to see active tasks, attendance %, habits, and budget totals.
                  Secret Diary and Private Cycle Tracker are ALWAYS excluded.
                </p>
              </div>
              <input
                type="checkbox"
                checked={profile?.privacyAiContextEnabled ?? true}
                onChange={(e) =>
                  void saveProfileChanges({ privacyAiContextEnabled: e.target.checked })
                }
                className="mt-1 shrink-0"
                style={{ accentColor: 'var(--era-accent)' }}
              />
            </label>

            <div className="space-y-2 text-xs">
              <p className="font-bold">Active Services Overview</p>
              {[
                {
                  name: 'Firebase Authentication & Firestore',
                  status: `Isolated under users/${user?.uid.slice(0, 8)}…`,
                },
                {
                  name: 'My Secret Diary Encryption',
                  status: 'Client-side PBKDF2-SHA-256 + AES-GCM (AI Isolated)',
                },
                {
                  name: 'Wellness Private Cycle Tracker',
                  status: 'Strictly excluded from AI prompts & summaries',
                },
                {
                  name: 'AI Companion Proxy',
                  status: 'Server-side authenticated API (keys never in browser)',
                },
                {
                  name: 'Firebase Cloud Messaging (FCM)',
                  status: permission === 'granted' ? 'Push Active' : 'Opt-in Disabled',
                },
              ].map((svc) => (
                <div
                  key={svc.name}
                  className="p-2.5 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <span className="font-semibold">{svc.name}</span>
                  <span className="text-[11px] text-right" style={{ color: 'var(--era-text-muted)' }}>
                    {svc.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Bank Connection Management */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display flex items-center gap-2">
              <Building2 className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Bank Connection Management
            </h2>

            <div
              className="p-3.5 space-y-2 text-xs"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                border: '1px solid var(--era-accent)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">100% Manual Finance Mode</span>
                <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--era-success)' }}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Active
                </span>
              </div>
              <p className="leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                MY MONEY currently runs in zero-credential Manual Finance Mode. Every transaction,
                monthly budget, savings goal, and recurring bill is entered and controlled directly
                by you.
              </p>
            </div>

            <div
              className="p-3.5 space-y-1.5 text-xs"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">India Account Aggregator (RBI-Regulated)</span>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Coming Soon
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--era-text-muted)' }}>
                Auto-sync via licensed Account Aggregators is cleanly isolated and disabled until
                approved FIU provider credentials are configured. MY ERA never asks for bank
                passwords, UPI PINs, or OTPs.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('money')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Compass className="w-3.5 h-3.5" />
              Open My Money Workspace
            </button>
          </div>
        </div>
      )}

      {/* ================= TAB 6: DIARY VAULT SECURITY ================= */}
      {activeTab === 'diary' && (
        <div className="space-y-5">
          {loadingVault ? (
            <div className={`p-8 text-center text-xs ${cardClass}`} style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}>
              Checking Secret Diary vault status...
            </div>
          ) : !vaultConfig ? (
            <div
              className={`p-6 space-y-3 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <h2 className="text-base font-bold era-display flex items-center gap-2">
                <Lock className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Secret Diary Vault Not Yet Initialized
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                Set up your dedicated encryption passphrase and one-time Recovery Key inside My
                Secret Diary first.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('diary')}
                className={`px-4 py-2 text-xs font-bold ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Open My Secret Diary Setup
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Change Passphrase */}
              <form
                onSubmit={handleChangeDiaryPassphrase}
                className={`p-5 space-y-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <h2 className="text-base font-bold era-display flex items-center gap-2">
                  <KeyRound className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                  Change Diary Vault Passphrase
                </h2>
                <input
                  type="password"
                  required
                  value={diaryCurPass}
                  onChange={(e) => setDiaryCurPass(e.target.value)}
                  placeholder="Current vault passphrase"
                  autoComplete="current-password"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <input
                  type="password"
                  required
                  value={diaryNewPass}
                  onChange={(e) => setDiaryNewPass(e.target.value)}
                  placeholder="New passphrase (10+ mixed characters recommended)"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                {diaryNewPass.length > 0 && diaryPassStrength.warning && (
                  <p className="text-[11px]" style={{ color: 'var(--era-warning)' }}>
                    {diaryPassStrength.warning}
                  </p>
                )}
                <input
                  type="password"
                  required
                  value={diaryConfirmPass}
                  onChange={(e) => setDiaryConfirmPass(e.target.value)}
                  placeholder="Confirm new passphrase"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={diaryBusy}
                  className={`px-4 py-2 text-xs font-bold disabled:opacity-50 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Update Vault Passphrase
                </button>
              </form>

              {/* Regenerate Recovery Key */}
              <form
                onSubmit={handleRegenerateRecoveryKey}
                className={`p-5 space-y-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <h2 className="text-base font-bold era-display flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                  Regenerate Recovery Key
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  Verify your current vault passphrase to issue a fresh 24-character Recovery Key
                  and invalidate any previous key without losing your entries.
                </p>
                <input
                  type="password"
                  required
                  value={regenPass}
                  onChange={(e) => setRegenPass(e.target.value)}
                  placeholder="Enter current vault passphrase"
                  autoComplete="current-password"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={diaryBusy || !regenPass}
                  className={`px-4 py-2 text-xs font-bold disabled:opacity-50 ${buttonClass}`}
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Generate Fresh Recovery Key
                </button>

                {rotatedRecoveryKey && (
                  <div
                    className="p-3 space-y-2"
                    style={{
                      backgroundColor: 'var(--era-accent-soft)',
                      border: '1px dashed var(--era-accent)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <p className="text-[11px] font-bold">New One-Time Recovery Key:</p>
                    <p className="text-xs sm:text-sm font-bold era-mono break-all select-all">
                      {rotatedRecoveryKey}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(rotatedRecoveryKey);
                          setCopiedKey(true);
                          window.setTimeout(() => setCopiedKey(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedKey ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadRecoveryKeyTxt(rotatedRecoveryKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <Download className="w-3 h-3" />
                        Download .txt
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {diaryErr && (
                <p
                  className="lg:col-span-2 p-3 text-xs font-semibold"
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                    color: 'var(--era-danger)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  {diaryErr}
                </p>
              )}

              {/* Clear / Permanently Wipe Diary Vault */}
              <div
                className={`lg:col-span-2 p-5 space-y-3 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: '1px solid var(--era-danger)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--era-danger)' }}>
                  <ShieldAlert className="w-4 h-4" />
                  Clear Secret Diary Vault Permanently
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  Permanently deletes all encrypted diary entries in Firestore, all encrypted photos,
                  voice notes, and videos in Firebase Storage, and your vault header. Type{' '}
                  <span className="era-mono font-bold">WIPE DIARY</span> to confirm.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={diaryWipeText}
                    onChange={(e) => setDiaryWipeText(e.target.value)}
                    placeholder="WIPE DIARY"
                    className="px-3 py-2 text-xs era-mono outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-danger)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={diaryBusy || diaryWipeText.trim() !== 'WIPE DIARY'}
                    onClick={handleClearDiaryVault}
                    className="px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--era-danger)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Permanently Clear Vault
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 7: PWA INSTALL, 1-CLICK DATA EXPORT & ACCOUNT DELETION ================= */}
      {activeTab === 'data' && (
        <div className="space-y-5">
          {/* PWA Install Card */}
          <PWAInstallCard cardClass={cardClass} buttonClass={buttonClass} />

          {/* 1-Click Data Export (JSON / CSV) */}
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div>
              <h2 className="text-base font-bold era-display flex items-center gap-2">
                <Download className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                1-Click Data Export
              </h2>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                Download a portable copy of your MY ERA profile, tasks, habits, goals, timetable,
                medications, transactions, budgets, projects, memories, and notifications. Secret
                Diary entries remain AES-GCM encrypted ciphertext in JSON exports.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => void handleExportData('json')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold disabled:opacity-50 ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <FileJson className="w-4 h-4" />
                {exportBusy === 'json' ? 'Preparing JSON...' : 'Download Full Archive (.json)'}
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => void handleExportData('csv')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportBusy === 'csv' ? 'Preparing CSV...' : 'Download Spreadsheet Summary (.csv)'}
              </button>
            </div>
          </div>

          {/* Permanent Account Deletion (Double Confirmation) */}
          <form
            onSubmit={handlePermanentAccountDelete}
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-danger)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--era-danger)' }} />
              <div>
                <h2 className="text-base font-bold era-display" style={{ color: 'var(--era-danger)' }}>
                  Permanently Delete Account
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  This permanently deletes your Firebase Authentication account, every Firestore
                  subcollection under <span className="era-mono">users/{user?.uid.slice(0, 8)}…</span>,
                  and all uploaded Firebase Storage files (avatars and encrypted diary media). This
                  action cannot be undone.
                </p>
              </div>
            </div>

            <label
              className="flex items-start gap-2.5 p-3 text-xs cursor-pointer"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderRadius: 'var(--era-radius-input)',
                border: '1px solid var(--era-border)',
              }}
            >
              <input
                type="checkbox"
                checked={deleteStep1Checked}
                onChange={(e) => setDeleteStep1Checked(e.target.checked)}
                className="mt-0.5 shrink-0"
                style={{ accentColor: 'var(--era-danger)' }}
              />
              <span>
                <strong>Confirmation 1 of 2:</strong> I understand all my MY ERA records, encrypted
                diary entries, Storage files, and login credentials will be permanently destroyed.
              </span>
            </label>

            <div className="space-y-1.5">
              <label htmlFor="delete-era-confirm" className="block text-xs font-semibold">
                <strong>Confirmation 2 of 2:</strong> Type{' '}
                <span className="era-mono font-bold">DELETE MY ERA</span> below
              </label>
              <input
                id="delete-era-confirm"
                type="text"
                value={deleteStep2Text}
                onChange={(e) => setDeleteStep2Text(e.target.value)}
                placeholder="DELETE MY ERA"
                className="w-full max-w-sm px-3.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-danger)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            {deleteErr && (
              <p className="text-xs font-semibold" style={{ color: 'var(--era-danger)' }}>
                {deleteErr}
              </p>
            )}

            <button
              type="submit"
              disabled={
                deletingAccount ||
                !deleteStep1Checked ||
                deleteStep2Text.trim() !== 'DELETE MY ERA'
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"
              style={{
                backgroundColor: 'var(--era-danger)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {deletingAccount ? 'Deleting Auth, Firestore & Storage...' : 'Permanently Delete My Account'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
