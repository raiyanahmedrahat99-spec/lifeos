import { useState } from 'react';
import { Check, Database, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { activeDatabaseId, activeProjectId } from '../../config/firebase';
import { getBrowserTimezone } from '../../utils/timeUtils';
import type { AppRoute } from '../../types';
import { MobileShell } from '../../layouts/MobileShell';
import { AdminBottomNav } from '../../layouts/AdminBottomNav';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AdminCategoriesSection } from '../../components/AdminCategoriesSection';

interface AdminSettingsPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminSettingsPage({ currentRoute, onNavigate }: AdminSettingsPageProps) {
  const { user, signOut, greetingBoundaries, connectionStatus, recheckConnection } = useAuth();
  const { adminSettings, availableUsers, updateAdminConfiguration } = useData();
  const { showToast } = useToast();

  const [morningHour, setMorningHour] = useState(
    adminSettings?.morningStartHour ?? greetingBoundaries.morningStartHour,
  );
  const [afternoonHour, setAfternoonHour] = useState(
    adminSettings?.afternoonStartHour ?? greetingBoundaries.afternoonStartHour,
  );
  const [eveningHour, setEveningHour] = useState(
    adminSettings?.eveningStartHour ?? greetingBoundaries.eveningStartHour,
  );
  const [nightHour, setNightHour] = useState(
    adminSettings?.nightStartHour ?? greetingBoundaries.nightStartHour,
  );
  const [defaultTz, setDefaultTz] = useState(
    adminSettings?.defaultReportTimezone || getBrowserTimezone(),
  );
  const [primaryUserUid, setPrimaryUserUid] = useState(
    adminSettings?.primaryUserUid || availableUsers[0]?.uid || '',
  );
  const [saving, setSaving] = useState(false);
  const [testingDb, setTestingDb] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(morningHour < afternoonHour && afternoonHour < eveningHour && eveningHour < nightHour)) {
      showToast('Greeting hours must increase in order.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateAdminConfiguration({
        morningStartHour: morningHour,
        afternoonStartHour: afternoonHour,
        eveningStartHour: eveningHour,
        nightStartHour: nightHour,
        defaultReportTimezone: defaultTz.trim() || getBrowserTimezone(),
        primaryUserUid,
      });
      showToast('Administrator settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileShell bottomNav={<AdminBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />}>
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
            Admin settings
          </h1>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
            {user?.email || 'Administrator account'}
          </p>
        </div>

        {/* Category Management (Presets + Realistic Icon Picker) */}
        <AdminCategoriesSection />

        {/* Reporting & Greeting Configuration */}
        <form onSubmit={handleSave} className="app-surface-card rounded-3xl p-4 flex flex-col gap-3.5">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Reporting &amp; greeting defaults
          </h2>

          {availableUsers.length > 0 && (
            <div>
              <label htmlFor="admin-primary-user" className="block text-[12.5px] text-[var(--text-secondary)] mb-1">
                Primary personal user
              </label>
              <select
                id="admin-primary-user"
                value={primaryUserUid}
                onChange={(e) => setPrimaryUserUid(e.target.value)}
                className="app-input w-full min-h-[44px] rounded-xl px-3 text-[13.5px]"
              >
                {availableUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="admin-tz" className="block text-[12.5px] text-[var(--text-secondary)] mb-1">
              Default report timezone (IANA)
            </label>
            <input
              id="admin-tz"
              type="text"
              value={defaultTz}
              onChange={(e) => setDefaultTz(e.target.value)}
              className="app-input w-full min-h-[44px] rounded-xl px-3.5 text-[14px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11.5px] text-[var(--text-muted)] flex flex-col gap-1">
              Morning start
              <input
                type="number"
                min={0}
                max={22}
                value={morningHour}
                onChange={(e) => setMorningHour(Number(e.target.value))}
                className="app-input min-h-[42px] rounded-xl px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="text-[11.5px] text-[var(--text-muted)] flex flex-col gap-1">
              Afternoon start
              <input
                type="number"
                min={1}
                max={22}
                value={afternoonHour}
                onChange={(e) => setAfternoonHour(Number(e.target.value))}
                className="app-input min-h-[42px] rounded-xl px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="text-[11.5px] text-[var(--text-muted)] flex flex-col gap-1">
              Evening start
              <input
                type="number"
                min={2}
                max={22}
                value={eveningHour}
                onChange={(e) => setEveningHour(Number(e.target.value))}
                className="app-input min-h-[42px] rounded-xl px-3 text-[14px] tabular-nums"
              />
            </label>
            <label className="text-[11.5px] text-[var(--text-muted)] flex flex-col gap-1">
              Night start
              <input
                type="number"
                min={3}
                max={23}
                value={nightHour}
                onChange={(e) => setNightHour(Number(e.target.value))}
                className="app-input min-h-[42px] rounded-xl px-3 text-[14px] tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] rounded-xl bg-[var(--accent-primary)] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save settings'}
          </button>
        </form>

        {/* Firestore Connection Check */}
        <section className="app-surface-card rounded-3xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Database className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  Firestore connection
                </p>
                <p className="text-[11.5px] font-mono text-[var(--text-muted)] truncate">
                  {activeProjectId} · {activeDatabaseId}
                </p>
              </div>
            </div>
            <span
              className="text-[11.5px] font-semibold shrink-0"
              style={{
                color:
                  connectionStatus === 'online'
                    ? 'var(--status-success)'
                    : connectionStatus === 'checking'
                      ? 'var(--accent-secondary)'
                      : 'var(--status-warning)',
              }}
            >
              {connectionStatus === 'online'
                ? 'Connected'
                : connectionStatus === 'checking'
                  ? 'Checking...'
                  : connectionStatus === 'offline'
                    ? 'Offline'
                    : 'Not configured'}
            </span>
          </div>
          <button
            type="button"
            disabled={testingDb}
            onClick={async () => {
              setTestingDb(true);
              try {
                const status = await recheckConnection();
                showToast(
                  status === 'online'
                    ? `Connected to Firestore (${activeProjectId}).`
                    : 'Could not reach Firestore right now.',
                  status === 'online' ? 'success' : 'error',
                );
              } finally {
                setTestingDb(false);
              }
            }}
            className="min-h-[42px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[13px] font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingDb ? 'animate-spin' : ''}`} />
            <span>{testingDb ? 'Testing...' : 'Test connection'}</span>
          </button>
        </section>

        {/* Access Policy Info */}
        <section className="app-surface-card rounded-3xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-secondary)] shrink-0 mt-0.5" />
          <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
            Personal User logs daily activities using Admin-assigned categories and manages their own display name. Administrator has a separate workspace to manage categories, monitor records, and configure reports.
          </p>
        </section>

        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="w-full min-h-[48px] rounded-2xl border border-[var(--border-subtle)] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2"
          style={{
            backgroundColor: 'var(--status-danger-soft)',
            color: 'var(--status-danger)',
          }}
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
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
          onNavigate('/login');
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </MobileShell>
  );
}
