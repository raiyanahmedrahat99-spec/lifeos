import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { getAccountRefId, getUserDisplayLabel } from '../../utils/userRefUtils';
import type { AppRoute } from '../../types';
import { AdminShell } from '../../layouts/AdminShell';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { EmptyState } from '../../components/States';

interface AdminUsersPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminUsersPage({ currentRoute, onNavigate }: AdminUsersPageProps) {
  const {
    availableUsers,
    targetUserId,
    selectAdminTargetUser,
    refreshData,
    refreshing,
    error,
  } = useData();
  const { showToast } = useToast();

  const handleRefresh = async () => {
    const ok = await refreshData();
    if (ok) {
      showToast('Users refreshed.', 'success');
    } else {
      showToast('Unable to refresh users.', 'error');
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return availableUsers;
    return availableUsers.filter((u) => {
      const refId = getAccountRefId(u.uid).toLowerCase();
      const name = getUserDisplayLabel(u).toLowerCase();
      const email = (u.email || '').toLowerCase();
      return refId.includes(q) || name.includes(q) || email.includes(q);
    });
  }, [availableUsers, searchQuery]);

  const handleCopyRef = async (uid: string, refId: string) => {
    try {
      await navigator.clipboard.writeText(refId);
      setCopiedUid(uid);
      showToast(`Copied ${refId}`, 'success');
      window.setTimeout(() => {
        setCopiedUid((prev) => (prev === uid ? null : prev));
      }, 1500);
    } catch {
      showToast(`Reference ID: ${refId}`, 'info');
    }
  };

  return (
    <AdminShell currentRoute={currentRoute} onNavigate={onNavigate}>
      <div className="pt-4 lg:pt-0 pb-6 flex flex-col gap-4 lg:gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)] lg:text-[24px]">
                Users
              </h1>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                {availableUsers.length}{' '}
                {availableUsers.length === 1 ? 'registered account' : 'registered accounts'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh users"
              className="lg:hidden min-w-[42px] min-h-[42px] shrink-0 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60 active:scale-95 transition-transform"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Search by Name, Email, or Reference ID */}
          <div className="relative lg:w-[340px] shrink-0">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or USR-... ID"
              aria-label="Search users"
              className="app-input w-full min-h-[46px] lg:min-h-[42px] rounded-2xl pl-10 pr-4 text-[13.5px]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl p-3 flex items-start gap-2 text-[12.5px] leading-snug"
            style={{
              backgroundColor: 'var(--status-danger-soft)',
              color: 'var(--status-danger)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {availableUsers.length === 0 ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={Users}
              title="No users registered yet"
              description="Once someone creates and verifies an account, they will appear here with their unique Reference ID."
            />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={Search}
              title="No matching users"
              description="Try a different name, email address, or Reference ID."
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4">
            {filteredUsers.map((u) => {
              const refId = getAccountRefId(u.uid);
              const label = getUserDisplayLabel(u);
              const isSelected = u.uid === targetUserId;
              const isCopied = copiedUid === u.uid;

              return (
                <article
                  key={u.uid}
                  className={`app-surface-card rounded-3xl p-4 flex flex-col gap-3 transition-colors ${
                    isSelected ? 'border border-[var(--accent-secondary)]' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <ProfileAvatar name={label} photoUrl="" size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                          {label}
                        </p>
                        <span
                          className="text-[10.5px] font-semibold uppercase tracking-wide shrink-0"
                          style={{
                            color:
                              u.accountStatus === 'active'
                                ? 'var(--status-success)'
                                : 'var(--status-warning)',
                          }}
                        >
                          {u.accountStatus === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5">
                        {u.email}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2">
                        <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--accent-secondary)] bg-[rgba(87,214,232,0.1)] border border-[rgba(87,214,232,0.22)] rounded-lg px-2 py-0.5">
                          {refId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyRef(u.uid, refId)}
                          aria-label={`Copy reference ID ${refId}`}
                          className="min-w-[26px] min-h-[26px] rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3 text-[var(--status-success)]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                    <span className="text-[11.5px] text-[var(--text-muted)] truncate">
                      {u.timezone || 'UTC'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        selectAdminTargetUser(u.uid);
                        showToast(`Viewing ${label} (${refId})`, 'info');
                        onNavigate('/admin/dashboard');
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent-primary)] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition-transform"
                    >
                      <span>{isSelected ? 'Open overview' : 'Review account'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
