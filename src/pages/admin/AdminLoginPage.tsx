import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import type { AppRoute } from '../../types';

interface AdminLoginPageProps {
  onNavigate: (route: AppRoute, options?: { replace?: boolean }) => void;
}

const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export function AdminLoginPage({ onNavigate }: AdminLoginPageProps) {
  const { signInWithPassword, resetPassword, authError, clearAuthError } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const displayedError = localError || authError;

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
      setLocalError('Enter your password to continue.');
      return;
    }

    setLoading(true);
    try {
      await signInWithPassword(trimmedEmail, password, 'admin');
      showToast('Signed in to Admin Panel.', 'success');
      onNavigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in.');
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
        `If ${targetEmail} is registered, a password reset link has been sent. Check Inbox and Spam.`,
      );
      showToast('Reset request sent.', 'info');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)] lg:bg-[var(--bg-primary)]">
      <div className="relative w-full max-w-[430px] lg:max-w-[480px] min-h-[100dvh] bg-[var(--bg-primary)] lg:bg-transparent text-[var(--text-primary)] px-5 py-6 pt-safe pb-safe flex flex-col justify-center sm:border-x sm:border-[var(--border-subtle)] lg:border-0 overflow-x-clip">
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.78 }}
          animate={{ opacity: 0.7, scale: 1 }}
          transition={{ duration: 0.85, ease: APPLE_EASE }}
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[340px] h-[240px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(87, 214, 232, 0.22), rgba(77, 141, 255, 0.1) 58%, rgba(8, 13, 24, 0) 100%)',
          }}
        />

        <div className="relative w-full flex flex-col gap-5">
          <div className="text-center px-2">
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: APPLE_EASE }}
              className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-[rgba(87,214,232,0.12)] border border-[rgba(87,214,232,0.28)] flex items-center justify-center"
            >
              <ShieldCheck className="w-6 h-6 text-[var(--accent-secondary)]" />
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: APPLE_EASE }}
              className="font-display text-[28px] font-bold tracking-[-0.025em] text-[var(--text-primary)] leading-tight"
            >
              Admin Panel
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16, ease: APPLE_EASE }}
              className="text-[13px] text-[var(--text-secondary)] mt-1.5"
            >
              Authorized sign-in to manage users, categories, and reports.
            </motion.p>
          </div>

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.22, ease: APPLE_EASE }}
            className="hero-3d-card rounded-[28px] p-4.5 flex flex-col gap-3.5"
            noValidate
          >
            <div>
              <label
                htmlFor="admin-login-email"
                className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Admin email
              </label>
              <input
                id="admin-login-email"
                name="admin-email"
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
                placeholder="Enter admin email"
                className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14.5px]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-login-password"
                  className="block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  disabled={resetting}
                  className="text-[12px] font-medium text-[var(--accent-secondary)] hover:underline disabled:opacity-60"
                >
                  {resetting ? 'Sending...' : 'Reset password?'}
                </button>
              </div>
              <div className="relative">
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="Enter password"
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
            </div>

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

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60 mt-0.5"
              style={{
                background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
                boxShadow: '0 8px 22px rgba(77, 141, 255, 0.3)',
              }}
            >
              <span>{loading ? 'Signing in...' : 'Sign in to Admin Panel'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.form>
        </div>
      </div>
    </div>
  );
}
