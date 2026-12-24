import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Search,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import {
  calculateDailyMetrics,
  getActivitiesForDate,
  getDayCoverageState,
} from '../utils/activityCalculations';
import {
  addDays,
  formatDateHeading,
  formatDuration,
  getBrowserTimezone,
  getTodayDateString,
} from '../utils/timeUtils';
import type { ActivityRecord, ActivityStatus, AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { ActivityDetailSheet } from '../components/ActivityDetailSheet';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState } from '../components/States';

interface HistoryPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  initialDate?: string;
}

export function HistoryPage({
  currentRoute,
  onNavigate,
  initialDate,
}: HistoryPageProps) {
  const { activities, allCategories } = useData();

  const today = getTodayDateString(getBrowserTimezone());
  const [selectedDate, setSelectedDate] = useState(initialDate || today);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'All' | ActivityStatus>('All');
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  const dayActivities = useMemo(
    () => getActivitiesForDate(activities, selectedDate),
    [activities, selectedDate],
  );

  const dayMetrics = useMemo(
    () => calculateDailyMetrics(activities, selectedDate, allCategories),
    [activities, selectedDate, allCategories],
  );

  const coverageState = getDayCoverageState(dayMetrics);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dayActivities.filter((a) => {
      if (categoryFilter !== 'all' && a.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.title} ${a.categoryName} ${a.subcategoryName || ''} ${a.appName || ''} ${a.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dayActivities, searchQuery, categoryFilter, statusFilter]);

  const coverageLabel =
    coverageState === 'empty'
      ? 'No activity records'
      : coverageState === 'full'
        ? 'Fully recorded day'
        : 'Partially recorded day';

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
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              History
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
              Review any previous day
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/user/calendar')}
            className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Calendar className="w-4 h-4 text-[var(--accent-primary)]" />
            Calendar
          </button>
        </div>

        {/* Date Selector Bar */}
        <div className="app-surface-card rounded-2xl p-2 flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setSelectedDate((d) => addDays(d, -1))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-primary)] active:scale-[0.95] transition-transform"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 text-center">
            <label htmlFor="history-date-input" className="sr-only">
              Select date
            </label>
            <input
              id="history-date-input"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="w-full text-center bg-transparent text-[14px] font-semibold text-[var(--text-primary)] tabular-nums focus:outline-none min-h-[36px]"
            />
            <p className="text-[11px] text-[var(--text-muted)] -mt-1">
              {selectedDate === today ? 'Today · ' : ''}
              {formatDateHeading(selectedDate)}
            </p>
          </div>

          <button
            type="button"
            aria-label="Next day"
            onClick={() => setSelectedDate((d) => addDays(d, 1))}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-primary)] active:scale-[0.95] transition-transform"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Daily Summary Strip */}
        <section className="app-surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
              {coverageLabel}
            </span>
            <span className="text-[12px] font-mono tabular-nums text-[var(--text-secondary)]">
              {dayMetrics.coveragePercent.toFixed(1)}% covered
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(dayMetrics.recordedMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Recorded</p>
            </div>
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {formatDuration(dayMetrics.unrecordedMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Not Recorded</p>
            </div>
            <div>
              <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                {dayMetrics.totalActivities}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Entries</p>
            </div>
          </div>

          {dayMetrics.categoryBreakdown.length > 0 && (
            <div className="mt-3.5 pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-2">
              {dayMetrics.categoryBreakdown.slice(0, 4).map((item) => (
                <div key={item.categoryId} className="flex items-center gap-2.5 text-[12.5px]">
                  <CategoryIcon iconKey={item.iconKey} color={item.colorHex} className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 truncate text-[var(--text-secondary)]">
                    {item.categoryName}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                    {formatDuration(item.minutes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Search & Filters */}
        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity, app, or note..."
              className="app-input w-full min-h-[44px] rounded-xl pl-10 pr-3.5 text-[14px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="app-input min-h-[42px] rounded-xl px-3 text-[13px]"
            >
              <option value="all">All categories</option>
              {allCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ActivityStatus)}
              className="app-input min-h-[42px] rounded-xl px-3 text-[13px]"
            >
              <option value="All">All statuses</option>
              <option value="Completed">Completed</option>
              <option value="Planned">Planned</option>
              <option value="Skipped">Skipped</option>
            </select>
          </div>
        </div>

        {/* Daily Activity List */}
        <section className="app-surface-card rounded-3xl p-4">
          {filteredActivities.length === 0 ? (
            <EmptyState
              icon={Clock}
              title={dayActivities.length === 0 ? 'No records for this date' : 'No matching records'}
              description={
                dayActivities.length === 0
                  ? 'No entries were recorded for this date.'
                  : 'Try clearing your search query or adjusting filters.'
              }
            />
          ) : (
            <ActivityTimeline
              activities={filteredActivities}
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
