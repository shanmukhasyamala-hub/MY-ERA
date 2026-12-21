import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  Mail,
  Palette,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { formatAuthError, getFirebaseErrorCode, useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { CompanionAvatar } from '../components/CompanionAvatar';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthPageProps {
  onBackToUniverses: () => void;
  onOpenThemeSwitcher: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  onBackToUniverses,
  onOpenThemeSwitcher,
}) => {
  const {
    user,
    emailVerificationPending,
    redirectAuthError,
    clearRedirectAuthError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    registerWithEmail,
    loginWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const { theme, companion, playThemeTapSound } = useTheme();

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googlePopupBlocked, setGooglePopupBlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (redirectAuthError) {
      setErrorMsg(redirectAuthError);
      const match = redirectAuthError.match(/\[(auth\/[^\]]+)\]/);
      setErrorCode(match ? match[1] : null);
      clearRedirectAuthError();
    }
  }, [redirectAuthError, clearRedirectAuthError]);

  const handleGoogleSignIn = async () => {
    playThemeTapSound();
    setErrorMsg(null);
    setErrorCode(null);
    setInfoMsg(null);
    setGooglePopupBlocked(false);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      // Quietly reset loading state when the user closes or cancels the popup
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setGooglePopupBlocked(true);
      }
      setErrorCode(code);
      setErrorMsg(formatAuthError(err, { context: 'google', includeCode: true }));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleRedirectFallback = async () => {
    playThemeTapSound();
    setErrorMsg(null);
    setErrorCode(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      setErrorCode(code);
      setErrorMsg(formatAuthError(err, { context: 'google', includeCode: true }));
      setGoogleBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playThemeTapSound();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await sendPasswordReset(email);
        setInfoMsg('Password recovery link sent! Check your email inbox to reset your password.');
      } else if (mode === 'register') {
        if (!displayName.trim()) {
          setErrorMsg('Please enter your name so we know what to call you.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Choose a password with at least 6 characters.');
          setSubmitting(false);
          return;
        }
        await registerWithEmail(displayName, email, password);
        setInfoMsg('Account created! Please check your inbox to verify your email address.');
      } else {
        if (!password) {
          setErrorMsg('Please enter your password.');
          setSubmitting(false);
          return;
        }
        await loginWithEmail(email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshVerify = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await refreshVerificationStatus();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerify = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email resent. Check your spam folder if you do not see it.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const cardClass =
    theme.cardStyle === 'retro-3d'
      ? 'era-card-retro-3d'
      : theme.cardStyle === 'comic-ink'
        ? 'era-card-comic-ink'
        : theme.cardStyle === 'vintage-cel'
          ? 'era-card-vintage-cel'
          : 'era-card-default';

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Top Bar */}
      <header
        className="w-full border-b"
        style={{
          backgroundColor: 'var(--era-surface)',
          borderColor: 'var(--era-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToUniverses}
            className="inline-flex items-center gap-2 text-sm font-bold era-display whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Change Universe
          </button>

          <span className="text-sm font-bold era-display hidden sm:block">MY ERA</span>

          <button
            type="button"
            onClick={onOpenThemeSwitcher}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Palette className="w-3.5 h-3.5" />
            {theme.name}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Panel: Selected Universe Preview & Privacy Guarantee */}
          <div
            className={`lg:col-span-5 p-7 flex flex-col justify-between gap-6 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="space-y-4">
              <div
                className="h-28 rounded-xl p-4 flex items-end justify-between"
                style={{ background: theme.previewGradient }}
              >
                <div className="flex items-center gap-3">
                  <CompanionAvatar companionId={companion.id} size={46} />
                  <div>
                    <p className="text-base font-bold text-white">{theme.name}</p>
                    <p className="text-xs text-white/85">
                      Companion: {companion.name}
                    </p>
                  </div>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold era-display leading-tight">
                Your private space across every universe
              </h1>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                Sign in to save your universe, personal onboarding preferences, goals, and habits
                securely in Cloud Firestore. Every record is isolated strictly to your account.
              </p>
            </div>

            <div
              className="pt-5 border-t space-y-3"
              style={{ borderColor: 'var(--era-border)' }}
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{ color: 'var(--era-success)' }}
                />
                <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  Strict per-user isolation under <span className="era-mono">users/&#123;uid&#125;</span>{' '}
                  — nobody else can ever view or edit your records.
                </p>
              </div>
              <p className="text-xs italic" style={{ color: 'var(--era-text-muted)' }}>
                {companion.name}: “{companion.greeting}”
              </p>
            </div>
          </div>

          {/* Right Panel: Auth Card or Email Verification Gate */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className={`lg:col-span-7 p-7 sm:p-8 flex flex-col justify-center ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            {emailVerificationPending && user ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <Mail className="w-6 h-6" style={{ color: 'var(--era-accent)' }} />
                  <h2 className="text-2xl font-bold era-display">Verify your email to continue</h2>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  We sent a verification link to{' '}
                  <strong style={{ color: 'var(--era-text-primary)' }}>{user.email}</strong>. To
                  keep your personal data protected by our strict security rules, please verify your
                  email address and click refresh below.
                </p>

                {infoMsg && (
                  <div
                    className="p-3.5 text-xs flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'var(--era-accent-soft)',
                      border: '1px solid var(--era-accent)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--era-success)' }} />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {errorMsg && (
                  <div
                    className="p-3.5 text-xs flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid var(--era-danger)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--era-danger)' }} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleRefreshVerify}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <RefreshCw className="w-4 h-4" />
                    I’ve Verified — Continue
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleResendVerify}
                    className="px-4 py-2.5 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Resend Email
                  </button>

                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Mode Tabs */}
                <div
                  className="flex items-center gap-1 p-1"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-button)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  {(
                    [
                      { id: 'login', label: 'Sign In' },
                      { id: 'register', label: 'Create Account' },
                      { id: 'reset', label: 'Reset Password' },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playThemeTapSound();
                          setMode(tab.id);
                          setErrorMsg(null);
                          setErrorCode(null);
                          setGooglePopupBlocked(false);
                          setInfoMsg(null);
                        }}
                        className="flex-1 px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'transparent',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                          borderRadius: 'calc(var(--era-radius-button) - 2px)',
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Google Sign-In Primary Option (Popup-First Flow) */}
                {mode !== 'reset' && (
                  <>
                    <button
                      type="button"
                      disabled={submitting || googleBusy}
                      onClick={handleGoogleSignIn}
                      className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1.5px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                        />
                      </svg>
                      <span>{googleBusy ? 'Opening Google sign-in...' : 'Continue with Google'}</span>
                    </button>

                    {googlePopupBlocked && (
                      <button
                        type="button"
                        disabled={submitting || googleBusy}
                        onClick={handleGoogleRedirectFallback}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--era-accent-soft)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-accent)',
                          borderRadius: 'var(--era-radius-button)',
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>Popup blocked? Continue with Google via Redirect</span>
                      </button>
                    )}

                    <div className="flex items-center gap-3">
                      <span className="h-px flex-1" style={{ backgroundColor: 'var(--era-border)' }} />
                      <span className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        or use email
                      </span>
                      <span className="h-px flex-1" style={{ backgroundColor: 'var(--era-border)' }} />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 text-xs leading-relaxed flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid var(--era-danger)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <AlertCircle
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--era-danger)' }}
                    />
                    <div className="space-y-1">
                      <p>{errorMsg}</p>
                      {errorCode && (
                        <p className="text-[11px] font-semibold era-mono opacity-85">
                          Firebase code: {errorCode}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {infoMsg && (
                  <div
                    className="p-3.5 text-xs leading-relaxed flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'var(--era-accent-soft)',
                      border: '1px solid var(--era-accent)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--era-success)' }}
                    />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div className="space-y-1.5">
                      <label htmlFor="auth-name" className="block text-xs font-semibold">
                        Display Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full px-3.5 py-2.5 text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="auth-email" className="block text-xs font-semibold">
                      Email Address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                  </div>

                  {mode !== 'reset' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="block text-xs font-semibold">
                          Password
                        </label>
                        {mode === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setMode('reset');
                              setErrorMsg(null);
                              setInfoMsg(null);
                            }}
                            className="text-xs font-medium hover:underline"
                            style={{ color: 'var(--era-accent)' }}
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                        className="w-full px-3.5 py-2.5 text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          border: '1px solid var(--era-border-strong)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {mode === 'reset' && <KeyRound className="w-4 h-4" />}
                    <span>
                      {submitting
                        ? 'Please wait...'
                        : mode === 'login'
                          ? 'Sign In'
                          : mode === 'register'
                            ? 'Create Account'
                            : 'Send Recovery Email'}
                    </span>
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
};
