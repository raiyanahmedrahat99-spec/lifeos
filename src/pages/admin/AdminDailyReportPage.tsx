import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, ChevronRight, Clock, RefreshCw, Users } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { getAccountRefId, getUserDisplayLabel } from '../../utils/userRefUtils';
import {
  calculateDailyMetrics,
  getActivitiesForDate,
} from '../../utils/activityCalculations';
import {
  addDays,
  formatDateHeading,
  formatDuration,
  formatTime12h,
  getBrowserTimezone,
  getTodayDateString,
  minutesToTimeString,
} from '../../utils/timeUtils';
import type { ActivityRecord, AppRoute } from '../../types';
import { AdminShell } from '../../layouts/AdminShell';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { ActivityDetailSheet } from '../../components/ActivityDetailSheet';
import { EmptyState } from '../../components/States';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';

import { LIMITS, validateReflectionFields } from '../../utils/validation';

interface AdminDailyReportPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminDailyReportPage({
  currentRoute,
  onNavigate,
}: AdminDailyReportPageProps) {
  const {
    activities,
    allCategories,
    reflections,
    availableUsers,
    targetUserId,
    targetUserProfile,
    selectAdminTargetUser,
    saveReflection,
    refreshData,
    refreshing,
    error,
  } = useData();
  const { showToast } = useToast();
  const today = getTodayDateString(getBrowserTimezone());
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  const dayActivities = useMemo(
    () => getActivitiesForDate(activities, selectedDate),
    [activities, selectedDate],
  );
  const metrics = useMemo(
    () => calculateDailyMetrics(activities, selectedDate, allCategories),
    [activities, selectedDate, allCategories],
  );
  const reflection = useMemo(
    () => reflections.find((r) => r.reflectionDate === selectedDate) || null,
    [reflections, selectedDate],
  );

  const [wentWell, setWentWell] = useState('');
  const [toImprove, setToImprove] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [savingReflection, setSavingReflection] = useState(false);

  useEffect(() => {
    setWentWell(reflection?.wentWell || '');
    setToImprove(reflection?.toImprove || '');
    setPersonalNotes(reflection?.personalNotes || '');
  }, [selectedDate, reflection?.id, reflection?.wentWell, reflection?.toImprove, reflection?.personalNotes]);

  const handleRefresh = async () => {
    const ok = await refreshData();
    if (ok) {
      showToast('Data refreshed.', 'success');
    } else {
      showToast('Unable to refresh data.', 'error');
    }
  };

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId || !targetUserProfile) {
      showToast('Select a user before saving daily notes.', 'error');
      return;
    }
    const check = validateReflectionFields(wentWell, toImprove, personalNotes);
    if (!check.valid) {
      showToast(Object.values(check.errors)[0] || 'Check note fields.', 'error');
      return;
    }
    setSavingReflection(true);
    try {
      await saveReflection({
        reflectionDate: selectedDate,
        wentWell,
        toImprove,
        personalNotes,
        timezone: getBrowserTimezone(),
      });
      showToast(`Daily notes saved for ${getAccountRefId(targetUserProfile.uid)}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save notes.', 'error');
    } finally {
      setSavingReflection(false);
    }
  };

  return (
    <AdminShell currentRoute={currentRoute} onNavigate={onNavigate}>
      <div className="pt-4 lg:pt-0 pb-6 flex flex-col gap-4 lg:gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-[22px] lg:text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
                Daily records
              </h1>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
                {targetUserProfile
                  ? `${getUserDisplayLabel(targetUserProfile)} · ${getAccountRefId(targetUserProfile.uid)}`
                  : 'Select a user from Users'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 lg:hidden">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                aria-label="Refresh daily records"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin/users')}
                className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                Users
              </button>
            </div>
          </div>

          {/* Date Picker */}
          <div className="app-surface-card rounded-2xl p-2 flex items-center gap-2 lg:w-[340px] shrink-0">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setSelectedDate((d) => addDays(d, -1))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 text-center">
            <input
              type="date"
              aria-label="Report date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="w-full text-center bg-transparent text-[14px] font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none min-h-[34px]"
            />
            <p className="text-[11px] text-[var(--text-muted)] -mt-1">
              {formatDateHeading(selectedDate)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => setSelectedDate((d) => addDays(d, 1))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
          <div className="flex flex-col gap-4 lg:col-span-7">
        {/* Coverage Summary */}
        <section className="app-surface-card rounded-3xl p-4 lg:p-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(metrics.recordedMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Recorded</p>
            </div>
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {formatDuration(metrics.unrecordedMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Not Recorded</p>
            </div>
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--accent-secondary)]">
                {metrics.coveragePercent.toFixed(1)}%
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Coverage</p>
            </div>
          </div>

          <div className="mt-3">
            <AnimatedProgressBar
              key={selectedDate}
              value={metrics.coveragePercent}
              gradient="linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)"
              height="md"
              delay={0.08}
              duration={0.95}
              showTip
              ariaLabel="Daily coverage progress"
            />
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px] text-[var(--text-secondary)] tabular-nums">
            <span>Completed: {metrics.completedCount}</span>
            <span>Planned: {metrics.plannedCount}</span>
            <span>Skipped: {metrics.skippedCount}</span>
          </div>
        </section>

        {/* Unrecorded Gaps */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            Missing data periods
          </h2>
          <p className="text-[11.5px] text-[var(--text-muted)] mb-2.5">
            Intervals labeled Not Recorded across the 24-hour day
          </p>
          {metrics.unrecordedGaps.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              Full 24-hour coverage recorded.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {metrics.unrecordedGaps.slice(0, 8).map((gap, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-[12.5px]">
                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                    {formatTime12h(minutesToTimeString(gap.startMin))} –{' '}
                    {gap.endMin === 1440 ? '12:00 AM (+1d)' : formatTime12h(minutesToTimeString(gap.endMin))}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--text-muted)]">
                    {formatDuration(gap.endMin - gap.startMin)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Timeline */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
            Activity timeline
          </h2>
          {dayActivities.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No activity records"
              description="No entries were recorded for this date."
            />
          ) : (
            <ActivityTimeline
              activities={dayActivities}
              categories={allCategories}
              onSelect={setSelectedActivity}
            />
          )}
        </section>
          </div>

        {/* Daily Notes (Sent directly to the selected user's Home page) */}
        <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-span-5 lg:sticky lg:top-[84px]">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            Daily notes
          </h2>
          <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
            Saved notes appear directly on the selected user&apos;s Home screen for {formatDateHeading(selectedDate)}.
          </p>

          {/* Explicit Recipient Selector */}
          <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-3 mb-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="daily-note-recipient-select"
                className="text-[11.5px] font-medium text-[var(--text-muted)]"
              >
                Send note to user ({availableUsers.length})
              </label>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="min-h-[28px] px-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{error ? 'Retry' : 'Refresh'}</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl p-2.5 flex items-start gap-2 text-[12px] leading-snug"
                style={{
                  backgroundColor: 'var(--status-danger-soft)',
                  color: 'var(--status-danger)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{error}</span>
              </div>
            )}

            {availableUsers.length > 0 ? (
              <select
                id="daily-note-recipient-select"
                value={targetUserProfile?.uid || ''}
                onChange={(e) => {
                  if (e.target.value) selectAdminTargetUser(e.target.value);
                }}
                className="app-input w-full min-h-[42px] rounded-xl px-3 text-[13.5px]"
              >
                {availableUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {getUserDisplayLabel(u)} · {getAccountRefId(u.uid)}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                No verified users yet. Once a user verifies their account, select them here to send daily notes directly to their Home page.
              </p>
            )}
          </div>

          <form onSubmit={handleSaveReflection} className="flex flex-col gap-3">
            <div>
              <label htmlFor="adm-ref-well" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Went well
              </label>
              <textarea
                id="adm-ref-well"
                rows={2}
                maxLength={LIMITS.reflectionMax}
                value={wentWell}
                onChange={(e) => setWentWell(e.target.value)}
                disabled={!targetUserProfile}
                placeholder="Highlights of the day..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="adm-ref-improve" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                To improve
              </label>
              <textarea
                id="adm-ref-improve"
                rows={2}
                maxLength={LIMITS.reflectionMax}
                value={toImprove}
                onChange={(e) => setToImprove(e.target.value)}
                disabled={!targetUserProfile}
                placeholder="Areas to adjust..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="adm-ref-notes" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Notes
              </label>
              <textarea
                id="adm-ref-notes"
                rows={2}
                maxLength={LIMITS.reflectionMax}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                disabled={!targetUserProfile}
                placeholder="Additional details..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={savingReflection || !targetUserProfile}
              className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {savingReflection
                ? 'Saving...'
                : targetUserProfile
                  ? `Save note for ${getAccountRefId(targetUserProfile.uid)}`
                  : 'Select a user to save note'}
            </button>
          </form>
        </section>
        </div>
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
