import { useState } from 'react';
import { ArrowLeft, Check, Globe, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getBrowserTimezone } from '../utils/timeUtils';
import type { AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PRIMARY_USER_DEFAULT_NAME } from '../config/categories';

interface ProfilePageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function ProfilePage({ currentRoute, onNavigate }: ProfilePageProps) {
  const { user, profile, saveProfileChanges, signOut } = useAuth();
  const { showToast } = useToast();

  const initialName = (profile?.displayName || PRIMARY_USER_DEFAULT_NAME).trim();
  const [displayName, setDisplayName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [signOutConfirm, setSignOutConfirm] = useState(false);

  const timezone = profile?.timezone || getBrowserTimezone();
  const profileLabel = displayName.trim() || initialName || 'Personal User';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const clean = displayName.trim();
    if (!clean) {
      showToast('Enter your name first.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveProfileChanges(user.uid, { displayName: clean, timezone });
      showToast('Name saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save name.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileShell
      bottomNav={<UserBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />}
    >
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/user/dashboard')}
            aria-label="Back to dashboard"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
              Profile
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Personal account &amp; greeting name
            </p>
          </div>
        </div>

        {/* Profile Summary Card */}
        <section className="app-surface-card rounded-3xl p-4 flex items-center gap-4">
          <ProfileAvatar name={profileLabel} photoUrl="" size="lg" />
          <div className="flex-1 min-w-0">
            <p className="font-display text-[18px] font-bold text-[var(--text-primary)] truncate">
              {profileLabel}
            </p>
            <p className="text-[12.5px] text-[var(--text-secondary)] truncate mt-0.5">
              {user?.email || profile?.email || ''}
            </p>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-1">
              Personal User
            </p>
          </div>
        </section>

        {/* Edit Display Name (No photo upload) */}
        <form onSubmit={handleSaveName} className="app-surface-card rounded-3xl p-4 flex flex-col gap-3">
          <div>
            <label
              htmlFor="profile-display-name"
              className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Your name (shown in Home greeting)
            </label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter your name"
              className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14.5px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] rounded-xl bg-[var(--accent-primary)] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save name'}
          </button>
        </form>

        {/* Timezone */}
        <section className="app-surface-card rounded-3xl p-4 flex items-center gap-3 text-[13.5px]">
          <Globe className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
          <span className="text-[var(--text-secondary)] flex-1">Timezone</span>
          <span className="font-medium text-[var(--text-primary)] truncate max-w-[170px]">
            {timezone}
          </span>
        </section>

        {/* Log out */}
        <button
          type="button"
          onClick={() => setSignOutConfirm(true)}
          className="w-full min-h-[48px] rounded-2xl border border-[var(--border-subtle)] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: 'var(--status-danger-soft)',
            color: 'var(--status-danger)',
          }}
        >
          <LogOut className="w-4 h-4" />
          Log out
        </button>
      </div>

      <ConfirmDialog
        open={signOutConfirm}
        title="Log out?"
        description="You will be returned to the sign-in screen."
        confirmLabel="Log out"
        destructive
        onConfirm={async () => {
          setSignOutConfirm(false);
          await signOut();
          onNavigate('/login');
        }}
        onCancel={() => setSignOutConfirm(false)}
      />
    </MobileShell>
  );
}
