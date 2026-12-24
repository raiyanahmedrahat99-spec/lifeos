import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, Plus } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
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
import { MobileShell } from '../../layouts/MobileShell';
import { AdminBottomNav } from '../../layouts/AdminBottomNav';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { ActivityDetailSheet } from '../../components/ActivityDetailSheet';
import { EmptyState } from '../../components/States';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';

import { LIMITS, validateReflectionFields } from '../../utils/validation';

interface AdminDailyReportPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenQuickAdd: (defaultDate?: string) => void;
}

export function AdminDailyReportPage({
  currentRoute,
  onNavigate,
  onOpenQuickAdd,
}: AdminDailyReportPageProps) {
  const {
    activities,
    allCategories,
    reflections,
    targetUserProfile,
    editActivity,
    deleteActivity,
    saveReflection,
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

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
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
      showToast('Daily notes saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save notes.', 'error');
    } finally {
      setSavingReflection(false);
    }
  };

  return (
    <MobileShell bottomNav={<AdminBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />}>
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              Daily records
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
              {targetUserProfile?.displayName || 'Personal User'} · Manage &amp; edit
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenQuickAdd(selectedDate)}
            className="min-h-[42px] px-3.5 rounded-xl bg-[var(--accent-primary)] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>

        {/* Date Picker */}
        <div className="app-surface-card rounded-2xl p-2 flex items-center gap-2">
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

        {/* Coverage Summary */}
        <section className="app-surface-card rounded-3xl p-4">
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

        {/* Daily Notes (Editable by Administrator) */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            Daily notes
          </h2>
          <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
            Notes saved here appear on the Personal User view for {formatDateHeading(selectedDate)}.
          </p>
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
                placeholder="Highlights of the day..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none"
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
                placeholder="Areas to adjust..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none"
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
                placeholder="Additional details..."
                className="app-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px] resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingReflection}
              className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              {savingReflection ? 'Saving...' : 'Save daily notes'}
            </button>
          </form>
        </section>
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
