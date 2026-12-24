import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { AppRoute, UserRole } from '../types';

interface LoginPageProps {
  onNavigate: (route: AppRoute, options?: { replace?: boolean }) => void;
}

const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export function LoginPage({ onNavigate }: LoginPageProps) {
  const {
    signInWithPassword,
    createAccount,
    resetPassword,
    authError,
    clearAuthError,
    setupLocked,
    setupStatusLoading,
  } = useAuth();
  const { showToast } = useToast();

  const [selectedRole, setSelectedRole] = useState<UserRole>('user');
  const [mode, setMode] = useState<'signin' | 'setup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isRoleLocked = setupLocked[selectedRole];
  const effectiveMode = isRoleLocked ? 'signin' : mode;
  const displayedError = localError || authError;

  useEffect(() => {
    if (isRoleLocked && mode === 'setup') {
      setMode('signin');
    }
  }, [isRoleLocked, mode]);

  const handleRoleChange = (nextRole: UserRole) => {
    setSelectedRole(nextRole);
    setEmail('');
    setPassword('');
    setMode('signin');
    setLocalError(null);
    setStatusMessage(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLocalError(null);
    setStatusMessage(null);
    clearAuthError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setLocalError('Enter a password to continue.');
      return;
    }

    setLoading(true);
    try {
      if (effectiveMode === 'setup') {
        const targetRole = await createAccount(trimmedEmail, password, selectedRole);
        showToast('Account created and locked. Verification email sent.', 'success');
        onNavigate(targetRole === 'admin' ? '/admin/dashboard' : '/user/dashboard', {
          replace: true,
        });
      } else {
        const targetRole = await signInWithPassword(trimmedEmail, password, selectedRole);
        showToast(
          targetRole === 'admin' ? 'Signed in as Administrator.' : 'Welcome.',
          'success',
        );
        onNavigate(targetRole === 'admin' ? '/admin/dashboard' : '/user/dashboard', {
          replace: true,
        });
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to continue.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (resetting) return;
    setLocalError(null);
    setStatusMessage(null);
    clearAuthError();

    const targetEmail = email.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setLocalError('Enter your email address above first.');
      return;
    }

    setResetting(true);
    try {
      await resetPassword(targetEmail);
      setStatusMessage(
        `If ${targetEmail} is registered, a password reset link has been sent. Please check Inbox and Spam.`,
      );
      showToast('Reset request sent.', 'info');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)]">
      <div className="relative w-full max-w-[430px] min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] px-5 py-6 pt-safe pb-safe flex flex-col justify-center sm:border-x sm:border-[var(--border-subtle)] overflow-x-clip">
        {/* Soft iPhone-style ambient light halo */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.72 }}
          animate={{ opacity: 0.75, scale: 1 }}
          transition={{ duration: 0.9, ease: APPLE_EASE }}
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[340px] h-[250px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(77, 141, 255, 0.28), rgba(87, 214, 232, 0.08) 58%, rgba(8, 13, 24, 0) 100%)',
          }}
        />

        <div className="relative w-full flex flex-col gap-5">
          {/* Staggered iOS-style Welcome Reveal */}
          <div className="text-center px-2">
            <motion.h1
              initial={{ opacity: 0, y: 20, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.65, ease: APPLE_EASE }}
              className="font-display text-[36px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-tight"
            >
              Welcome
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.55, delay: 0.16, ease: APPLE_EASE }}
              className="text-[13.5px] text-[var(--text-secondary)] mt-1.5 leading-relaxed"
            >
              {effectiveMode === 'setup'
                ? 'Set your password once to lock this account.'
                : 'Your day, clear and organized.'}
            </motion.p>
          </div>

          {/* Floating Card with Sequential Field Reveal */}
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 22, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.26, ease: APPLE_EASE }}
            className="hero-3d-card rounded-[28px] p-4.5 flex flex-col gap-3.5"
            noValidate
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.36, ease: APPLE_EASE }}
            >
              <span className="block text-[12px] font-medium text-[var(--text-secondary)] mb-2">
                Select role
              </span>
              <div
                className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0A1120] border border-[var(--border-subtle)]"
                role="radiogroup"
                aria-label="Select role"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedRole === 'user'}
                  onClick={() => handleRoleChange('user')}
                  className={`min-h-[44px] rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    selectedRole === 'user'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-sm'
                      : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--text-secondary)]'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  Personal User
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedRole === 'admin'}
                  onClick={() => handleRoleChange('admin')}
                  className={`min-h-[44px] rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    selectedRole === 'admin'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-sm'
                      : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--text-secondary)]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Administrator
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.43, ease: APPLE_EASE }}
            >
              <label
                htmlFor="login-email"
                className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Email
              </label>
              <input
                id="login-email"
                name="manual-login-email"
                type="email"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                  if (statusMessage) setStatusMessage(null);
                }}
                placeholder="Enter your email address"
                className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14.5px]"
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.5, ease: APPLE_EASE }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  {effectiveMode === 'setup' ? 'Choose password' : 'Password'}
                </label>
                {effectiveMode === 'signin' && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={resetting}
                    className="text-[12px] font-medium text-[var(--accent-secondary)] hover:underline disabled:opacity-60"
                  >
                    {resetting ? 'Sending...' : 'Reset password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={effectiveMode === 'setup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={effectiveMode === 'setup' ? 'At least 6 characters' : 'Enter your password'}
                  className="app-input w-full min-h-[46px] rounded-xl pl-3.5 pr-11 text-[14.5px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </motion.div>

            <AnimatePresence>
              {statusMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="status"
                  className="rounded-xl p-3 flex items-start gap-2 text-[12px] leading-snug"
                  style={{
                    backgroundColor: 'rgba(75, 181, 135, 0.14)',
                    color: 'var(--status-success)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{statusMessage}</span>
                </motion.div>
              )}
              {displayedError && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="alert"
                  className="rounded-xl p-3 flex items-start gap-2 text-[12px] leading-snug"
                  style={{
                    backgroundColor: 'var(--status-danger-soft)',
                    color: 'var(--status-danger)',
                  }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={loading}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.57, ease: APPLE_EASE }}
              className="w-full min-h-[48px] rounded-xl text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60 mt-0.5"
              style={{
                background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
                boxShadow: '0 8px 22px rgba(77, 141, 255, 0.3)',
              }}
            >
              <span>
                {loading
                  ? effectiveMode === 'setup'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : effectiveMode === 'setup'
                    ? 'Create account & lock setup'
                    : 'Sign in'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.65, ease: APPLE_EASE }}
            >
              {isRoleLocked ? (
                <p className="min-h-[28px] w-full inline-flex items-center justify-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Account setup locked. Use Reset password? if needed.</span>
                </p>
              ) : !setupStatusLoading ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode((prev) => (prev === 'signin' ? 'setup' : 'signin'));
                    setLocalError(null);
                    setStatusMessage(null);
                    clearAuthError();
                  }}
                  className="w-full min-h-[34px] text-center text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {effectiveMode === 'signin'
                    ? 'First time? Create account'
                    : 'Already created? Back to Sign in'}
                </button>
              ) : null}
            </motion.div>
          </motion.form>
        </div>
      </div>
    </div>
  );
}
