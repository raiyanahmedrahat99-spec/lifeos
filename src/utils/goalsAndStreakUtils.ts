import type { ActivityRecord } from '../types';
import { calculateDailyMetrics } from './activityCalculations';
import {
  addDays,
  formatWeekdayShort,
  getActivitySegmentsForDate,
  getTrailingWeekDates,
  timeStringToMinutes,
} from './timeUtils';

export type DailyGoalMode = 'min' | 'max';

export type DailyGoalStatus =
  | 'met'
  | 'in_progress'
  | 'under_limit'
  | 'near_limit'
  | 'over_limit';

export interface DailyGoalConfig {
  id: 'sleep-rest' | 'education-learning' | 'physical-activity' | 'digital-screen-time';
  label: string;
  categoryId: 'sleep-rest' | 'education-learning' | 'physical-activity' | 'digital-screen-time';
  iconKey: string;
  mode: DailyGoalMode;
  targetMinutes: number;
  enabled: boolean;
}

export interface DailyGoalProgress {
  goal: DailyGoalConfig;
  actualMinutes: number;
  percent: number;
  remainingMinutes: number;
  overMinutes: number;
  status: DailyGoalStatus;
}

export interface StreakDayStatus {
  date: string;
  label: string;
  logged: boolean;
  isToday: boolean;
}

export interface StreakMetrics {
  currentStreak: number;
  bestStreak: number;
  loggedToday: boolean;
  daysLoggedLast7: number;
  weekStrip: StreakDayStatus[];
}

export const MIN_GOAL_MINUTES = 15;
export const MAX_GOAL_MINUTES = 960; // 16 hours

const STORAGE_KEY_PREFIX = 'app_daily_goals_';

export const DEFAULT_DAILY_GOALS: DailyGoalConfig[] = [
  {
    id: 'sleep-rest',
    label: 'Sleep & Rest',
    categoryId: 'sleep-rest',
    iconKey: 'moon',
    mode: 'min',
    targetMinutes: 480, // 8h
    enabled: true,
  },
  {
    id: 'education-learning',
    label: 'Study & Learning',
    categoryId: 'education-learning',
    iconKey: 'book-open',
    mode: 'min',
    targetMinutes: 120, // 2h
    enabled: true,
  },
  {
    id: 'physical-activity',
    label: 'Physical Activity',
    categoryId: 'physical-activity',
    iconKey: 'activity',
    mode: 'min',
    targetMinutes: 30, // 30m
    enabled: true,
  },
  {
    id: 'digital-screen-time',
    label: 'Screen Time Limit',
    categoryId: 'digital-screen-time',
    iconKey: 'smartphone',
    mode: 'max',
    targetMinutes: 180, // 3h
    enabled: true,
  },
];

export function clampGoalMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return MIN_GOAL_MINUTES;
  const rounded = Math.round(minutes / 15) * 15;
  return Math.max(MIN_GOAL_MINUTES, Math.min(MAX_GOAL_MINUTES, rounded));
}

function getStorageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}`;
}

export function cloneDefaultGoals(): DailyGoalConfig[] {
  return DEFAULT_DAILY_GOALS.map((goal) => ({ ...goal }));
}

export function loadUserDailyGoals(uid?: string | null): DailyGoalConfig[] {
  if (!uid || typeof window === 'undefined') {
    return cloneDefaultGoals();
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return cloneDefaultGoals();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneDefaultGoals();

    const byId = new Map<string, Partial<DailyGoalConfig>>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') {
        byId.set(item.id, item as Partial<DailyGoalConfig>);
      }
    }

    return DEFAULT_DAILY_GOALS.map((defaults) => {
      const saved = byId.get(defaults.id);
      if (!saved) return { ...defaults };
      return {
        ...defaults,
        targetMinutes:
          typeof saved.targetMinutes === 'number'
            ? clampGoalMinutes(saved.targetMinutes)
            : defaults.targetMinutes,
        enabled: typeof saved.enabled === 'boolean' ? saved.enabled : defaults.enabled,
      };
    });
  } catch {
    return cloneDefaultGoals();
  }
}

export function saveUserDailyGoals(uid: string, goals: DailyGoalConfig[]): DailyGoalConfig[] {
  const sanitized = DEFAULT_DAILY_GOALS.map((defaults) => {
    const match = goals.find((g) => g.id === defaults.id);
    if (!match) return { ...defaults };
    return {
      ...defaults,
      targetMinutes: clampGoalMinutes(match.targetMinutes),
      enabled: Boolean(match.enabled),
    };
  });

  if (typeof window !== 'undefined' && uid) {
    try {
      window.localStorage.setItem(
        getStorageKey(uid),
        JSON.stringify(
          sanitized.map(({ id, targetMinutes, enabled }) => ({
            id,
            targetMinutes,
            enabled,
          })),
        ),
      );
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return sanitized;
}

export function resetUserDailyGoals(uid: string): DailyGoalConfig[] {
  const defaults = cloneDefaultGoals();
  if (typeof window !== 'undefined' && uid) {
    try {
      window.localStorage.removeItem(getStorageKey(uid));
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

function collectCompletedDates(activities: ActivityRecord[], maxDateStr: string): Set<string> {
  const logged = new Set<string>();

  for (const activity of activities) {
    if (activity.status !== 'Completed') continue;
    const baseDate = activity.activityDate;
    if (!baseDate) continue;

    if (baseDate <= maxDateStr) {
      logged.add(baseDate);
    }

    const start = timeStringToMinutes(activity.startTime);
    const end = timeStringToMinutes(activity.endTime);
    if (start >= 0 && end > 0 && (activity.crossesMidnight || end < start)) {
      const nextDate = addDays(baseDate, 1);
      if (nextDate <= maxDateStr && getActivitySegmentsForDate(activity, nextDate).length > 0) {
        logged.add(nextDate);
      }
    }
  }

  return logged;
}

export function calculateStreakMetrics(
  activities: ActivityRecord[],
  todayDateStr: string,
): StreakMetrics {
  const loggedDates = collectCompletedDates(activities, todayDateStr);
  const loggedToday = loggedDates.has(todayDateStr);

  // Fairness rule: if today has no completed log yet but yesterday does,
  // keep the active streak alive until midnight.
  const yesterdayStr = addDays(todayDateStr, -1);
  let currentStreak = 0;
  let cursor: string | null = loggedToday
    ? todayDateStr
    : loggedDates.has(yesterdayStr)
      ? yesterdayStr
      : null;

  while (cursor && loggedDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  const sortedDates = Array.from(loggedDates).sort();
  let bestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;

  for (const date of sortedDates) {
    if (prevDate && addDays(prevDate, 1) === date) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = date;
  }

  const weekDates = getTrailingWeekDates(todayDateStr);
  const weekStrip: StreakDayStatus[] = weekDates.map((date) => ({
    date,
    label: formatWeekdayShort(date),
    logged: loggedDates.has(date),
    isToday: date === todayDateStr,
  }));

  const daysLoggedLast7 = weekStrip.filter((d) => d.logged).length;

  return {
    currentStreak,
    bestStreak,
    loggedToday,
    daysLoggedLast7,
    weekStrip,
  };
}

export function calculateDailyGoalProgress(
  allActivities: ActivityRecord[],
  goals: DailyGoalConfig[],
  targetDateStr: string,
): DailyGoalProgress[] {
  const metrics = calculateDailyMetrics(allActivities, targetDateStr);
  const minutesByCategory = new Map<string, number>();

  for (const item of metrics.categoryBreakdown) {
    minutesByCategory.set(item.categoryId, item.minutes);
  }

  return goals.map((goal) => {
    const actualMinutes = Math.max(0, Math.round(minutesByCategory.get(goal.categoryId) ?? 0));
    const safeTarget = Math.max(MIN_GOAL_MINUTES, goal.targetMinutes);
    const rawPercent = (actualMinutes / safeTarget) * 100;
    const percent = Math.min(100, Math.round(rawPercent * 10) / 10);

    if (goal.mode === 'max') {
      const overMinutes = Math.max(0, actualMinutes - safeTarget);
      const remainingMinutes = Math.max(0, safeTarget - actualMinutes);
      let status: DailyGoalStatus = 'under_limit';
      if (actualMinutes > safeTarget) {
        status = 'over_limit';
      } else if (actualMinutes >= safeTarget * 0.8) {
        status = 'near_limit';
      }
      return {
        goal,
        actualMinutes,
        percent,
        remainingMinutes,
        overMinutes,
        status,
      };
    }

    const remainingMinutes = Math.max(0, safeTarget - actualMinutes);
    const overMinutes = Math.max(0, actualMinutes - safeTarget);
    const status: DailyGoalStatus = actualMinutes >= safeTarget ? 'met' : 'in_progress';

    return {
      goal,
      actualMinutes,
      percent,
      remainingMinutes,
      overMinutes,
      status,
    };
  });
}
