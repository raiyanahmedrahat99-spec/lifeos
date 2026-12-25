import { useMemo, useState } from 'react';
import { BarChart3, Users } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { getAccountRefId, getUserDisplayLabel } from '../../utils/userRefUtils';
import { calculateWeeklyMetrics } from '../../utils/activityCalculations';
import {
  calculateActivityFrequency,
  calculateDomainSummaries,
} from '../../utils/analyticsUtils';
import {
  addDays,
  formatDuration,
  getBrowserTimezone,
  getTodayDateString,
} from '../../utils/timeUtils';
import type { AppRoute } from '../../types';
import { AdminShell } from '../../layouts/AdminShell';
import { EmptyState } from '../../components/States';

interface AdminAnalyticsPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function AdminAnalyticsPage({ currentRoute, onNavigate }: AdminAnalyticsPageProps) {
  const { activities, allCategories, targetUserProfile } = useData();
  const today = getTodayDateString(getBrowserTimezone());
  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(7);

  const dates = useMemo(() => {
    const arr: string[] = [];
    for (let i = windowDays - 1; i >= 0; i--) {
      arr.push(addDays(today, -i));
    }
    return arr;
  }, [today, windowDays]);

  const domain = useMemo(() => calculateDomainSummaries(activities, dates), [activities, dates]);
  const frequency = useMemo(() => calculateActivityFrequency(activities, dates).slice(0, 8), [activities, dates]);
  const last7 = useMemo(() => calculateWeeklyMetrics(activities, today, allCategories), [activities, today, allCategories]);

  const totalDomainMinutes = useMemo(() => {
    const dateSet = new Set(dates);
    return activities
      .filter((a) => a.status === 'Completed' && dateSet.has(a.activityDate))
      .reduce((acc, a) => acc + a.durationMinutes, 0);
  }, [activities, dates]);

  return (
    <AdminShell currentRoute={currentRoute} onNavigate={onNavigate}>
      <div className="pt-4 lg:pt-0 pb-6 flex flex-col gap-4 lg:gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-[22px] lg:text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
                Analytics
              </h1>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
                {targetUserProfile
                  ? `${getUserDisplayLabel(targetUserProfile)} · ${getAccountRefId(targetUserProfile.uid)}`
                  : 'Select a user from Users'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin/users')}
              className="lg:hidden min-h-[40px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
              Users
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] lg:w-[280px] shrink-0">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
                  windowDays === days
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>

        {activities.length === 0 ? (
          <div className="app-surface-card rounded-3xl p-4">
            <EmptyState
              icon={BarChart3}
              title="No recorded data available"
              description="Analytics are generated solely from actual stored records."
            />
          </div>
        ) : (
          <>
            <section className="app-surface-card rounded-3xl p-4">
              <p className="text-[12px] text-[var(--text-muted)]">
                Total logged completed duration ({windowDays}d)
              </p>
              <p className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] mt-1">
                {formatDuration(totalDomainMinutes)}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)] mt-1">
                Past 7-day coverage: {last7.weeklyCoveragePercent.toFixed(1)}% ({last7.daysWithRecords}/7 days logged)
              </p>
            </section>

            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
              <div className="app-surface-card rounded-2xl p-3.5">
                <p className="text-[12px] text-[var(--text-muted)]">Screen time</p>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {formatDuration(domain.screenTimeMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">{domain.screenTimeCount} entries</p>
              </div>
              <div className="app-surface-card rounded-2xl p-3.5">
                <p className="text-[12px] text-[var(--text-muted)]">Study &amp; learning</p>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {formatDuration(domain.studyMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">{domain.studyCount} entries</p>
              </div>
              <div className="app-surface-card rounded-2xl p-3.5">
                <p className="text-[12px] text-[var(--text-muted)]">Sleep &amp; rest</p>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {formatDuration(domain.sleepMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">{domain.sleepCount} entries</p>
              </div>
              <div className="app-surface-card rounded-2xl p-3.5">
                <p className="text-[12px] text-[var(--text-muted)]">Physical activity</p>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {formatDuration(domain.physicalMinutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">{domain.physicalCount} entries</p>
              </div>
            </section>

            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start">
              {domain.appBreakdown.length > 0 && (
                <section className="app-surface-card rounded-3xl p-4 lg:p-5">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
                    Digital app records
                  </h2>
                  <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                    {domain.appBreakdown.map((item) => (
                      <div key={item.appName} className="py-2.5 flex items-center justify-between text-[13px]">
                        <span className="text-[var(--text-primary)]">{item.appName}</span>
                        <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                          {item.count}× · {formatDuration(item.minutes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {frequency.length > 0 && (
                <section className="app-surface-card rounded-3xl p-4 lg:p-5">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
                    Frequent activities
                  </h2>
                  <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                    {frequency.map((item) => (
                      <div key={`${item.title}-${item.categoryName}`} className="py-2.5 flex items-center justify-between gap-2 text-[13px]">
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--text-primary)] truncate">{item.title}</p>
                          <p className="text-[11.5px] text-[var(--text-muted)] truncate">{item.categoryName}</p>
                        </div>
                        <span className="font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                          {item.count}× · {formatDuration(item.totalMinutes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
