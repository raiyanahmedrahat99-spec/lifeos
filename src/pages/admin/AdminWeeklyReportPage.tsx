import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { getAccountRefId, getUserDisplayLabel } from '../../utils/userRefUtils';
import { generateSmartReportDraft } from '../../utils/suggestionEngine';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { calculateDailyMetrics, calculateWeeklyMetrics } from '../../utils/activityCalculations';
import {
  MINUTES_PER_DAY,
  addDays,
  formatDateHeading,
  formatDuration,
  formatMonthYear,
  getBrowserTimezone,
  getCalendarWeekDates,
  getTodayDateString,
  parseDateString,
} from '../../utils/timeUtils';
import type { AppRoute, CategoryBreakdownItem, ReportPeriodType } from '../../types';
import { AdminShell } from '../../layouts/AdminShell';
import { AnimatedProgressBar } from '../../components/AnimatedProgressBar';
import { ConfirmDialog } from '../../components/ConfirmDialog';

interface AdminWeeklyReportPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

function getMonthDates(year: number, monthIndex: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const list: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    list.push(
      `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    );
  }
  return list;
}

function formatCreatedDate(value: unknown): string {
  if (!value) return 'Just now';
  let dateObj: Date | null = null;
  if (value instanceof Date) {
    dateObj = value;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    dateObj = (value as { toDate: () => Date }).toDate();
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    dateObj = new Date((value as { seconds: number }).seconds * 1000);
  }
  if (!dateObj || Number.isNaN(dateObj.getTime())) return 'Just now';
  return dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AdminWeeklyReportPage({ currentRoute, onNavigate }: AdminWeeklyReportPageProps) {
  const {
    activities,
    allCategories,
    targetUserProfile,
    availableUsers,
    selectAdminTargetUser,
    feedbackReports,
    sendFeedbackReport,
    removeFeedbackReport,
    error,
    refreshing,
    refreshData,
  } = useData();
  const { showToast } = useToast();

  const handleRefresh = async () => {
    const ok = await refreshData();
    if (ok) {
      showToast('Users and data refreshed.', 'success');
    } else {
      showToast('Unable to refresh data.', 'error');
    }
  };

  const today = getTodayDateString(getBrowserTimezone());
  const todayParsed = parseDateString(today);

  const [periodType, setPeriodType] = useState<ReportPeriodType>('weekly');
  const [anchorDate, setAnchorDate] = useState(today);
  const [monthCursor, setMonthCursor] = useState({
    year: todayParsed.getUTCFullYear(),
    month: todayParsed.getUTCMonth(),
  });

  const [summaryText, setSummaryText] = useState('');
  const [suggestionsText, setSuggestionsText] = useState('');
  const [insightTags, setInsightTags] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);

  const weekDates = useMemo(() => getCalendarWeekDates(anchorDate), [anchorDate]);
  const weekly = useMemo(
    () => calculateWeeklyMetrics(activities, weekDates[6], allCategories, weekDates),
    [activities, weekDates, allCategories],
  );

  const monthly = useMemo(() => {
    const dates = getMonthDates(monthCursor.year, monthCursor.month);
    const metaMap = new Map(allCategories.map((c) => [c.id, c]));
    let totalRecordedMinutes = 0;
    let completedCount = 0;
    let daysWithRecords = 0;
    const catTotals = new Map<string, { name: string; minutes: number; count: number }>();
    const dailyBreakdown: Array<{
      date: string;
      label: string;
      recordedMinutes: number;
      coveragePercent: number;
      count: number;
    }> = [];

    for (const date of dates) {
      const m = calculateDailyMetrics(activities, date, allCategories);
      totalRecordedMinutes += m.recordedMinutes;
      completedCount += m.completedCount;
      if (m.totalActivities > 0) daysWithRecords += 1;
      for (const item of m.categoryBreakdown) {
        const cur = catTotals.get(item.categoryId) ?? {
          name: item.categoryName,
          minutes: 0,
          count: 0,
        };
        cur.minutes += item.minutes;
        cur.count += item.count;
        catTotals.set(item.categoryId, cur);
      }
      dailyBreakdown.push({
        date,
        label: String(Number(date.slice(8, 10))),
        recordedMinutes: m.recordedMinutes,
        coveragePercent: m.coveragePercent,
        count: m.totalActivities,
      });
    }

    const totalDays = dates.length;
    const totalAvailableMinutes = totalDays * MINUTES_PER_DAY;
    const coveragePercent =
      totalAvailableMinutes > 0
        ? Math.round((totalRecordedMinutes / totalAvailableMinutes) * 1000) / 10
        : 0;
    const averageDailyRecordedMinutes = Math.round(totalRecordedMinutes / Math.max(totalDays, 1));

    const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catTotals.entries())
      .map(([categoryId, data]) => {
        const meta = metaMap.get(categoryId);
        return {
          categoryId,
          categoryName: data.name || meta?.name || 'Other Activities',
          colorHex: meta?.colorHex || '#8E9EB3',
          iconKey: meta?.iconKey || 'layers',
          minutes: data.minutes,
          percentageOfRecorded:
            totalRecordedMinutes > 0
              ? Math.round((data.minutes / totalRecordedMinutes) * 1000) / 10
              : 0,
          count: data.count,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    return {
      dates,
      monthLabel: formatMonthYear(monthCursor.year, monthCursor.month),
      totalDays,
      totalRecordedMinutes,
      coveragePercent,
      completedCount,
      daysWithRecords,
      averageDailyRecordedMinutes,
      dailyBreakdown,
      categoryBreakdown,
    };
  }, [activities, allCategories, monthCursor.month, monthCursor.year]);

  const activePeriodLabel =
    periodType === 'weekly'
      ? `${formatDateHeading(weekly.startDate)} – ${formatDateHeading(weekly.endDate)}`
      : monthly.monthLabel;

  const activeStats =
    periodType === 'weekly'
      ? {
          totalRecordedMinutes: weekly.totalRecordedMinutes,
          coveragePercent: weekly.weeklyCoveragePercent,
          totalAvailableHours: 168,
          daysWithRecords: weekly.daysWithRecords,
          totalDays: 7,
          completedCount: weekly.completedCount,
          avgDailyMinutes: weekly.averageDailyRecordedMinutes,
          dailyBreakdown: weekly.dailyBreakdown,
          categoryBreakdown: weekly.categoryBreakdown,
        }
      : {
          totalRecordedMinutes: monthly.totalRecordedMinutes,
          coveragePercent: monthly.coveragePercent,
          totalAvailableHours: monthly.totalDays * 24,
          daysWithRecords: monthly.daysWithRecords,
          totalDays: monthly.totalDays,
          completedCount: monthly.completedCount,
          avgDailyMinutes: monthly.averageDailyRecordedMinutes,
          dailyBreakdown: monthly.dailyBreakdown,
          categoryBreakdown: monthly.categoryBreakdown,
        };

  const activeDates = periodType === 'weekly' ? weekDates : monthly.dates;
  const activeRefId = targetUserProfile ? getAccountRefId(targetUserProfile.uid) : '';
  const activeDisplayName = targetUserProfile ? getUserDisplayLabel(targetUserProfile) : '';

  const handleRecipientChange = (nextUid: string) => {
    if (!nextUid || nextUid === targetUserProfile?.uid) return;
    selectAdminTargetUser(nextUid);
    // Safety guard: never carry one user's unsent draft over to a different user
    setSummaryText('');
    setSuggestionsText('');
    setInsightTags([]);
  };

  const handleAutoGenerateDraft = () => {
    if (!targetUserProfile) {
      showToast('Select a user first.', 'error');
      return;
    }
    const draft = generateSmartReportDraft({
      periodType,
      periodLabel: activePeriodLabel,
      dates: activeDates,
      activities,
      categories: allCategories,
      totalRecordedMinutes: activeStats.totalRecordedMinutes,
      coveragePercent: activeStats.coveragePercent,
      daysWithRecords: activeStats.daysWithRecords,
      completedCount: activeStats.completedCount,
      avgDailyMinutes: activeStats.avgDailyMinutes,
      categoryBreakdown: activeStats.categoryBreakdown,
    });
    setSummaryText(draft.summary);
    setSuggestionsText(draft.suggestions);
    setInsightTags(draft.tags);
    showToast('Summary & suggestions drafted from user data.', 'info');
  };

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!targetUserProfile) {
      showToast('Select a user first.', 'error');
      return;
    }
    if (!summaryText.trim() && !suggestionsText.trim()) {
      showToast('Write or auto-generate a summary or suggestion first.', 'error');
      return;
    }

    setSending(true);
    try {
      await sendFeedbackReport({
        periodType,
        periodLabel: activePeriodLabel,
        summary: summaryText.trim(),
        suggestions: suggestionsText.trim(),
      });
      setSummaryText('');
      setSuggestionsText('');
      setInsightTags([]);
      showToast(
        `${periodType === 'weekly' ? 'Weekly' : 'Monthly'} report sent to ${activeDisplayName} (${activeRefId}).`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send report.', 'error');
    } finally {
      setSending(false);
    }
  };

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const nextDate = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: nextDate.getUTCFullYear(), month: nextDate.getUTCMonth() };
    });
  };

  return (
    <AdminShell currentRoute={currentRoute} onNavigate={onNavigate}>
      <div className="pt-4 lg:pt-0 pb-6 flex flex-col gap-4 lg:gap-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-[22px] lg:text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
              {periodType === 'weekly' ? 'Weekly report' : 'Monthly report'}
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
              {targetUserProfile
                ? `${activeDisplayName} · ${activeRefId}`
                : 'Select a user below'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/admin/users')}
            className="lg:hidden min-h-[40px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
            <span>Users ({availableUsers.length})</span>
          </button>
        </div>

        {/* Desktop Control Strip (stacked on mobile, balanced 3-part row on PC) */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch">
        {/* Always-Visible Recipient Selector (shows users, empty state, or real Firestore error) */}
        <div className="app-surface-card rounded-2xl p-3 flex flex-col justify-center gap-2 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="report-recipient-select"
              className="text-[11.5px] font-medium text-[var(--text-muted)]"
            >
              Send to user ({availableUsers.length})
            </label>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="min-h-[28px] px-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-60"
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
              id="report-recipient-select"
              value={targetUserProfile?.uid || ''}
              onChange={(e) => handleRecipientChange(e.target.value)}
              className="app-input w-full min-h-[42px] rounded-xl px-3 text-[13.5px]"
            >
              {availableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {getUserDisplayLabel(u)} · {getAccountRefId(u.uid)}
                </option>
              ))}
            </select>
          ) : !error ? (
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl px-3 py-2.5">
              No verified users yet. Once a user signs up and verifies their email, they will appear here automatically.
            </p>
          ) : null}
        </div>

        {/* Weekly / Monthly Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] lg:col-span-3 lg:self-center">
          <button
            type="button"
            onClick={() => setPeriodType('weekly')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              periodType === 'weekly'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setPeriodType('monthly')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              periodType === 'monthly'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Monthly
          </button>
        </div>

        {/* Period Selector */}
        <div className="app-surface-card rounded-2xl p-2 flex items-center gap-2 lg:col-span-4 lg:self-center">
          <button
            type="button"
            aria-label={periodType === 'weekly' ? 'Previous week' : 'Previous month'}
            onClick={() =>
              periodType === 'weekly' ? setAnchorDate((d) => addDays(d, -7)) : shiftMonth(-1)
            }
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 text-center min-w-0">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums truncate">
              {periodType === 'weekly' ? formatDateHeading(weekly.startDate) : monthly.monthLabel}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {periodType === 'weekly'
                ? `to ${formatDateHeading(weekly.endDate)}`
                : `${monthly.totalDays} days`}
            </p>
          </div>
          <button
            type="button"
            aria-label={periodType === 'weekly' ? 'Next week' : 'Next month'}
            onClick={() =>
              periodType === 'weekly' ? setAnchorDate((d) => addDays(d, 7)) : shiftMonth(1)
            }
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-secondary)] flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        </div>

        {/* Main Workspace: Composer + Analytics side-by-side on desktop */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
        {/* Summary Metrics */}
        <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-start-1 lg:col-span-7">
          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-[12px] text-[var(--text-muted)]">
                {periodType === 'weekly' ? 'Weekly recorded' : 'Monthly recorded'}
              </p>
              <p className="font-mono text-[20px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(activeStats.totalRecordedMinutes)}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[var(--text-muted)]">
                Coverage (of {activeStats.totalAvailableHours}h)
              </p>
              <p className="font-mono text-[20px] font-semibold tabular-nums text-[var(--accent-secondary)]">
                {activeStats.coveragePercent.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="pt-3">
            <AnimatedProgressBar
              key={`${periodType}-${activePeriodLabel}`}
              value={activeStats.coveragePercent}
              gradient="linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)"
              height="md"
              delay={0.08}
              duration={0.95}
              showTip
              ariaLabel="Report coverage progress"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 text-center">
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {activeStats.daysWithRecords}/{activeStats.totalDays}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Days logged</p>
            </div>
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {activeStats.completedCount}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Completed</p>
            </div>
            <div>
              <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(activeStats.avgDailyMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Daily avg</p>
            </div>
          </div>
        </section>

        {/* Send Report & Suggestions to Selected User */}
        <form onSubmit={handleSendReport} className="app-surface-card rounded-3xl p-4 lg:p-5 flex flex-col gap-3 lg:col-start-8 lg:col-span-5 lg:row-start-1 lg:row-span-4 lg:sticky lg:top-[84px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Send report &amp; suggestions
              </h2>
              <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                {targetUserProfile
                  ? `Delivers live to ${activeDisplayName} (${activeRefId})`
                  : 'Select a user to send feedback'}
              </p>
            </div>
            <button
              type="button"
              disabled={!targetUserProfile}
              onClick={handleAutoGenerateDraft}
              className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11.5px] font-semibold text-[var(--accent-secondary)] inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-generate
            </button>
          </div>

          {insightTags.length > 0 && (
            <div className="text-[11.5px] text-[var(--text-secondary)] flex flex-wrap gap-x-2 gap-y-1">
              <span className="text-[var(--text-muted)]">Detected:</span>
              {insightTags.map((tag) => (
                <span key={tag} className="font-medium text-[var(--accent-secondary)]">
                  · {tag}
                </span>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="report-summary" className="block text-[12px] text-[var(--text-secondary)] mb-1">
              Progress summary ({periodType === 'weekly' ? 'Weekly' : 'Monthly'})
            </label>
            <textarea
              id="report-summary"
              rows={3}
              maxLength={2000}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="Tap Auto-generate or write a short progress summary..."
              className="app-input w-full rounded-xl p-3 text-[13.5px] resize-none"
            />
          </div>

          <div>
            <label htmlFor="report-suggestions" className="block text-[12px] text-[var(--text-secondary)] mb-1">
              Suggestions &amp; next steps
            </label>
            <textarea
              id="report-suggestions"
              rows={4}
              maxLength={2000}
              value={suggestionsText}
              onChange={(e) => setSuggestionsText(e.target.value)}
              placeholder="Tap Auto-generate for data-based suggestions, then edit if needed..."
              className="app-input w-full rounded-xl p-3 text-[13.5px] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !targetUserProfile}
            className="w-full min-h-[46px] rounded-xl text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            style={{
              background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
              boxShadow: '0 8px 20px rgba(77, 141, 255, 0.25)',
            }}
          >
            <Send className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {sending
                ? 'Sending...'
                : targetUserProfile
                  ? `Send ${periodType} report to ${activeRefId}`
                  : `Send ${periodType} report`}
            </span>
          </button>
        </form>

        {/* Chart */}
        <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-start-1 lg:col-span-7">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            Recorded time by day
          </h2>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeStats.dailyBreakdown} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval={periodType === 'monthly' ? 4 : 0}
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
                  maxBarSize={periodType === 'monthly' ? 12 : 28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category Totals */}
        <section className="app-surface-card rounded-3xl p-4 lg:p-5 lg:col-start-1 lg:col-span-7">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            Category distribution
          </h2>
          <p className="text-[11.5px] text-[var(--text-muted)] mb-3">
            Percentage of recorded time ({formatDuration(activeStats.totalRecordedMinutes)})
          </p>
          {activeStats.categoryBreakdown.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              No completed records in this window.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {activeStats.categoryBreakdown.map((item, idx) => (
                <div key={`${activePeriodLabel}-${item.categoryId}`}>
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
                    ariaLabel={`${item.categoryName} distribution`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sent Reports History */}
        {feedbackReports.length > 0 && (
          <section className="app-surface-card rounded-3xl p-4 lg:p-5 flex flex-col gap-3 lg:col-start-1 lg:col-span-7">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Sent reports &amp; feedback
            </h2>
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {feedbackReports.map((rep) => (
                <div key={rep.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[var(--accent-secondary)] uppercase tracking-wide">
                        {rep.periodType === 'weekly' ? 'Weekly' : 'Monthly'} · {rep.periodLabel}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Sent {formatCreatedDate(rep.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete report"
                      onClick={() => setDeletingReportId(rep.id)}
                      className="min-w-[34px] min-h-[34px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {rep.summary && (
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                      {rep.summary}
                    </p>
                  )}
                  {rep.suggestions && (
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                      <span className="font-semibold text-[var(--text-primary)]">Suggestions: </span>
                      {rep.suggestions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deletingReportId)}
        title="Delete sent report?"
        description="This removes the report from the user's Insights inbox."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deletingReportId) return;
          const id = deletingReportId;
          setDeletingReportId(null);
          try {
            await removeFeedbackReport(id);
            showToast('Report deleted.', 'info');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Unable to delete report.', 'error');
          }
        }}
        onCancel={() => setDeletingReportId(null)}
      />
    </AdminShell>
  );
}
