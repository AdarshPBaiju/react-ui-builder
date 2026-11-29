import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  globalLanguageStore,
  type SupportedLocaleCode,
} from '../../core/engines/intl-engine/i18n';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput } from '../primitives/EngineInput';
import { Alert } from '../primitives/FeedbackStates';
import { StyledSelect } from '../primitives/StyledSelect';
import { ThemeModeToggle } from '../theme/ThemeModeToggle';

export interface AuthLoginPayload {
  username: string;
  password: string;
  roleId?: string;
  rememberMe: boolean;
  provider?: 'credentials' | 'sso' | 'passkey';
}

export interface AuthRoleOption {
  value: string;
  label: string;
  description?: string;
}

export interface SignInPageProps {
  brandTitle?: string;
  brandSubtitle?: string;
  brandLogo?: React.ReactNode;
  heroTitle?: string;
  heroDescription?: string;
  certificationNote?: string;
  roles?: AuthRoleOption[];
  defaultRoleId?: string;
  defaultUsername?: string;
  showLanguageFooter?: boolean;
  onAuthenticate: (payload: AuthLoginPayload) => Promise<void> | void;
  onBack?: () => void;
  backLabel?: string;
}

const DEFAULT_ROLES: AuthRoleOption[] = [
  { value: 'superadmin', label: 'Chief Medical Officer', description: 'Clinical & organizational oversight' },
  { value: 'doctor', label: 'Attending Physician', description: 'Patient records, consultations & orders' },
  { value: 'hrdirector', label: 'HR Director', description: 'Workforce directory, shifts & approvals' },
  { value: 'accountant', label: 'Finance Controller', description: 'Billing, invoices & receivables' },
];

const LOGIN_LOCALES: Array<{ code: SupportedLocaleCode; label: string }> = SUPPORTED_LANGUAGES.map(
  (lang) => ({ code: lang.code, label: lang.label })
);

function evaluatePasswordScore(pwd: string): {
  score: number;
  label: string;
  tone: 'neutral' | 'danger' | 'warning' | 'success';
} {
  if (!pwd) return { score: 0, label: 'Enter password', tone: 'neutral' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/[0-9!@#$%^&*]/.test(pwd)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', tone: 'danger' };
  if (score === 2) return { score: 2, label: 'Fair', tone: 'warning' };
  if (score === 3) return { score: 3, label: 'Good', tone: 'warning' };
  return { score: 4, label: 'Strong', tone: 'success' };
}

/**
 * Production Enterprise Sign-In Page:
 * asymmetric emerald clinical split layout with subtle curved geometry,
 * clean elevated Sign-In card, inline password recovery, SSO / role scope options,
 * full light & dark theme awareness, and interactive multi-language selector.
 */
export const SignInPage: React.FC<SignInPageProps> = ({
  brandTitle = 'Yafei',
  brandSubtitle = 'Healthcare & Operations',
  brandLogo,
  heroTitle,
  heroDescription = 'Our goal is to continuously improve the quality and accessibility of healthcare services using digital tools.',
  certificationNote = 'A certified healthcare platform built to support clinical precision and administrative workflows across your organization.',
  roles = DEFAULT_ROLES,
  defaultRoleId = 'superadmin',
  defaultUsername = '',
  showLanguageFooter = true,
  onAuthenticate,
  onBack,
  backLabel = 'Back to Workspace',
}) => {
  const locale = useSyncExternalStore(
    globalLanguageStore.subscribe,
    globalLanguageStore.getLocale,
    globalLanguageStore.getLocale
  );

  const [authTab, setAuthTab] = useState<'credentials' | 'sso'>('credentials');
  const [viewMode, setViewMode] = useState<'login' | 'forgot'>('login');
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);

  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(defaultRoleId);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const [usernameErr, setUsernameErr] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);

  const strength = useMemo(() => evaluatePasswordScore(password), [password]);

  const validateCredentials = (): boolean => {
    const cleanUser = username.trim();
    let ok = true;
    if (!cleanUser) {
      setUsernameErr('Username is required.');
      ok = false;
    } else if (cleanUser.length < 3) {
      setUsernameErr('Username must be at least 3 characters.');
      ok = false;
    } else {
      setUsernameErr(null);
    }

    if (!password) {
      setPasswordErr('Password is required.');
      ok = false;
    } else if (password.length < 4) {
      setPasswordErr('Password must be at least 4 characters.');
      ok = false;
    } else {
      setPasswordErr(null);
    }
    return ok;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validateCredentials()) return;
    setSubmitting(true);
    try {
      await onAuthenticate({
        username: username.trim(),
        password,
        roleId,
        rememberMe,
        provider: 'credentials',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in with those credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setUsername('dr.elena@yafei.health');
    setPassword('Yafei@2026');
    setUsernameErr(null);
    setPasswordErr(null);
    setFormError(null);
  };

  return (
    <div
      role="main"
      aria-label="Sign In Page"
      className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[var(--uie-bg-canvas)] text-[var(--uie-text-primary)]"
    >
      {/* Left Brand Story Panel (deep forest emerald with architectural wave bands) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#064e3b] via-[#054534] to-[#022c22] text-white px-7 py-10 sm:px-12 lg:px-14 flex flex-col justify-between min-h-[280px] lg:min-h-screen">
        {/* Layered Concentric Wave Artwork matching brand aesthetic */}
        <svg
          aria-hidden="true"
          viewBox="0 0 720 800"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
        >
          <circle cx="620" cy="40" r="320" fill="white" fillOpacity="0.08" />
          <circle cx="560" cy="180" r="440" fill="white" fillOpacity="0.06" />
          <circle cx="480" cy="360" r="560" fill="white" fillOpacity="0.05" />
          <circle cx="140" cy="760" r="380" fill="white" fillOpacity="0.06" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-[var(--uie-radius-sm)] bg-white text-slate-900 shadow-sm">
            {brandLogo ?? (
              <span className="w-6 h-6 rounded bg-[#064e3b] text-white flex items-center justify-center font-bold text-xs">
                Y
              </span>
            )}
            <span className="font-extrabold tracking-tight text-sm uppercase">{brandTitle}</span>
          </div>

          {onBack && (
            <EngineButton
              onClick={onBack}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] bg-white/12 hover:bg-white/20 text-white text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </EngineButton>
          )}
        </div>

        <div className="relative z-10 my-auto py-8 max-w-lg space-y-4">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-none text-white">
            {heroTitle ?? brandTitle}
          </h1>
          <p className="text-base sm:text-lg text-emerald-50/90 leading-relaxed font-normal">
            {heroDescription}
          </p>
        </div>

        <div className="relative z-10 max-w-lg">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-black/20 border border-white/15 backdrop-blur-sm">
            <span className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4 text-emerald-200" />
            </span>
            <p className="text-xs sm:text-[13px] text-emerald-50/90 leading-relaxed">
              {certificationNote}
            </p>
          </div>
        </div>
      </section>

      {/* Right Sign-In Column */}
      <section className="flex flex-col min-h-[540px] lg:min-h-screen bg-[var(--uie-bg-canvas)]">
        {/* Top Utility Controls (Back, Light/Dark Switch) */}
        <header className="px-5 sm:px-8 pt-4 flex items-center justify-between gap-3">
          <div>
            {onBack ? (
              <Button
                size="xs"
                variant="outline"
                intent="neutral"
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                onClick={onBack}
              >
                {backLabel}
              </Button>
            ) : (
              <span className="text-xs font-mono text-[var(--uie-text-muted)]">{brandSubtitle}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <ThemeModeToggle compact />
          </div>
        </header>

        {/* Centered Elevated Card */}
        <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[410px] rounded-2xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-lg)] p-6 sm:p-8 space-y-6">
            {viewMode === 'forgot' ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold tracking-tight text-[var(--uie-text-primary)]">
                    Reset password
                  </h2>
                  <p className="text-xs text-[var(--uie-text-secondary)]">
                    Enter your registered username or email address to receive reset instructions.
                  </p>
                </div>

                {recoverySent ? (
                  <Alert
                    tone="success"
                    message={`Reset instructions prepared for ${recoveryEmail || username || 'your account'}.`}
                  />
                ) : (
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!recoveryEmail.trim() && !username.trim()) return;
                      setRecoverySent(true);
                    }}
                  >
                    <div className="space-y-1.5">
                      <label htmlFor="signin-recovery" className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
                        Username or Email
                      </label>
                      <EngineInput
                        id="signin-recovery"
                        size="md"
                        type="text"
                        clearable
                        value={recoveryEmail || username}
                        onClear={() => setRecoveryEmail('')}
                        leadingIcon={<Mail className="w-4 h-4" />}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="Enter username or email"
                      />
                    </div>
                    <Button type="submit" size="md" className="w-full" rightIcon={<ArrowRight className="w-4 h-4" />}>
                      Send Reset Link
                    </Button>
                  </form>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  intent="neutral"
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setRecoverySent(false);
                    setViewMode('login');
                  }}
                >
                  Back to Login
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold tracking-tight text-[var(--uie-text-primary)]">
                    Welcome back!
                  </h2>
                  <p className="text-xs text-[var(--uie-text-secondary)]">
                    Sign in to your account to continue
                  </p>
                </div>

                {formError && <Alert tone="danger" message={formError} />}

                {authTab === 'credentials' ? (
                  <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                    {/* Username */}
                    <div className="space-y-1.5">
                      <label htmlFor="auth-username" className="text-xs font-semibold text-[var(--uie-text-primary)] block">
                        Username
                      </label>
                      <EngineInput
                        id="auth-username"
                        size="md"
                        type="text"
                        autoComplete="username"
                        value={username}
                        clearable
                        onClear={() => {
                          setUsername('');
                          setUsernameErr(null);
                        }}
                        error={Boolean(usernameErr)}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (usernameErr) setUsernameErr(null);
                        }}
                        placeholder="Enter your username"
                      />
                      {usernameErr && (
                        <p role="alert" className="text-[11px] font-medium text-[var(--uie-danger)]">
                          {usernameErr}
                        </p>
                      )}
                    </div>

                    {/* Password */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="auth-password" className="text-xs font-semibold text-[var(--uie-text-primary)]">
                          Password
                        </label>
                        <EngineButton
                          onClick={() => setViewMode('forgot')}
                          className="text-[11px] font-medium text-[var(--uie-accent-primary)] hover:underline"
                        >
                          Forgot password?
                        </EngineButton>
                      </div>
                      <EngineInput
                        id="auth-password"
                        size="md"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        error={Boolean(passwordErr)}
                        onKeyUp={(e) => setCapsLockOn(e.getModifierState?.('CapsLock') ?? false)}
                        onKeyDown={(e) => setCapsLockOn(e.getModifierState?.('CapsLock') ?? false)}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordErr) setPasswordErr(null);
                        }}
                        placeholder="Enter your password"
                        trailingAdornment={
                          <IconButton
                            ariaLabel={showPassword ? 'Hide password' : 'Show password'}
                            size="xs"
                            variant="ghost"
                            intent="neutral"
                            icon={showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            onClick={() => setShowPassword((s) => !s)}
                          />
                        }
                      />
                      {capsLockOn && (
                        <div className="text-[11px] font-medium text-[var(--uie-warning)]">
                          Caps Lock is on
                        </div>
                      )}
                      {passwordErr && (
                        <p role="alert" className="text-[11px] font-medium text-[var(--uie-danger)]">
                          {passwordErr}
                        </p>
                      )}
                      {password.length > 0 && (
                        <div className="space-y-1 pt-0.5">
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((seg) => (
                              <span
                                key={seg}
                                className={`h-1 rounded-full transition-colors ${
                                  seg <= strength.score
                                    ? strength.tone === 'success'
                                      ? 'bg-[var(--uie-success)]'
                                      : strength.tone === 'warning'
                                        ? 'bg-[var(--uie-warning)]'
                                        : 'bg-[var(--uie-danger)]'
                                    : 'bg-[var(--uie-border-subtle)]'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">
                            Strength: {strength.label}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <EngineCheckbox
                        checked={rememberMe}
                        onChange={setRememberMe}
                        label="Keep me signed in"
                      />
                      <EngineButton
                        onClick={fillDemoAccount}
                        className="text-[11px] font-semibold text-[var(--uie-accent-primary)] hover:underline"
                      >
                        Demo Account
                      </EngineButton>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      loading={submitting}
                      className="w-full !bg-[#064e3b] hover:!bg-[#043927] dark:!bg-[#059669] dark:hover:!bg-[#10b981] !text-white !border-transparent font-semibold text-sm shadow-sm"
                    >
                      Login
                    </Button>
                  </form>
                ) : (
                  <div className="space-y-4 pt-1">
                    <div className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-1.5 text-xs">
                      <div className="font-semibold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                        <Fingerprint className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                        <span>Organization Single Sign-On</span>
                      </div>
                      <p className="text-[11px] text-[var(--uie-text-secondary)]">
                        Verify with SAML 2.0 / OIDC or hardware passkey for hospital single sign-on.
                      </p>
                    </div>
                    <Button
                      size="lg"
                      loading={submitting}
                      className="w-full"
                      leftIcon={<Fingerprint className="w-4 h-4" />}
                      onClick={() =>
                        onAuthenticate({
                          username: username.trim() || 'sso-clinician@yafei.health',
                          password: 'sso-verified-session',
                          roleId,
                          rememberMe,
                          provider: 'sso',
                        })
                      }
                    >
                      Continue with SSO
                    </Button>
                  </div>
                )}

                {/* Collapsible Workspace Role & SSO Options (keeps primary card super clean) */}
                <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <EngineButton
                      onClick={() => setShowAdvancedOptions((s) => !s)}
                      className="inline-flex items-center gap-1 text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] font-medium"
                    >
                      <span>Access Role &amp; SSO</span>
                      <ChevronDown className={`w-3 h-3 transition-transform ${showAdvancedOptions ? 'rotate-180' : ''}`} />
                    </EngineButton>
                    <EngineButton
                      onClick={() => setAuthTab((t) => (t === 'credentials' ? 'sso' : 'credentials'))}
                      className="inline-flex items-center gap-1 text-[var(--uie-accent-primary)] font-medium hover:underline"
                    >
                      <Lock className="w-3 h-3" />
                      <span>{authTab === 'credentials' ? 'Use SSO' : 'Use Password'}</span>
                    </EngineButton>
                  </div>

                  {showAdvancedOptions && roles.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)] block">
                        Session Role
                      </label>
                      <StyledSelect
                        ariaLabel="Workspace Role"
                        size="sm"
                        value={roleId}
                        onChange={setRoleId}
                        options={roles.map((r) => ({
                          value: r.value,
                          label: r.label,
                          description: r.description,
                        }))}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Language Footer matching clean production layout */}
          {showLanguageFooter && (
            <div className="mt-6 text-center space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--uie-text-muted)]">Available in</div>
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                {LOGIN_LOCALES.map((loc) => {
                  const active = locale === loc.code;
                  return (
                    <EngineButton
                      key={loc.code}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => globalLanguageStore.setLocale(loc.code)}
                      className={`transition-colors ${
                        active
                          ? 'text-[var(--uie-accent-primary)] font-semibold underline underline-offset-4'
                          : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {loc.label}
                    </EngineButton>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const UserSignInFallbackIcon = User;
export type AuthLoginPortalProps = SignInPageProps;
export const AuthLoginPortal = SignInPage;
