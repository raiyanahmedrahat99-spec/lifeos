import { useMemo, useState } from 'react';
import { BarChart3, MessageSquareText, Moon, Smartphone, BookOpen, Activity } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useData } from '../contexts/DataContext';
import {
  calculateDailyMetrics,
  calculateWeeklyMetrics,
} from '../utils/activityCalculations';
import {
  calculateActivityFrequency,
  calculateDomainSummaries,
  compareTwoWeeks,
} from '../utils/analyticsUtils';
import {
  formatDuration,
  getBrowserTimezone,
  getTodayDateString,
  getTrailingWeekDates,
} from '../utils/timeUtils';
import type { AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { EmptyState } from '../components/States';
import { AnimatedProgressBar } from '../components/AnimatedProgressBar';

interface InsightsPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function InsightsPage({
  currentRoute,
  onNavigate,
}: InsightsPageProps) {
  const { activities, allCategories, feedbackReports } = useData();
  const today = getTodayDateString(getBrowserTimezone());
  const [range, setRange] = useState<'daily' | 'weekly'>('weekly');

  const weekDates = useMemo(() => getTrailingWeekDates(today), [today]);
  const dailyMetrics = useMemo(
    () => calculateDailyMetrics(activities, today, allCategories),
    [activities, today, allCategories],
  );
  const weeklyMetrics = useMemo(
    () => calculateWeeklyMetrics(activities, today, allCategories, weekDates),
    [activities, today, allCategories, weekDates],
  );
  const activeDates = range === 'daily' ? [today] : weekDates;
  const domain = useMemo(
    () => calculateDomainSummaries(activities, activeDates),
    [activities, activeDates],
  );
  const frequency = useMemo(
    () => calculateActivityFrequency(activities, activeDates).slice(0, 6),
    [activities, activeDates],
  );
  const comparison = useMemo(
    () => compareTwoWeeks(activities, today, allCategories),
    [activities, today, allCategories],
  );

  const activeCategoryBreakdown =
    range === 'daily' ? dailyMetrics.categoryBreakdown : weeklyMetrics.categoryBreakdown;
  const activeRecordedMinutes =
    range === 'daily' ? dailyMetrics.recordedMinutes : weeklyMetrics.totalRecordedMinutes;

  return (
    <MobileShell
      bottomNav={
        <UserBottomNav
          currentRoute={currentRoute}
          onNavigate={onNavigate}
        />
      }
    >
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
            Personal insights
          </h1>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
            Deterministic summaries from your recorded data
          </p>
        </div>

        {/* Range Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setRange('daily')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              range === 'daily'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setRange('weekly')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              range === 'weekly'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Last 7 days
          </button>
        </div>

        {/* Reports & Suggestions from Admin */}
        {feedbackReports.length > 0 && (
          <section className="app-surface-card rounded-3xl p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Reports &amp; suggestions
              </h2>
            </div>
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {feedbackReports.map((rep) => (
                <article key={rep.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">
                      {rep.periodType === 'weekly' ? 'Weekly report' : 'Monthly report'}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate">
                      {rep.periodLabel}
                    </span>
                  </div>
                  {rep.summary && (
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                      {rep.summary}
                    </p>
                  )}
                  {rep.suggestions && (
                    <div
                      className="rounded-xl p-2.5 mt-0.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]"
                      style={{ backgroundColor: 'rgba(77, 141, 255, 0.08)' }}
                    >
                      <span className="font-semibold text-[var(--text-primary)]">Suggestions: </span>
                      {rep.suggestions}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {activities.length === 0 ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={BarChart3}
              title="No insights yet"
              description="Insights will appear here once daily activities are added."
            />
          </div>
        ) : (
          <>
            {/* Headline Totals */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="grid grid-cols-2 gap-3 pb-3.5 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {range === 'daily' ? 'Recorded today' : 'Recorded (7 days)'}
                  </p>
                  <p className="font-display text-[22px] font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                    {formatDuration(activeRecordedMinutes)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {range === 'daily' ? 'Day coverage' : 'Avg per day'}
                  </p>
                  <p className="font-display text-[22px] font-bold tabular-nums text-[var(--accent-secondary)] mt-0.5">
                    {range === 'daily'
                      ? `${dailyMetrics.coveragePercent.toFixed(1)}%`
                      : formatDuration(weeklyMetrics.averageDailyRecordedMinutes)}
                  </p>
                </div>
              </div>

              {range === 'weekly' && (
                <div className="pt-3.5">
                  <p className="text-[12px] text-[var(--text-muted)] mb-2.5">
                    Daily recorded minutes (past 7 calendar days)
                  </p>
                  <div className="h-[170px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={weeklyMetrics.dailyBreakdown}
                        margin={{ top: 4, right: 4, bottom: 0, left: -24 }}
                      >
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
                          cursor={{ fill: 'rgba(148,163,184,0.08)' }}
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
                          fill="var(--accent-primary)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </section>

            {/* Core Focus Area Cards */}
            <section className="grid grid-cols-2 gap-3">
              <div className="app-surface-card rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-[12px]">
                  <Smartphone className="w-4 h-4 text-[#D4886A]" />
                  <span>Screen time</span>
                </div>
                <p className="font-mono text-[19px] font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
                  {formatDuration(domain.screenTimeMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {domain.screenTimeCount} logged
                </p>
              </div>

              <div className="app-surface-card rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-[12px]">
                  <BookOpen className="w-4 h-4 text-[#4D8DFF]" />
                  <span>Study &amp; learning</span>
                </div>
                <p className="font-mono text-[19px] font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
                  {formatDuration(domain.studyMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {domain.studyCount} logged
                </p>
              </div>

              <div className="app-surface-card rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-[12px]">
                  <Moon className="w-4 h-4 text-[#8B9DF8]" />
                  <span>Sleep &amp; rest</span>
                </div>
                <p className="font-mono text-[19px] font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
                  {formatDuration(domain.sleepMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {domain.sleepCount} logged
                </p>
              </div>

              <div className="app-surface-card rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-[12px]">
                  <Activity className="w-4 h-4 text-[#4BB587]" />
                  <span>Physical activity</span>
                </div>
                <p className="font-mono text-[19px] font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
                  {formatDuration(domain.physicalMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {domain.physicalCount} logged
                </p>
              </div>
            </section>

            {/* Digital App Manual Log Breakdown */}
            {domain.appBreakdown.length > 0 && (
              <section className="app-surface-card rounded-3xl p-4">
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
                  Manual screen time breakdown
                </h2>
                <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
                  Based solely on manually logged digital entries
                </p>
                <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                  {domain.appBreakdown.map((app) => (
                    <div key={app.appName} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                          {app.appName}
                        </p>
                        <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                          {app.count} {app.count === 1 ? 'session' : 'sessions'}
                        </p>
                      </div>
                      <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatDuration(app.minutes)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Week-over-Week Comparison */}
            <section className="app-surface-card rounded-3xl p-4">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
                Change across weeks
              </h2>
              {!comparison.hasEnoughData ? (
                <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Insufficient data across two consecutive 7-day windows to compare changes reliably.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 mt-2.5">
                  <div>
                    <p className="text-[12px] text-[var(--text-muted)]">Recorded delta</p>
                    <p className="font-mono text-[16px] font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                      {comparison.recordedDeltaMinutes >= 0 ? '+' : '−'}
                      {formatDuration(Math.abs(comparison.recordedDeltaMinutes))}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[var(--text-muted)]">Completed count delta</p>
                    <p className="font-mono text-[16px] font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                      {comparison.activityCountDelta >= 0 ? '+' : ''}
                      {comparison.activityCountDelta}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Category Distribution */}
            <section className="app-surface-card rounded-3xl p-4">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
                Category distribution
              </h2>
              <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
                Share of completed recorded time ({formatDuration(activeRecordedMinutes)})
              </p>
              {activeCategoryBreakdown.length === 0 ? (
                <p className="text-[13px] text-[var(--text-secondary)]">
                  No completed entries in this period.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {activeCategoryBreakdown.map((item, idx) => (
                    <div key={`${range}-${item.categoryId}`}>
                      <div className="flex items-center justify-between text-[13px] mb-1">
                        <span className="font-medium text-[var(--text-primary)] truncate pr-2">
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
                        ariaLabel={`${item.categoryName} distribution`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Activity Frequency */}
            {frequency.length > 0 && (
              <section className="app-surface-card rounded-3xl p-4">
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
                  Activity frequency
                </h2>
                <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                  {frequency.map((item) => (
                    <div key={`${item.title}-${item.categoryName}`} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                          {item.categoryName}
                        </p>
                      </div>
                      <span className="font-mono text-[12.5px] tabular-nums text-[var(--text-secondary)] shrink-0">
                        {item.count}× · {formatDuration(item.totalMinutes)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
