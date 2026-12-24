import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import {
  calculateDailyMetrics,
  getActivitiesForDate,
} from '../utils/activityCalculations';
import {
  formatDateHeading,
  formatDuration,
  formatMonthYear,
  getBrowserTimezone,
  getMonthCalendarCells,
  getTodayDateString,
} from '../utils/timeUtils';
import type { ActivityRecord, AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { ActivityDetailSheet } from '../components/ActivityDetailSheet';
import { EmptyState } from '../components/States';

interface CalendarPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage({
  currentRoute,
  onNavigate,
}: CalendarPageProps) {
  const { activities, allCategories } = useData();

  const today = getTodayDateString(getBrowserTimezone());
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewYear, setViewYear] = useState(() => Number.parseInt(today.slice(0, 4), 10));
  const [viewMonth, setViewMonth] = useState(() => Number.parseInt(today.slice(5, 7), 10) - 1);
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  const cells = useMemo(() => getMonthCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

  // Precompute record counts per date in the visible month
  const dayStatsMap = useMemo(() => {
    const map = new Map<string, { count: number; recordedMinutes: number }>();
    for (const dateStr of cells) {
      if (!dateStr) continue;
      const metrics = calculateDailyMetrics(activities, dateStr, allCategories);
      if (metrics.totalActivities > 0) {
        map.set(dateStr, {
          count: metrics.totalActivities,
          recordedMinutes: metrics.recordedMinutes,
        });
      }
    }
    return map;
  }, [activities, allCategories, cells]);

  const selectedMetrics = useMemo(
    () => calculateDailyMetrics(activities, selectedDate, allCategories),
    [activities, selectedDate, allCategories],
  );

  const selectedActivities = useMemo(
    () => getActivitiesForDate(activities, selectedDate),
    [activities, selectedDate],
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              Calendar
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
              Tap any date to inspect its log
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(today);
              setViewYear(Number.parseInt(today.slice(0, 4), 10));
              setViewMonth(Number.parseInt(today.slice(5, 7), 10) - 1);
            }}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[12.5px] font-medium text-[var(--text-primary)]"
          >
            Today
          </button>
        </div>

        {/* Monthly Grid Card */}
        <section className="app-surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-primary)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
              {formatMonthYear(viewYear, viewMonth)}
            </h2>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-primary)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((day) => (
              <span key={day} className="text-[11px] font-medium text-[var(--text-muted)] py-1">
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((dateStr, idx) => {
              if (!dateStr) return <div key={`empty-${idx}`} className="min-h-[46px]" />;
              const dayNum = Number.parseInt(dateStr.slice(8, 10), 10);
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === today;
              const stat = dayStatsMap.get(dateStr);
              const barOpacity = stat
                ? Math.min(1, 0.35 + (stat.recordedMinutes / 720) * 0.65)
                : 0;

              return (
                <motion.button
                  key={dateStr}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setSelectedDate(dateStr)}
                  aria-label={`${formatDateHeading(dateStr)}${stat ? `, ${stat.count} records` : ', no records'}`}
                  aria-pressed={isSelected}
                  className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-primary)] text-white font-semibold'
                      : isToday
                        ? 'bg-[var(--bg-elevated)] text-[var(--accent-primary)] font-semibold border border-[var(--accent-primary)]/40'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                  }`}
                >
                  <span className="text-[13.5px] tabular-nums leading-none">{dayNum}</span>
                  <div className="h-1.5 mt-1 flex items-center justify-center">
                    {stat && (
                      <span
                        className="w-4 h-[3px] rounded-full"
                        style={{
                          backgroundColor: isSelected ? '#FFFFFF' : 'var(--accent-secondary)',
                          opacity: isSelected ? 0.9 : barOpacity,
                        }}
                      />
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
            <span>Subtle bar indicates recorded entries</span>
            <span className="tabular-nums">{dayStatsMap.size} active days</span>
          </div>
        </section>

        {/* Selected Date Summary */}
        <section className="app-surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                {formatDateHeading(selectedDate)}
              </h2>
              <p className="text-[12px] text-[var(--text-muted)] tabular-nums mt-0.5">
                Recorded {formatDuration(selectedMetrics.recordedMinutes)} · Not Recorded{' '}
                {formatDuration(selectedMetrics.unrecordedMinutes)}
              </p>
            </div>
          </div>

          {selectedActivities.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No entries recorded"
              description="No activities were recorded for this date."
            />
          ) : (
            <ActivityTimeline
              activities={selectedActivities}
              categories={allCategories}
              onSelect={setSelectedActivity}
            />
          )}
        </section>
      </div>

      <ActivityDetailSheet
        activity={selectedActivity}
        categories={allCategories}
        allActivities={activities}
        readOnly
        onClose={() => setSelectedActivity(null)}
      />
    </MobileShell>
  );
}
