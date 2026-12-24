import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useData } from '../../contexts/DataContext';
import { calculateWeeklyMetrics } from '../../utils/activityCalculations';
import {
  addDays,
  formatDateHeading,
  formatDuration,
  getBrowserTimezone,
  getCalendarWeekDates,
  getTodayDateString,
} from '../../utils/timeUtils';
import type { AppRoute } from '../../types';
import { MobileShell } from '../../layouts/MobileShell';
import { AdminBottomNav } from '../../layouts/AdminBottomNav';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';

interface AdminWeeklyReportPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminWeeklyReportPage({ currentRoute, onNavigate }: AdminWeeklyReportPageProps) {
  const { activities, allCategories, targetUserProfile } = useData();
  const today = getTodayDateString(getBrowserTimezone());
  const [anchorDate, setAnchorDate] = useState(today);

  const weekDates = useMemo(() => getCalendarWeekDates(anchorDate), [anchorDate]);
  const weekly = useMemo(
    () => calculateWeeklyMetrics(activities, weekDates[6], allCategories, weekDates),
    [activities, weekDates, allCategories],
  );

  return (
    <MobileShell bottomNav={<AdminBottomNav currentRoute={currentRoute} onNavigate={onNavigate} />}>
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
            Weekly report
          </h1>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
            {targetUserProfile?.displayName || 'Personal User'} · 7 calendar days
          </p>
        </div>

        {/* Week Selector */}
        <div className="app-surface-card rounded-2xl p-2 flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setAnchorDate((d) => addDays(d, -7))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 text-center min-w-0">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums truncate">
              {formatDateHeading(weekly.startDate)}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              to {formatDateHeading(weekly.endDate)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setAnchorDate((d) => addDays(d, 7))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Metrics */}
        <section className="app-surface-card rounded-3xl p-4">
          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-[12px] text-[var(--text-muted)]">Weekly recorded</p>
              <p className="font-mono text-[20px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(weekly.totalRecordedMinutes)}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[var(--text-muted)]">Coverage (of 168h)</p>
              <p className="font-mono text-[20px] font-semibold tabular-nums text-[var(--accent-secondary)]">
                {weekly.weeklyCoveragePercent.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="pt-3">
            <AnimatedProgressBar
              key={weekly.startDate}
              value={weekly.weeklyCoveragePercent}
              gradient="linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)"
              height="md"
              delay={0.08}
              duration={0.95}
              showTip
              ariaLabel="Weekly coverage progress"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 text-center">
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {weekly.daysWithRecords}/7
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Days logged</p>
            </div>
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {weekly.completedCount}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Completed</p>
            </div>
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(weekly.averageDailyRecordedMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Daily avg</p>
            </div>
          </div>
        </section>

        {/* Chart */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            Recorded time by day
          </h2>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly.dailyBreakdown} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 60)}h`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  formatter={(value) => [formatDuration(Number(value ?? 0)), 'Recorded']}
                />
                <Bar
                  dataKey="recordedMinutes"
                  fill="var(--accent-secondary)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Day-by-Day Table */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
            Day breakdown
          </h2>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {weekly.dailyBreakdown.map((day) => (
              <div key={day.date} className="py-2.5 flex items-center justify-between gap-2 text-[13px]">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)]">{day.label}</p>
                  <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                    {day.count === 0 ? 'Not Recorded' : `${day.count} entries · ${day.coveragePercent.toFixed(1)}%`}
                  </p>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatDuration(day.recordedMinutes)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Category Totals */}
        <section className="app-surface-card rounded-3xl p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            Category distribution
          </h2>
          <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
            Percentage of weekly recorded time ({formatDuration(weekly.totalRecordedMinutes)})
          </p>
          {weekly.categoryBreakdown.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              No completed records in this 7-day window.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {weekly.categoryBreakdown.map((item, idx) => (
                <div key={`${weekly.startDate}-${item.categoryId}`}>
                  <div className="flex items-center justify-between text-[13px] mb-1">
                    <span className="text-[var(--text-primary)] font-medium truncate pr-2">
                      {item.categoryName}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                      {formatDuration(item.minutes)} · {item.percentageOfRecorded.toFixed(1)}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    value={item.percentageOfRecorded}
                    color={item.colorHex}
                    height="sm"
                    delay={0.08 + idx * 0.06}
                    duration={0.95}
                    minVisiblePercent={2}
                    ariaLabel={`${item.categoryName} weekly distribution`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MobileShell>
  );
}
