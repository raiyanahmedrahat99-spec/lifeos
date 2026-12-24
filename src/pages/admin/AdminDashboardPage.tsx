import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  BookOpen,
  Activity,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { useLiveClock } from '../../hooks/useLiveClock';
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
import { MobileShell } from '../../layouts/MobileShell';
import { AdminBottomNav } from '../../layouts/AdminBottomNav';
import { DailyRingChart } from '../../components/DailyRingChart';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { ActivityDetailSheet } from '../../components/ActivityDetailSheet';
import { EmptyState, DashboardSkeleton } from '../../components/States';

interface AdminDashboardPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenQuickAdd: (defaultDate?: string) => void;
}

export function AdminDashboardPage({
  currentRoute,
  onNavigate,
  onOpenQuickAdd,
}: AdminDashboardPageProps) {
  const { greetingBoundaries } = useAuth();
  const {
    targetUserProfile,
    availableUsers,
    selectAdminTargetUser,
    activities,
    allCategories,
    loading,
    error,
    refreshData,
    editActivity,
    deleteActivity,
  } = useData();
  const { showToast } = useToast();

  const clock = useLiveClock('Administrator', greetingBoundaries);
  const localParts = getLocalDateParts(clock.now, clock.timeZone);
  const elapsedDayPercent = ((localParts.hour * 60 + localParts.minute) / MINUTES_PER_DAY) * 100;
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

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
    <MobileShell bottomNav={<AdminBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />}>
      <div className="pt-4 pb-6 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--accent-secondary)] font-medium">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Administrator · Full access</span>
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
            onClick={refreshData}
            aria-label="Refresh data"
            className="min-w-[42px] min-h-[42px] shrink-0 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* User Selector */}
        {availableUsers.length > 1 && (
          <div className="app-surface-card rounded-2xl p-3">
            <label htmlFor="admin-user-select" className="block text-[11.5px] text-[var(--text-muted)] mb-1">
              Reviewing account
            </label>
            <select
              id="admin-user-select"
              value={targetUserProfile?.uid || ''}
              onChange={(e) => selectAdminTargetUser(e.target.value)}
              className="app-input w-full min-h-[42px] rounded-xl px-3 text-[13.5px]"
            >
              {availableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>
        )}

        {loading && activities.length === 0 ? (
          <DashboardSkeleton />
        ) : !targetUserProfile ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={ShieldCheck}
              title="Ready to manage activities"
              description="Tap Add activity to start logging records or configure categories from Settings."
              actionLabel="Add activity"
              onAction={() => onOpenQuickAdd(clock.todayDateStr)}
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

            {/* Today Coverage Overview */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                    {targetUserProfile.displayName || 'Personal User'} · Today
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
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  7-day summary
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/reports/weekly')}
                  className="text-[12.5px] font-semibold text-[var(--accent-secondary)] inline-flex items-center gap-1"
                >
                  Report
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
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

              <div className="grid grid-cols-2 gap-2.5">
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

            {/* Primary Add Activity Action */}
            <button
              type="button"
              onClick={() => onOpenQuickAdd(clock.todayDateStr)}
              className="w-full min-h-[50px] rounded-2xl text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              style={{
                background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
                boxShadow: '0 10px 24px rgba(77, 141, 255, 0.28)',
              }}
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
              <span>Add activity</span>
            </button>

            {/* Today's Timeline (Editable by Admin) */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Today&apos;s timeline
                </h2>
                <span className="text-[12px] text-[var(--accent-secondary)]">Tap to edit</span>
              </div>
              {todayActivities.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No records for today"
                  description="Tap Add activity above to log an entry. Updates appear live on the Personal User view."
                  actionLabel="Add activity"
                  onAction={() => onOpenQuickAdd(clock.todayDateStr)}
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
        onClose={() => setSelectedActivity(null)}
        onUpdate={async (id, input) => {
          await editActivity(id, input);
          showToast('Activity updated.', 'success');
        }}
        onDelete={async (id) => {
          await deleteActivity(id);
          showToast('Activity deleted.', 'info');
        }}
      />
    </MobileShell>
  );
}
