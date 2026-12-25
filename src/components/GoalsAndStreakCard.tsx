import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Flame, Pencil, Target, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import type { DailyGoalProgress, StreakMetrics } from '../utils/goalsAndStreakUtils';
import { formatDuration } from '../utils/timeUtils';
import { AnimatedNumber } from './AnimatedNumber';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { CategoryIcon } from './CategoryIcon';
import { FieryStreakConfetti } from './FieryStreakConfetti';

interface GoalsAndStreakCardProps {
  streak: StreakMetrics;
  goalsProgress: DailyGoalProgress[];
  onEditGoals: () => void;
  userKey?: string;
}

const CELEBRATED_KEY_PREFIX = 'app_streak_celebrated_';

function readCelebratedMilestone(userKey: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(`${CELEBRATED_KEY_PREFIX}${userKey}`);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeCelebratedMilestone(userKey: string, milestone: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CELEBRATED_KEY_PREFIX}${userKey}`, String(milestone));
  } catch {
    // Ignore storage errors
  }
}

export function GoalsAndStreakCard({
  streak,
  goalsProgress,
  onEditGoals,
  userKey = 'guest',
}: GoalsAndStreakCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);

  const activeGoals = goalsProgress.filter((item) => item.goal.enabled);
  const metCount = activeGoals.filter((item) => item.status === 'met').length;
  const positiveGoalsCount = activeGoals.filter((item) => item.goal.mode === 'min').length;

  const hasActiveStreak = streak.currentStreak > 0;
  const isMilestone = streak.currentStreak >= 7 && streak.currentStreak % 7 === 0;
  const milestoneTier = Math.floor(streak.currentStreak / 7) * 7;

  useEffect(() => {
    if (!isMilestone) return;
    const lastCelebrated = readCelebratedMilestone(userKey);
    if (streak.currentStreak > lastCelebrated) {
      writeCelebratedMilestone(userKey, streak.currentStreak);
      setBurstKey((prev) => prev + 1);
    }
  }, [isMilestone, streak.currentStreak, userKey]);

  const handleReplayCelebration = () => {
    if (streak.currentStreak >= 7) {
      setBurstKey((prev) => prev + 1);
    }
  };

  const streakSubtitle = !hasActiveStreak
    ? 'Log 1 completed activity today to start your streak.'
    : isMilestone
      ? `${milestoneTier}-day milestone unlocked! Tap flame to celebrate.`
      : streak.loggedToday
        ? 'Logged today — keep your momentum going.'
        : 'Log today to keep your active streak alive.';

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.095, ease: [0.16, 1, 0.3, 1] }}
      className="app-surface-card rounded-3xl p-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-[rgba(77,141,255,0.14)] border border-[rgba(77,141,255,0.22)] flex items-center justify-center shrink-0">
            <Target className="w-[18px] h-[18px] text-[var(--accent-secondary)]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)] leading-tight">
              Streak &amp; daily goals
            </h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5 truncate">
              {activeGoals.length > 0
                ? positiveGoalsCount > 0
                  ? `${metCount} of ${positiveGoalsCount} targets met today`
                  : `${activeGoals.length} daily limit active`
                : 'No active goals selected'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEditGoals}
          className="min-h-[36px] px-2.5 rounded-xl text-[12.5px] font-semibold text-[var(--accent-secondary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Edit goals</span>
        </button>
      </div>

      {/* Consistency Streak Block */}
      <div
        className={`relative rounded-2xl border p-3.5 transition-colors overflow-visible ${
          isMilestone
            ? 'bg-[linear-gradient(135deg,rgba(249,115,22,0.14)_0%,rgba(251,191,36,0.08)_45%,rgba(16,24,39,0.92)_100%)] border-[rgba(251,191,36,0.34)]'
            : 'bg-[var(--bg-secondary)]/85 border-[var(--border-subtle)]'
        }`}
        style={
          isMilestone
            ? { boxShadow: '0 0 28px rgba(249, 115, 22, 0.16) inset, 0 8px 22px rgba(249, 115, 22, 0.08)' }
            : undefined
        }
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              type="button"
              onClick={handleReplayCelebration}
              disabled={streak.currentStreak < 7}
              aria-label={
                streak.currentStreak >= 7
                  ? `Celebrate ${streak.currentStreak}-day streak milestone`
                  : 'Streak flame'
              }
              animate={
                isMilestone && !prefersReducedMotion
                  ? {
                      scale: [1, 1.07, 1],
                      boxShadow: [
                        '0 0 12px rgba(249, 115, 22, 0.35)',
                        '0 0 24px rgba(251, 191, 36, 0.65)',
                        '0 0 12px rgba(249, 115, 22, 0.35)',
                      ],
                    }
                  : undefined
              }
              transition={
                isMilestone && !prefersReducedMotion
                  ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                  : undefined
              }
              className="relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border disabled:cursor-default active:scale-95 transition-transform"
              style={
                isMilestone
                  ? {
                      background:
                        'linear-gradient(145deg, rgba(251,191,36,0.34), rgba(249,115,22,0.28) 55%, rgba(239,68,68,0.22))',
                      borderColor: 'rgba(251,191,36,0.62)',
                    }
                  : hasActiveStreak
                    ? {
                        background:
                          'linear-gradient(145deg, rgba(224,164,88,0.22), rgba(224,108,117,0.14))',
                        borderColor: 'rgba(224,164,88,0.34)',
                      }
                    : {
                        background: 'rgba(148, 163, 184, 0.08)',
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                      }
              }
            >
              <FieryStreakConfetti burstKey={burstKey} />
              <Flame
                className="relative z-10 w-5 h-5"
                style={{
                  color: isMilestone
                    ? '#FBBF24'
                    : hasActiveStreak
                      ? 'var(--status-warning)'
                      : 'var(--text-muted)',
                  filter: isMilestone ? 'drop-shadow(0 0 6px rgba(249,115,22,0.8))' : undefined,
                }}
              />
            </motion.button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p
                  className="font-display text-[19px] font-bold leading-tight tabular-nums"
                  style={{
                    color: isMilestone ? '#FDE68A' : 'var(--text-primary)',
                  }}
                >
                  {hasActiveStreak ? (
                    <>
                      <AnimatedNumber value={streak.currentStreak} formatter={(v) => `${Math.round(v)}`} />
                      <span>-day streak</span>
                    </>
                  ) : (
                    'Start streak'
                  )}
                </p>
                {isMilestone && (
                  <Sparkles
                    className="w-4 h-4 shrink-0"
                    style={{ color: '#FBBF24' }}
                    aria-hidden="true"
                  />
                )}
              </div>
              <p
                className="text-[11.5px] mt-0.5 leading-snug"
                style={{
                  color: isMilestone ? 'rgba(253, 230, 138, 0.85)' : 'var(--text-secondary)',
                }}
              >
                {streakSubtitle}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0 pl-2 border-l border-[var(--border-subtle)]">
            <p className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
              Best
            </p>
            <p className="font-mono text-[15px] font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
              {streak.bestStreak}d
            </p>
          </div>
        </div>

        {/* Trailing 7-Day Logged Dot Strip */}
        <div className="mt-3.5 pt-3 border-t border-[var(--border-subtle)]">
          <div className="grid grid-cols-7 gap-1">
            {streak.weekStrip.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1.5">
                <span
                  className={`text-[10.5px] leading-none ${
                    day.isToday
                      ? 'font-semibold text-[var(--accent-secondary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {day.label}
                </span>
                <span
                  title={`${day.date}: ${day.logged ? 'Logged' : 'No completed entry'}`}
                  aria-label={`${day.label} ${day.logged ? 'logged' : 'not logged'}`}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                    day.isToday ? 'ring-1 ring-[var(--accent-secondary)]/65 ring-offset-2 ring-offset-[var(--bg-secondary)]' : ''
                  }`}
                  style={
                    day.logged
                      ? {
                          background: 'linear-gradient(135deg, #4D8DFF 0%, #57D6E8 100%)',
                          boxShadow: '0 0 10px rgba(77, 141, 255, 0.35)',
                        }
                      : {
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                        }
                  }
                >
                  {day.logged && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Goals Bars */}
      <div className="mt-4">
        {activeGoals.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-secondary)]/60 border border-[var(--border-subtle)] px-3.5 py-4 text-center">
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              All daily goals are paused.
            </p>
            <button
              type="button"
              onClick={onEditGoals}
              className="mt-1.5 text-[12.5px] font-semibold text-[var(--accent-secondary)] hover:underline"
            >
              Enable goals
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {activeGoals.map((item, idx) => {
              const { goal, actualMinutes, percent, remainingMinutes, overMinutes, status } = item;

              let barColor: string | undefined;
              let barGradient: string | undefined;
              let statusText = '';
              let statusColor = 'var(--text-muted)';
              let StatusIcon: typeof CheckCircle2 | null = null;

              if (goal.mode === 'max') {
                if (status === 'over_limit') {
                  barColor = 'var(--status-danger)';
                  statusText = `Over limit by ${formatDuration(overMinutes)}`;
                  statusColor = 'var(--status-danger)';
                  StatusIcon = AlertTriangle;
                } else if (status === 'near_limit') {
                  barColor = 'var(--status-warning)';
                  statusText = `${formatDuration(remainingMinutes)} left`;
                  statusColor = 'var(--status-warning)';
                } else {
                  barColor = 'var(--status-success)';
                  statusText =
                    actualMinutes === 0
                      ? `Under ${formatDuration(goal.targetMinutes)} limit`
                      : `${formatDuration(remainingMinutes)} left`;
                  statusColor = 'var(--status-success)';
                }
              } else if (status === 'met') {
                barColor = 'var(--status-success)';
                statusText = 'Goal met';
                statusColor = 'var(--status-success)';
                StatusIcon = CheckCircle2;
              } else {
                barGradient = 'linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)';
                statusText = `${formatDuration(remainingMinutes)} to go`;
                statusColor = 'var(--text-muted)';
              }

              return (
                <div key={goal.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                      style={{
                        color:
                          status === 'over_limit'
                            ? 'var(--status-danger)'
                            : status === 'met'
                              ? 'var(--status-success)'
                              : 'var(--accent-secondary)',
                      }}
                    >
                      <CategoryIcon iconKey={goal.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {goal.label}
                      </p>
                      <p
                        className="text-[11.5px] inline-flex items-center gap-1 leading-tight mt-0.5 tabular-nums"
                        style={{ color: statusColor }}
                      >
                        {StatusIcon && <StatusIcon className="w-3 h-3 shrink-0" />}
                        <span>{statusText}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono text-[12.5px] tabular-nums">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatDuration(actualMinutes)}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        / {formatDuration(goal.targetMinutes)}
                      </span>
                    </div>
                  </div>
                  <AnimatedProgressBar
                    value={percent}
                    color={barColor}
                    gradient={barGradient}
                    height="sm"
                    delay={0.1 + idx * 0.06}
                    duration={0.9}
                    showTip={percent > 0 && percent < 100}
                    minVisiblePercent={actualMinutes > 0 ? 2 : 0}
                    ariaLabel={`${goal.label} progress`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.section>
  );
}
