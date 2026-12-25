import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { AppRoute } from '../types';

interface VerifyEmailPageProps {
  onNavigate: (route: AppRoute, options?: { replace?: boolean }) => void;
}

const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export function VerifyEmailPage({ onNavigate }: VerifyEmailPageProps) {
  const { user, refreshAuthState, sendVerificationEmail, signOut } = useAuth();
  const { showToast } = useToast();

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async () => {
    if (checking) return;
    setChecking(true);
    setFeedback(null);
    setError(null);
    try {
      const verified = await refreshAuthState();
      if (!verified) {
        setError('Email is not verified yet. Please click the link we sent to your inbox or spam folder.');
      } else {
        showToast('Email verified. Welcome!', 'success');
        onNavigate('/user/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check verification status.');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (resending) return;
    setResending(true);
    setFeedback(null);
    setError(null);
    try {
      await sendVerificationEmail();
      setFeedback('A fresh verification link has been sent. Please check Inbox and Spam.');
      showToast('Verification link sent.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification email. Wait a moment and try again.');
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onNavigate('/login', { replace: true });
  };

  return (
    <div className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)]">
      <div className="relative w-full max-w-[430px] min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] px-5 py-6 pt-safe pb-safe flex flex-col justify-center sm:border-x sm:border-[var(--border-subtle)] overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[320px] h-[230px] rounded-full opacity-70"
          style={{
            background:
              'radial-gradient(closest-side, rgba(77, 141, 255, 0.25), rgba(87, 214, 232, 0.08) 58%, rgba(8, 13, 24, 0) 100%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: APPLE_EASE }}
          className="relative hero-3d-card rounded-[28px] p-5 flex flex-col gap-4 text-center"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[rgba(77,141,255,0.14)] border border-[rgba(77,141,255,0.28)] flex items-center justify-center">
            <MailCheck className="w-7 h-7 text-[var(--accent-secondary)]" />
          </div>

          <div>
            <h1 className="font-display text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
              Verify your email
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-2 leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-semibold text-[var(--text-primary)] break-all">
                {user?.email}
              </span>
              . Open it to activate your account and start tracking your day.
            </p>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-1.5">
              Don&apos;t see it? Check your Spam or Junk folder.
            </p>
          </div>

          {feedback && (
            <div
              role="status"
              className="rounded-xl p-3 flex items-start gap-2 text-[12px] leading-snug text-left"
              style={{
                backgroundColor: 'rgba(75, 181, 135, 0.14)',
                color: 'var(--status-success)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl p-3 flex items-start gap-2 text-[12px] leading-snug text-left"
              style={{
                backgroundColor: 'var(--status-danger-soft)',
                color: 'var(--status-danger)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="w-full min-h-[48px] rounded-xl text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
            style={{
              background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
              boxShadow: '0 8px 22px rgba(77, 141, 255, 0.3)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking...' : "I've verified — continue"}</span>
          </button>

          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[13.5px] font-medium text-[var(--text-primary)] active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {resending ? 'Sending link...' : 'Resend verification link'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[38px] text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </motion.div>
      </div>
    </div>
  );
}
