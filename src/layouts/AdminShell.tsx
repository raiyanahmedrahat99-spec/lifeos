import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { useLiveClock } from '../hooks/useLiveClock';
import { getAccountRefId, getUserDisplayLabel } from '../utils/userRefUtils';
import type { AppRoute } from '../types';
import { AdminBottomNav } from './AdminBottomNav';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface AdminShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

const DESKTOP_NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  icon: typeof LayoutDashboard;
  badgeKey?: 'users';
}> = [
  { route: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { route: '/admin/users', label: 'Users', icon: Users, badgeKey: 'users' },
  { route: '/admin/reports/daily', label: 'Daily records', icon: CalendarDays },
  { route: '/admin/reports/weekly', label: 'Reports', icon: CalendarRange },
  { route: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { route: '/admin/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Partial<Record<AppRoute, string>> = {
  '/admin/dashboard': 'Overview',
  '/admin/users': 'Users directory',
  '/admin/reports/daily': 'Daily records',
  '/admin/reports/weekly': 'Weekly & monthly reports',
  '/admin/analytics': 'Analytics',
  '/admin/settings': 'Settings',
};

/**
 * Responsive Admin shell:
 * - Mobile & small tablets (< 1024px): preserves the exact 430px centered mobile layout & bottom nav.
 * - PC / Desktop (lg: >= 1024px): renders a wide dark-navy control panel with left sidebar & top bar.
 */
export function AdminShell({ currentRoute, onNavigate, children }: AdminShellProps) {
  const { user, signOut, greetingBoundaries } = useAuth();
  const {
    availableUsers,
    targetUserProfile,
    selectAdminTargetUser,
    refreshData,
    refreshing,
  } = useData();
  const { showToast } = useToast();
  const clock = useLiveClock('Administrator', greetingBoundaries);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleRefresh = async () => {
    const ok = await refreshData();
    if (ok) {
      showToast('Data refreshed.', 'success');
    } else {
      showToast('Unable to refresh data.', 'error');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex justify-center lg:justify-start bg-[var(--bg-shell-outer)] lg:bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar (visible on lg+ only) */}
      <aside
        aria-label="Admin desktop navigation"
        className="hidden lg:flex lg:flex-col lg:w-[252px] xl:w-[272px] shrink-0 sticky top-0 h-[100dvh] border-r border-[var(--border-subtle)] bg-[#0A1120] px-4 py-5 select-none"
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 pb-5 border-b border-[var(--border-subtle)]">
          <div className="w-10 h-10 rounded-2xl bg-[rgba(87,214,232,0.12)] border border-[rgba(87,214,232,0.26)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-secondary)]" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-[15.5px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate">
              Admin Panel
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
              Control Center
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1 py-4 flex-1 overflow-y-auto no-scrollbar">
          {DESKTOP_NAV_ITEMS.map(({ route, label, icon: Icon, badgeKey }) => {
            const active = currentRoute === route;
            return (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between gap-2 text-[13.5px] font-medium transition-colors text-left ${
                  active
                    ? 'bg-[rgba(77,141,255,0.14)] text-[var(--accent-secondary)] border border-[rgba(77,141,255,0.26)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="w-[18px] h-[18px] shrink-0"
                    strokeWidth={active ? 2.15 : 1.75}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {badgeKey === 'users' && (
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] bg-[var(--bg-secondary)] px-1.5 py-0.5 rounded-md">
                    {availableUsers.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active User Quick Switcher */}
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-3 mb-3">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
              Active user
            </span>
            {targetUserProfile && (
              <span className="font-mono text-[10px] font-semibold text-[var(--accent-secondary)]">
                {getAccountRefId(targetUserProfile.uid)}
              </span>
            )}
          </div>
          {availableUsers.length > 0 ? (
            <select
              aria-label="Switch active user"
              value={targetUserProfile?.uid || ''}
              onChange={(e) => {
                if (e.target.value) selectAdminTargetUser(e.target.value);
              }}
              className="app-input w-full min-h-[36px] rounded-xl px-2.5 text-[12.5px]"
            >
              {availableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {getUserDisplayLabel(u)} · {getAccountRefId(u.uid)}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
              No verified users yet.
            </p>
          )}
        </div>

        {/* Account Footer */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-2">
          <p className="text-[11.5px] text-[var(--text-muted)] truncate px-1">
            {user?.email || 'Administrator'}
          </p>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full min-h-[38px] px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-2 text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Content Container: Mobile 430px frame on < lg, full fluid workspace on lg+ */}
      <div className="relative w-full max-w-[430px] lg:max-w-none lg:flex-1 lg:min-w-0 min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col sm:border-x sm:border-[var(--border-subtle)] lg:border-0 overflow-x-clip">
        {/* Desktop Top Bar (visible on lg+ only) */}
        <header className="hidden lg:flex sticky top-0 z-40 h-[64px] items-center justify-between gap-4 px-8 border-b border-[var(--border-subtle)] bg-[#080D18]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-[16px] font-semibold text-[var(--text-primary)] truncate">
              {ROUTE_TITLES[currentRoute] || 'Admin Panel'}
            </span>
            {targetUserProfile && (
              <span className="text-[12px] text-[var(--text-muted)] truncate border-l border-[var(--border-subtle)] pl-3">
                Reviewing{' '}
                <strong className="font-medium text-[var(--text-secondary)]">
                  {getUserDisplayLabel(targetUserProfile)}
                </strong>{' '}
                <span className="font-mono text-[var(--accent-secondary)] ml-1">
                  {getAccountRefId(targetUserProfile.uid)}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[12.5px] text-[var(--text-secondary)] tabular-nums font-mono">
              {clock.dateText} · {clock.timeText}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[12.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 pt-safe pb-24 lg:px-8 lg:py-6 lg:pb-10 lg:max-w-[1320px] lg:mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation (hidden on lg+) */}
        <div className="lg:hidden">
          <AdminBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out?"
        description="You will be returned to the sign-in screen."
        confirmLabel="Log out"
        destructive
        onConfirm={async () => {
          setConfirmLogout(false);
          await signOut();
          onNavigate('/admin/login');
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
