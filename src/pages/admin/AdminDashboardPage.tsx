import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  BookOpen,
  Activity,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { useLiveClock } from '../../hooks/useLiveClock';
import { getAccountRefId, getUserDisplayLabel } from '../../utils/userRefUtils';
import {
  calculateDailyMetrics,
  calculateWeeklyMetrics,
  getActivitiesForDate,
} from '../../utils/activityCalculations';
import { calculateDomainSummaries } from '../../utils/analyticsUtils';
import {
  MINUTES_PER_DAY,
  formatDuration,
  getLocalDateParts,
  getTrailingWeekDates,
} from '../../utils/timeUtils';
import type { ActivityRecord, AppRoute } from '../../types';
import { AdminShell } from '../../layouts/AdminShell';
import { DailyRingChart } from '../../components/DailyRingChart';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { ActivityDetailSheet } from '../../components/ActivityDetailSheet';
import { EmptyState, DashboardSkeleton } from '../../components/States';

interface AdminDashboardPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminDashboardPage({
  currentRoute,
  onNavigate,
}: AdminDashboardPageProps) {
  const { greetingBoundaries } = useAuth();
  const {
    targetUserProfile,
    availableUsers,
    activities,
    allCategories,
    loading,
    refreshing,
    error,
    refreshData,
  } = useData();
  const { showToast } = useToast();

  const clock = useLiveClock('Administrator', greetingBoundaries);
  const localParts = getLocalDateParts(clock.now, clock.timeZone);
  const elapsedDayPercent = ((localParts.hour * 60 + localParts.minute) / MINUTES_PER_DAY) * 100;
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  const handleRefresh = async () => {
    const ok = await refreshData();
    if (ok) {
      showToast('Data refreshed.', 'success');
    } else {
      showToast('Unable to refresh data.', 'error');
    }
  };

  const todayActivities = useMemo(
    () => getActivitiesForDate(activities, clock.todayDateStr),
    [activities, clock.todayDateStr],
  );
  const todayMetrics = useMemo(
    () => calculateDailyMetrics(activities, clock.todayDateStr, allCategories),
    [activities, clock.todayDateStr, allCategories],
  );
  const weekDates = useMemo(() => getTrailingWeekDates(clock.todayDateStr), [clock.todayDateStr]);
  const weeklyMetrics = useMemo(
    () => calculateWeeklyMetrics(activities, clock.todayDateStr, allCategories, weekDates),
    [activities, clock.todayDateStr, allCategories, weekDates],
  );
  const domain = useMemo(
    () => calculateDomainSummaries(activities, weekDates),
    [activities, weekDates],
  );

  return (
    <AdminShell currentRoute={currentRoute} onNavigate={onNavigate}>
      <div className="pt-4 lg:pt-0 pb-6 flex flex-col gap-4 lg:gap-5">
        {/* Mobile Header (desktop shows title & refresh inside AdminShell top bar) */}
        <div className="flex items-start justify-between gap-2 lg:hidden">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--accent-secondary)] font-medium">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin Panel · Review &amp; control</span>
            </div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)] mt-1">
              {clock.greeting}
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
              {clock.dateText} · {clock.timeText}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh data"
            className="min-w-[42px] min-h-[42px] shrink-0 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60 active:scale-95 transition-transform"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Users Directory Card (shows active account Reference ID & opens full list) */}
        <button
          type="button"
          onClick={() => onNavigate('/admin/users')}
          className="w-full app-surface-card rounded-2xl p-3.5 lg:p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform hover:border-[var(--border-strong)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[rgba(87,214,232,0.12)] border border-[rgba(87,214,232,0.24)] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[var(--accent-secondary)]" />
            </div>
            <div className="min-w-0">
              <p className="text-[11.5px] text-[var(--text-muted)]">
                Users ({availableUsers.length})
              </p>
              {targetUserProfile ? (
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                    {getUserDisplayLabel(targetUserProfile)}
                  </p>
                  <span className="font-mono text-[10.5px] font-semibold text-[var(--accent-secondary)] bg-[rgba(87,214,232,0.1)] border border-[rgba(87,214,232,0.2)] rounded-md px-1.5 py-0.5 shrink-0">
                    {getAccountRefId(targetUserProfile.uid)}
                  </span>
                </div>
              ) : (
                <p className="text-[13.5px] font-medium text-[var(--text-secondary)] mt-0.5">
                  View registered accounts
                </p>
              )}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        </button>

        {loading && activities.length === 0 ? (
          <DashboardSkeleton />
        ) : !targetUserProfile ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={Users}
              title="No users registered yet"
              description="When users create and verify an account, their Reference ID, daily records, and reports will appear here for review."
              actionLabel="Open Users"
              onAction={() => onNavigate('/admin/users')}
            />
          </div>
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="rounded-2xl p-3.5 text-[13px]"
                style={{
                  backgroundColor: 'var(--status-danger-soft)',
                  color: 'var(--status-danger)',
                }}
              >
                {error}
              </div>
            )}

            {/* Today Coverage + 7-Day Summary (side-by-side on desktop) */}
            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-stretch">
            {/* Today Coverage Overview */}
            <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-span-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div className="min-w-0">
                  <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)] truncate">
                    {getUserDisplayLabel(targetUserProfile)} · Today
                  </h2>
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    {todayMetrics.totalActivities === 0
                      ? 'No records logged today'
                      : `${todayMetrics.completedCount} completed · ${todayMetrics.plannedCount} planned · ${todayMetrics.skippedCount} skipped`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/reports/daily')}
                  className="text-[12.5px] font-semibold text-[var(--accent-secondary)] inline-flex items-center gap-1"
                >
                  Daily
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-col items-center py-2">
                <DailyRingChart
                  recordedMinutes={todayMetrics.recordedMinutes}
                  unrecordedMinutes={todayMetrics.unrecordedMinutes}
                  coveragePercent={todayMetrics.coveragePercent}
                  categoryBreakdown={todayMetrics.categoryBreakdown}
                  size={168}
                  strokeWidth={13}
                />
              </div>

              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                  <span className="text-[var(--text-secondary)]">Today&apos;s activity progress</span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--accent-secondary)]">
                    <AnimatedNumber
                      value={todayMetrics.coveragePercent}
                      durationMs={850}
                      formatter={(v) => `${v.toFixed(1)}%`}
                    />
                  </span>
                </div>
                <AnimatedProgressBar
                  value={todayMetrics.coveragePercent}
                  gradient="linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)"
                  height="lg"
                  delay={0.1}
                  duration={1.05}
                  markerPercent={elapsedDayPercent}
                  showTip
                  ariaLabel="Today's activity progress"
                />
                <div className="grid grid-cols-2 gap-3 pt-3 text-center">
                  <div>
                    <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatDuration(todayMetrics.recordedMinutes)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Recorded today</p>
                  </div>
                  <div>
                    <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-secondary)]">
                      {formatDuration(todayMetrics.unrecordedMinutes)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Not Recorded</p>
                  </div>
                </div>
              </div>
            </section>

            {/* 7-Day Summary Grid */}
            <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-span-7 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  7-day summary
                </h2>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin/analytics')}
                    className="text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Analytics
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin/reports/weekly')}
                    className="text-[12.5px] font-semibold text-[var(--accent-secondary)] inline-flex items-center gap-1"
                  >
                    Reports
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Total recorded</p>
                  <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatDuration(weeklyMetrics.totalRecordedMinutes)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Days with records</p>
                  <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--accent-secondary)]">
                    {weeklyMetrics.daysWithRecords} / 7
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3 lg:mt-auto">
                <div className="rounded-2xl bg-[var(--bg-secondary)] p-3">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                    <Smartphone className="w-3.5 h-3.5 text-[#D4886A]" />
                    <span>Screen time</span>
                  </div>
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                    {formatDuration(domain.screenTimeMinutes)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-secondary)] p-3">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                    <BookOpen className="w-3.5 h-3.5 text-[#4D8DFF]" />
                    <span>Study</span>
                  </div>
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                    {formatDuration(domain.studyMinutes)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-secondary)] p-3">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                    <Moon className="w-3.5 h-3.5 text-[#8B9DF8]" />
                    <span>Sleep &amp; rest</span>
                  </div>
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                    {formatDuration(domain.sleepMinutes)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-secondary)] p-3">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                    <Activity className="w-3.5 h-3.5 text-[#4BB587]" />
                    <span>Physical</span>
                  </div>
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                    {formatDuration(domain.physicalMinutes)}
                  </p>
                </div>
              </div>
            </section>
            </div>

            {/* Today's User Timeline (Review only — users submit their own entries) */}
            <section className="app-surface-card rounded-3xl p-4 lg:p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Today&apos;s user logs
                </h2>
                <span className="text-[12px] text-[var(--text-muted)]">View only</span>
              </div>
              {todayActivities.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No logs for today"
                  description="Entries recorded by this user will appear here automatically."
                />
              ) : (
                <ActivityTimeline
                  activities={todayActivities}
                  categories={allCategories}
                  onSelect={setSelectedActivity}
                />
              )}
            </section>
          </>
        )}
      </div>

      <ActivityDetailSheet
        activity={selectedActivity}
        categories={allCategories}
        allActivities={activities}
        readOnly
        onClose={() => setSelectedActivity(null)}
      />
    </AdminShell>
  );
}
