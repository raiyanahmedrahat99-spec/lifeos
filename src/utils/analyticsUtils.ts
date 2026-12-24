import type { ActivityRecord, CategoryDefinition, WeeklySummaryMetrics } from '../types';
import { addDays, getTrailingWeekDates } from './timeUtils';
import { calculateDailyMetrics, calculateWeeklyMetrics } from './activityCalculations';

export interface DomainSummaryMetrics {
  screenTimeMinutes: number;
  screenTimeCount: number;
  appBreakdown: Array<{ appName: string; minutes: number; count: number }>;
  studyMinutes: number;
  studyCount: number;
  sleepMinutes: number;
  sleepCount: number;
  physicalMinutes: number;
  physicalCount: number;
}

export interface PeriodComparison {
  current: WeeklySummaryMetrics;
  previous: WeeklySummaryMetrics;
  recordedDeltaMinutes: number;
  activityCountDelta: number;
  coverageDeltaPoints: number;
  hasEnoughData: boolean;
}

export function calculateDomainSummaries(
  activities: ActivityRecord[],
  dates: string[],
): DomainSummaryMetrics {
  const dateSet = new Set(dates);
  const relevant = activities.filter(
    (a) => a.status === 'Completed' && (dateSet.has(a.activityDate) || dateSet.has(addDays(a.activityDate, 1))),
  );

  let screenTimeMinutes = 0;
  let screenTimeCount = 0;
  let studyMinutes = 0;
  let studyCount = 0;
  let sleepMinutes = 0;
  let sleepCount = 0;
  let physicalMinutes = 0;
  let physicalCount = 0;

  const appMap = new Map<string, { minutes: number; count: number }>();

  for (const date of dates) {
    const metrics = calculateDailyMetrics(relevant, date);
    for (const item of metrics.categoryBreakdown) {
      if (item.categoryId === 'digital-screen-time') {
        screenTimeMinutes += item.minutes;
        screenTimeCount += item.count;
      } else if (item.categoryId === 'education-learning') {
        studyMinutes += item.minutes;
        studyCount += item.count;
      } else if (item.categoryId === 'sleep-rest') {
        sleepMinutes += item.minutes;
        sleepCount += item.count;
      } else if (item.categoryId === 'physical-activity') {
        physicalMinutes += item.minutes;
        physicalCount += item.count;
      }
    }
  }

  for (const a of relevant) {
    if (a.categoryId === 'digital-screen-time' && dateSet.has(a.activityDate)) {
      const label = (a.appName || a.subcategoryName || 'Other').trim();
      const prev = appMap.get(label) ?? { minutes: 0, count: 0 };
      prev.minutes += a.durationMinutes;
      prev.count += 1;
      appMap.set(label, prev);
    }
  }

  const appBreakdown = Array.from(appMap.entries())
    .map(([appName, stats]) => ({ appName, ...stats }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    screenTimeMinutes,
    screenTimeCount,
    appBreakdown,
    studyMinutes,
    studyCount,
    sleepMinutes,
    sleepCount,
    physicalMinutes,
    physicalCount,
  };
}

export function calculateActivityFrequency(
  activities: ActivityRecord[],
  dates: string[],
): Array<{ title: string; categoryName: string; count: number; totalMinutes: number }> {
  const dateSet = new Set(dates);
  const map = new Map<string, { title: string; categoryName: string; count: number; totalMinutes: number }>();

  for (const a of activities) {
    if (!dateSet.has(a.activityDate) || a.status !== 'Completed') continue;
    const key = `${a.title.trim().toLowerCase()}__${a.categoryId}`;
    const existing = map.get(key) ?? {
      title: a.title.trim(),
      categoryName: a.categoryName,
      count: 0,
      totalMinutes: 0,
    };
    existing.count += 1;
    existing.totalMinutes += a.durationMinutes;
    map.set(key, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.totalMinutes - a.totalMinutes);
}

export function compareTwoWeeks(
  activities: ActivityRecord[],
  endDate: string,
  categories: CategoryDefinition[],
): PeriodComparison {
  const currentDates = getTrailingWeekDates(endDate);
  const previousEndDate = addDays(currentDates[0], -1);
  const previousDates = getTrailingWeekDates(previousEndDate);

  const current = calculateWeeklyMetrics(activities, endDate, categories, currentDates);
  const previous = calculateWeeklyMetrics(activities, previousEndDate, categories, previousDates);

  return {
    current,
    previous,
    recordedDeltaMinutes: current.totalRecordedMinutes - previous.totalRecordedMinutes,
    activityCountDelta: current.completedCount - previous.completedCount,
    coverageDeltaPoints:
      Math.round((current.weeklyCoveragePercent - previous.weeklyCoveragePercent) * 10) / 10,
    hasEnoughData: current.completedCount > 0 && previous.completedCount > 0,
  };
}
