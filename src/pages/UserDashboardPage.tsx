import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  MessageSquareText,
  Plus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useLiveClock } from '../hooks/useLiveClock';
import {
  calculateDailyMetrics,
  getActivitiesForDate,
} from '../utils/activityCalculations';
import {
  calculateDailyGoalProgress,
  calculateStreakMetrics,
  loadUserDailyGoals,
  resetUserDailyGoals,
  saveUserDailyGoals,
  type DailyGoalConfig,
} from '../utils/goalsAndStreakUtils';
import {
  MINUTES_PER_DAY,
  formatDateHeading,
  formatDuration,
  formatTimeByMode,
  getLocalDateParts,
  getGreetingPeriod,
} from '../utils/timeUtils';
import { useTimeFormat } from '../hooks/useTimeFormat';
import type { ActivityRecord, AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { AnimatedProgressBar } from '../components/AnimatedProgressBar';
import { DailyRingChart } from '../components/DailyRingChart';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { ActivityDetailSheet } from '../components/ActivityDetailSheet';
import { CategoryIcon } from '../components/CategoryIcon';
import { GoalsAndStreakCard } from '../components/GoalsAndStreakCard';
import { EditGoalsSheet } from '../components/EditGoalsSheet';
import { DashboardSkeleton, EmptyState } from '../components/States';
import { PRIMARY_USER_DEFAULT_NAME } from '../config/categories';
import { useToast } from '../contexts/ToastContext';

interface UserDashboardPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const DAY_ORB_IMAGE_SRC = '/src/assets/images/day_orb_sculpture_1798089188480.jpg';

function GreetingOrb3D({ period }: { period: string }) {
  const [imgFailed, setImgFailed] = useState(false);
  const isMorning = period === 'Good Morning';
  const isAfternoon = period === 'Good Afternoon';
  const isEvening = period === 'Good Evening';

  const fallbackGradient = isMorning
    ? 'radial-gradient(circle at 32% 28%, #FFE09E 0%, #F4A950 48%, #9B5A1F 100%)'
    : isAfternoon
      ? 'radial-gradient(circle at 32% 28%, #9BE8FF 0%, #4D8DFF 52%, #1E3E8C 100%)'
      : isEvening
        ? 'radial-gradient(circle at 32% 28%, #C4B5FD 0%, #6366F1 50%, #24225F 100%)'
        : 'radial-gradient(circle at 32% 28%, #DCE6F7 0%, #6E82A8 50%, #1F2A44 100%)';

  return (
    <motion.div
      aria-hidden="true"
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
      className="relative w-16 h-16 rounded-[20px] shrink-0 hero-3d-orb overflow-hidden border border-white/15 bg-[#0C1526]"
    >
      {!imgFailed ? (
        <img
          src={DAY_ORB_IMAGE_SRC}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-105"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div
            className="w-9 h-9 rounded-full"
            style={{
              background: fallbackGradient,
              boxShadow: '0 6px 18px rgba(0,0,0,0.35), 0 1px 0 rgba(255,255,255,0.4) inset',
            }}
          />
        </div>
      )}
    </motion.div>
  );
}

export function UserDashboardPage({
  currentRoute,
  onNavigate,
}: UserDashboardPageProps) {
  const { profile, greetingBoundaries } = useAuth();
  const { showToast } = useToast();
  const { timeFormat } = useTimeFormat();
  const {
    activities,
    allCategories,
    reflections,
    feedbackReports,
    loading,
    openQuickAdd,
    editActivity,
    deleteActivity,
  } = useData();

  const userName = (profile?.displayName || PRIMARY_USER_DEFAULT_NAME).trim();
  const displayLabel = userName || 'Personal User';
  const clock = useLiveClock(userName, greetingBoundaries);
  const periodLabel = getGreetingPeriod(clock.hour, greetingBoundaries);

  const localParts = getLocalDateParts(clock.now, clock.timeZone);
  const elapsedDayMinutes = localParts.hour * 60 + localParts.minute;
  const elapsedDayPercent = (elapsedDayMinutes / MINUTES_PER_DAY) * 100;

  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);
  const [editGoalsOpen, setEditGoalsOpen] = useState(false);

  const storageUid = profile?.uid || 'guest';
  const [dailyGoals, setDailyGoals] = useState<DailyGoalConfig[]>(() =>
    loadUserDailyGoals(storageUid),
  );

  useEffect(() => {
    setDailyGoals(loadUserDailyGoals(storageUid));
  }, [storageUid]);

  const todayReflection = useMemo(
    () => reflections.find((r) => r.reflectionDate === clock.todayDateStr) || null,
    [reflections, clock.todayDateStr],
  );

  const todayActivities = useMemo(
    () => getActivitiesForDate(activities, clock.todayDateStr),
    [activities, clock.todayDateStr],
  );

  const todayMetrics = useMemo(
    () => calculateDailyMetrics(activities, clock.todayDateStr, allCategories),
    [activities, clock.todayDateStr, allCategories],
  );

  const streakMetrics = useMemo(
    () => calculateStreakMetrics(activities, clock.todayDateStr),
    [activities, clock.todayDateStr],
  );

  const goalsProgress = useMemo(
    () => calculateDailyGoalProgress(activities, dailyGoals, clock.todayDateStr),
    [activities, dailyGoals, clock.todayDateStr],
  );

  const totalEntries = Math.max(todayMetrics.totalActivities, 1);
  const completedShare = (todayMetrics.completedCount / totalEntries) * 100;
  const plannedShare = (todayMetrics.plannedCount / totalEntries) * 100;
  const skippedShare = (todayMetrics.skippedCount / totalEntries) * 100;

  const recentActivities = useMemo(() => {
    return [...activities]
      .sort((a, b) => {
        const dateDiff = b.activityDate.localeCompare(a.activityDate);
        if (dateDiff !== 0) return dateDiff;
        return b.startTime.localeCompare(a.startTime);
      })
      .slice(0, 5);
  }, [activities]);

  const hasReflection = Boolean(
    todayReflection &&
      (todayReflection.wentWell || todayReflection.toImprove || todayReflection.personalNotes),
  );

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
        {loading && activities.length === 0 ? (
          <DashboardSkeleton />
        ) : (
          <>
            {/* Dimensional 3D Greeting Hero (No Log Out button — moved to Profile) */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="hero-3d-card rounded-[28px] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-[29px] font-bold tracking-tight text-[var(--text-primary)] leading-[1.08]">
                    {userName ? `${periodLabel},` : `${periodLabel}.`}
                  </h1>
                  {userName ? (
                    <>
                      <p className="font-display text-[22px] font-semibold tracking-tight text-[var(--accent-secondary)] leading-[1.15] mt-0.5 truncate">
                        {userName}
                      </p>
                      <p className="text-[12.5px] text-[var(--text-secondary)] mt-1.5 leading-snug">
                        {periodLabel === 'Good Morning'
                          ? 'A fresh start to organize your day.'
                          : periodLabel === 'Good Afternoon'
                            ? 'Keep your momentum steady today.'
                            : periodLabel === 'Good Evening'
                              ? 'Review your day and wrap up calmly.'
                              : 'Quiet hours — log what you completed.'}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[12.5px] text-[var(--text-secondary)] mt-1.5 leading-snug">
                        {periodLabel === 'Good Morning'
                          ? 'A fresh start to organize your day.'
                          : periodLabel === 'Good Afternoon'
                            ? 'Keep your momentum steady today.'
                            : periodLabel === 'Good Evening'
                              ? 'Review your day and wrap up calmly.'
                              : 'Quiet hours — log what you completed.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('/user/profile')}
                        className="text-[11.5px] font-medium text-[var(--accent-secondary)] mt-1 hover:underline"
                      >
                        Set your name in Profile
                      </button>
                    </>
                  )}
                </div>
                <GreetingOrb3D period={periodLabel} />
              </div>

              <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {clock.dateText}
                  </p>
                  <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                    {clock.timeZone}
                  </p>
                </div>
                <span className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                  {clock.timeText}
                </span>
              </div>

              {/* Animated Daily Progress: Logged vs Remaining */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                  <span className="text-[var(--text-secondary)]">
                    Today&apos;s activity progress
                  </span>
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
                  delay={0.12}
                  duration={1.05}
                  markerPercent={elapsedDayPercent}
                  showTip
                  ariaLabel="Today's activity progress"
                />
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-1.5">
                  <span>{formatDuration(todayMetrics.recordedMinutes)} done</span>
                  <span>{formatDuration(todayMetrics.unrecordedMinutes)} remaining</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openQuickAdd(clock.todayDateStr)}
                className="mt-4 w-full min-h-[46px] rounded-2xl text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                style={{
                  background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
                  boxShadow: '0 8px 20px rgba(77, 141, 255, 0.28)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Log activity</span>
              </button>
            </motion.section>

            {/* Profile Summary */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => onNavigate('/user/profile')}
              className="w-full app-surface-card rounded-3xl p-3.5 flex items-center gap-3.5 text-left active:scale-[0.99] transition-transform"
            >
              <ProfileAvatar name={displayLabel} photoUrl="" size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                  {displayLabel}
                </p>
                <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                  Personal User · Manage name &amp; account
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </motion.button>

            {/* Latest Admin Report & Suggestions (shown only when a report exists) */}
            {feedbackReports.length > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onNavigate('/user/insights')}
                className="w-full app-surface-card rounded-3xl p-4 flex items-start gap-3 text-left active:scale-[0.99] transition-transform"
              >
                <div className="w-10 h-10 rounded-2xl bg-[rgba(77,141,255,0.14)] border border-[rgba(77,141,255,0.25)] flex items-center justify-center shrink-0">
                  <MessageSquareText className="w-5 h-5 text-[var(--accent-secondary)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">
                    Latest {feedbackReports[0].periodType} report
                  </p>
                  <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate mt-0.5">
                    {feedbackReports[0].summary || feedbackReports[0].suggestions}
                  </p>
                  <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                    {feedbackReports[0].periodLabel} · Tap to read feedback
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-1" aria-hidden="true" />
              </motion.button>
            )}

            {/* Today Overview + Live Status Progress Bars */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="app-surface-card rounded-3xl p-4"
            >
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                    Today overview
                  </h2>
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    Summary of today&apos;s entries
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/user/calendar')}
                  aria-label="Open calendar"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <CalendarDays className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pb-3.5 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-[12px] text-[var(--text-secondary)]">Recorded today</p>
                  <p className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
                    <AnimatedNumber
                      value={todayMetrics.recordedMinutes}
                      formatter={(v) => formatDuration(v)}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-secondary)]">Not Recorded</p>
                  <p className="font-display text-[22px] font-bold text-[var(--text-secondary)] mt-0.5">
                    <AnimatedNumber
                      value={todayMetrics.unrecordedMinutes}
                      formatter={(v) => formatDuration(v)}
                    />
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-3.5">
                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-medium text-[var(--status-success)]">Completed</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {todayMetrics.completedCount} · {todayMetrics.totalActivities > 0 ? completedShare.toFixed(0) : 0}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    value={todayMetrics.totalActivities > 0 ? completedShare : 0}
                    color="var(--status-success)"
                    height="sm"
                    delay={0.14}
                    duration={0.9}
                    showTip
                    ariaLabel="Completed activities share"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-medium text-[var(--accent-primary)]">Planned</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {todayMetrics.plannedCount} · {todayMetrics.totalActivities > 0 ? plannedShare.toFixed(0) : 0}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    value={todayMetrics.totalActivities > 0 ? plannedShare : 0}
                    color="var(--accent-primary)"
                    height="sm"
                    delay={0.22}
                    duration={0.9}
                    showTip
                    ariaLabel="Planned activities share"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-medium text-[var(--status-warning)]">Skipped</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {todayMetrics.skippedCount} · {todayMetrics.totalActivities > 0 ? skippedShare.toFixed(0) : 0}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    value={todayMetrics.totalActivities > 0 ? skippedShare : 0}
                    color="var(--status-warning)"
                    height="sm"
                    delay={0.3}
                    duration={0.9}
                    showTip
                    ariaLabel="Skipped activities share"
                  />
                </div>
              </div>
            </motion.section>

            {/* Consistency Streak & Daily Goals */}
            <GoalsAndStreakCard
              streak={streakMetrics}
              goalsProgress={goalsProgress}
              userKey={storageUid}
              onEditGoals={() => setEditGoalsOpen(true)}
            />

            {/* Daily 24-Hour Ring Visualization */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.11, ease: [0.16, 1, 0.3, 1] }}
              className="app-surface-card rounded-3xl p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  24-hour coverage
                </h2>
                <span className="text-[12.5px] font-mono tabular-nums text-[var(--accent-secondary)]">
                  {todayMetrics.coveragePercent.toFixed(1)}%
                </span>
              </div>

              <div className="flex flex-col items-center py-2">
                <DailyRingChart
                  recordedMinutes={todayMetrics.recordedMinutes}
                  unrecordedMinutes={todayMetrics.unrecordedMinutes}
                  coveragePercent={todayMetrics.coveragePercent}
                  categoryBreakdown={todayMetrics.categoryBreakdown}
                />
              </div>

              <div className="mt-3">
                <div className="relative h-3 w-full rounded-full overflow-hidden bg-[var(--ring-track)]">
                  {todayMetrics.mergedIntervals.map((seg, i) => (
                    <motion.div
                      key={`${seg.startMin}-${seg.endMin}-${i}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3 }}
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{
                        left: `${(seg.startMin / 1440) * 100}%`,
                        width: `${Math.max(((seg.endMin - seg.startMin) / 1440) * 100, 0.9)}%`,
                        background: 'linear-gradient(90deg, #4D8DFF, #57D6E8)',
                      }}
                    />
                  ))}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-[2px] bg-white/80"
                    style={{ left: `${Math.min(99.5, Math.max(0.5, elapsedDayPercent))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-1.5">
                  <span>12 AM</span>
                  <span>6 AM</span>
                  <span>12 PM</span>
                  <span>6 PM</span>
                  <span>12 AM</span>
                </div>
              </div>
            </motion.section>

            {/* Today's Activity Timeline (read-only) */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Today&apos;s timeline
                </h2>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {todayActivities.length} {todayActivities.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {todayActivities.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No activities for today yet"
                  description="Tap Log activity to record your time using the Administrator's categories."
                />
              ) : (
                <ActivityTimeline
                  activities={todayActivities}
                  categories={allCategories}
                  onSelect={setSelectedActivity}
                />
              )}
            </section>

            {/* Category Breakdown */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Category breakdown
                </h2>
                <span className="text-[12px] font-mono tabular-nums text-[var(--text-secondary)]">
                  {formatDuration(todayMetrics.recordedMinutes)}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] mb-3.5">
                Based on today&apos;s completed time ({formatDuration(todayMetrics.recordedMinutes)}).
              </p>

              {todayMetrics.categoryBreakdown.length === 0 ? (
                <p className="text-[13px] text-[var(--text-secondary)] py-4 text-center">
                  No completed entries today yet.
                </p>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {todayMetrics.categoryBreakdown.map((item, idx) => (
                    <div key={item.categoryId} className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-8 h-8 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                          style={{ color: item.colorHex }}
                        >
                          <CategoryIcon iconKey={item.iconKey} className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                            {item.categoryName}
                          </p>
                          <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                            {item.count} {item.count === 1 ? 'activity' : 'activities'} ·{' '}
                            {item.percentageOfRecorded.toFixed(1)}%
                          </p>
                        </div>
                        <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                          {formatDuration(item.minutes)}
                        </span>
                      </div>
                      <AnimatedProgressBar
                        value={item.percentageOfRecorded}
                        color={item.colorHex}
                        height="sm"
                        delay={0.1 + idx * 0.06}
                        duration={0.95}
                        minVisiblePercent={2}
                        ariaLabel={`${item.categoryName} share`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="app-surface-card rounded-3xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Recent activity
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/user/history')}
                  className="min-h-[36px] inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--accent-primary)]"
                >
                  View history
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentActivities.length === 0 ? (
                <p className="text-[13px] text-[var(--text-secondary)] py-4 text-center">
                  Recent activities will appear here.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                  {recentActivities.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedActivity(item)}
                      className="py-3 flex items-center justify-between gap-3 text-left w-full hover:bg-[var(--bg-elevated)]/40 px-1 rounded-xl transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                          {item.title}
                        </p>
                        <p className="text-[12px] text-[var(--text-muted)] tabular-nums truncate mt-0.5">
                          {formatDateHeading(item.activityDate)} ·{' '}
                          {formatTimeByMode(item.startTime, timeFormat)} · {item.status}
                        </p>
                      </div>
                      <span className="font-mono text-[13px] font-medium tabular-nums text-[var(--text-secondary)] shrink-0">
                        {formatDuration(item.durationMinutes)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Daily Notes (Read-only display if Admin added notes) */}
            {hasReflection && todayReflection && (
              <section className="app-surface-card rounded-3xl p-4 flex flex-col gap-3">
                <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                  Daily notes
                </h2>
                {todayReflection.wentWell && (
                  <div>
                    <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Went well</p>
                    <p className="text-[13.5px] text-[var(--text-primary)] mt-0.5 leading-relaxed">
                      {todayReflection.wentWell}
                    </p>
                  </div>
                )}
                {todayReflection.toImprove && (
                  <div>
                    <p className="text-[11.5px] font-medium text-[var(--text-muted)]">To improve</p>
                    <p className="text-[13.5px] text-[var(--text-primary)] mt-0.5 leading-relaxed">
                      {todayReflection.toImprove}
                    </p>
                  </div>
                )}
                {todayReflection.personalNotes && (
                  <div>
                    <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Notes</p>
                    <p className="text-[13.5px] text-[var(--text-primary)] mt-0.5 leading-relaxed">
                      {todayReflection.personalNotes}
                    </p>
                  </div>
                )}
              </section>
            )}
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
          showToast('Activity deleted.', 'success');
        }}
      />

      <EditGoalsSheet
        open={editGoalsOpen}
        goals={dailyGoals}
        onClose={() => setEditGoalsOpen(false)}
        onSave={(nextGoals) => {
          const saved = saveUserDailyGoals(storageUid, nextGoals);
          setDailyGoals(saved);
          showToast('Daily goals saved.', 'success');
        }}
        onResetDefaults={() => {
          const defaults = resetUserDailyGoals(storageUid);
          setDailyGoals(defaults);
          showToast('Goals reset to defaults.', 'info');
        }}
      />
    </MobileShell>
  );
}
