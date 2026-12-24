import type {
  ActivityRecord,
  CategoryBreakdownItem,
  CategoryDefinition,
  DailyOverviewMetrics,
  WeeklySummaryMetrics,
} from '../types';
import { DEFAULT_CATEGORIES } from '../config/categories';
import {
  MINUTES_PER_DAY,
  formatShortDateLabel,
  getActivitySegmentsForDate,
  getTrailingWeekDates,
} from './timeUtils';

export function mergeIntervals(
  intervals: Array<{ startMin: number; endMin: number }>,
): Array<{ startMin: number; endMin: number }> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals]
    .filter((i) => i.endMin > i.startMin)
    .sort((a, b) => a.startMin - b.startMin);
  if (sorted.length === 0) return [];

  const merged: Array<{ startMin: number; endMin: number }> = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.startMin <= prev.endMin) {
      prev.endMin = Math.max(prev.endMin, curr.endMin);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function sumMergedIntervals(intervals: Array<{ startMin: number; endMin: number }>): number {
  return intervals.reduce((acc, seg) => acc + Math.max(0, seg.endMin - seg.startMin), 0);
}

export function computeUnrecordedGaps(
  mergedIntervals: Array<{ startMin: number; endMin: number }>,
): Array<{ startMin: number; endMin: number }> {
  const gaps: Array<{ startMin: number; endMin: number }> = [];
  let cursor = 0;
  for (const seg of mergedIntervals) {
    if (seg.startMin > cursor) {
      gaps.push({ startMin: cursor, endMin: seg.startMin });
    }
    cursor = Math.max(cursor, seg.endMin);
  }
  if (cursor < MINUTES_PER_DAY) {
    gaps.push({ startMin: cursor, endMin: MINUTES_PER_DAY });
  }
  return gaps;
}

export function getActivitiesForDate(
  allActivities: ActivityRecord[],
  targetDate: string,
): ActivityRecord[] {
  return allActivities
    .filter((activity) => getActivitySegmentsForDate(activity, targetDate).length > 0)
    .sort((a, b) => {
      const aSegs = getActivitySegmentsForDate(a, targetDate);
      const bSegs = getActivitySegmentsForDate(b, targetDate);
      return (aSegs[0]?.startMin ?? 0) - (bSegs[0]?.startMin ?? 0);
    });
}

function buildCategoryMetaMap(categories: CategoryDefinition[]) {
  const map = new Map<string, CategoryDefinition>();
  for (const c of DEFAULT_CATEGORIES) map.set(c.id, c);
  for (const c of categories) map.set(c.id, c);
  return map;
}

export function calculateCategoryBreakdown(
  segmentsByCategory: Map<string, { name: string; segments: Array<{ startMin: number; endMin: number }>; count: number }>,
  totalRecordedMinutes: number,
  categories: CategoryDefinition[] = DEFAULT_CATEGORIES,
): CategoryBreakdownItem[] {
  const metaMap = buildCategoryMetaMap(categories);
  const items: CategoryBreakdownItem[] = [];

  for (const [categoryId, entry] of segmentsByCategory.entries()) {
    const merged = mergeIntervals(entry.segments);
    const minutes = sumMergedIntervals(merged);
    if (minutes <= 0) continue;
    const meta = metaMap.get(categoryId);
    const percentageOfRecorded =
      totalRecordedMinutes > 0 ? Math.round((minutes / totalRecordedMinutes) * 1000) / 10 : 0;
    items.push({
      categoryId,
      categoryName: entry.name || meta?.name || 'Other Activities',
      colorHex: meta?.colorHex || '#8E9EB3',
      iconKey: meta?.iconKey || 'layers',
      minutes,
      percentageOfRecorded,
      count: entry.count,
    });
  }

  return items.sort((a, b) => b.minutes - a.minutes);
}

/**
 * Computes deterministic, non-overlapping daily coverage metrics for a single YYYY-MM-DD day.
 * Only Completed activities count toward recorded time. Planned and Skipped are tracked separately.
 */
export function calculateDailyMetrics(
  allActivities: ActivityRecord[],
  targetDate: string,
  categories: CategoryDefinition[] = DEFAULT_CATEGORIES,
): DailyOverviewMetrics {
  const dayActivities = getActivitiesForDate(allActivities, targetDate);

  let completedCount = 0;
  let plannedCount = 0;
  let skippedCount = 0;
  let rawCompletedMinutes = 0;
  let plannedMinutes = 0;
  let skippedMinutes = 0;

  const completedSegments: Array<{ startMin: number; endMin: number }> = [];
  const catSegments = new Map<
    string,
    { name: string; segments: Array<{ startMin: number; endMin: number }>; count: number }
  >();

  for (const activity of dayActivities) {
    const segs = getActivitySegmentsForDate(activity, targetDate);
    const segMinutes = segs.reduce((acc, s) => acc + (s.endMin - s.startMin), 0);

    if (activity.status === 'Completed') {
      completedCount += 1;
      rawCompletedMinutes += segMinutes;
      completedSegments.push(...segs);

      const existingEntry = catSegments.get(activity.categoryId) ?? {
        name: activity.categoryName,
        segments: [],
        count: 0,
      };
      existingEntry.segments.push(...segs);
      existingEntry.count += 1;
      catSegments.set(activity.categoryId, existingEntry);
    } else if (activity.status === 'Planned') {
      plannedCount += 1;
      plannedMinutes += segMinutes;
    } else if (activity.status === 'Skipped') {
      skippedCount += 1;
      skippedMinutes += segMinutes;
    }
  }

  const mergedIntervals = mergeIntervals(completedSegments);
  const recordedMinutes = Math.min(MINUTES_PER_DAY, sumMergedIntervals(mergedIntervals));
  const hasOverlaps = rawCompletedMinutes > recordedMinutes;
  const unrecordedMinutes = Math.max(0, MINUTES_PER_DAY - recordedMinutes);
  const coveragePercent = Math.round((recordedMinutes / MINUTES_PER_DAY) * 1000) / 10;
  const unrecordedGaps = computeUnrecordedGaps(mergedIntervals);
  const categoryBreakdown = calculateCategoryBreakdown(catSegments, recordedMinutes, categories);

  return {
    date: targetDate,
    totalActivities: dayActivities.length,
    completedCount,
    plannedCount,
    skippedCount,
    recordedMinutes,
    rawCompletedMinutes,
    plannedMinutes,
    skippedMinutes,
    unrecordedMinutes,
    coveragePercent,
    hasOverlaps,
    mergedIntervals,
    unrecordedGaps,
    categoryBreakdown,
  };
}

/**
 * Computes deterministic weekly metrics over exactly 7 calendar dates ending at endDate.
 */
export function calculateWeeklyMetrics(
  allActivities: ActivityRecord[],
  endDate: string,
  categories: CategoryDefinition[] = DEFAULT_CATEGORIES,
  explicitDates?: string[],
): WeeklySummaryMetrics {
  const dates = explicitDates && explicitDates.length === 7 ? explicitDates : getTrailingWeekDates(endDate);
  const metaMap = buildCategoryMetaMap(categories);

  let totalActivities = 0;
  let completedCount = 0;
  let plannedCount = 0;
  let skippedCount = 0;
  let totalRecordedMinutes = 0;
  let daysWithRecords = 0;

  const categoryTotals = new Map<string, { name: string; minutes: number; count: number }>();
  const dailyBreakdown: WeeklySummaryMetrics['dailyBreakdown'] = [];

  for (const date of dates) {
    const metrics = calculateDailyMetrics(allActivities, date, categories);
    totalActivities += metrics.totalActivities;
    completedCount += metrics.completedCount;
    plannedCount += metrics.plannedCount;
    skippedCount += metrics.skippedCount;
    totalRecordedMinutes += metrics.recordedMinutes;
    if (metrics.totalActivities > 0) daysWithRecords += 1;

    for (const item of metrics.categoryBreakdown) {
      const existing = categoryTotals.get(item.categoryId) ?? {
        name: item.categoryName,
        minutes: 0,
        count: 0,
      };
      existing.minutes += item.minutes;
      existing.count += item.count;
      categoryTotals.set(item.categoryId, existing);
    }

    dailyBreakdown.push({
      date,
      label: formatShortDateLabel(date),
      recordedMinutes: metrics.recordedMinutes,
      unrecordedMinutes: metrics.unrecordedMinutes,
      count: metrics.totalActivities,
      coveragePercent: metrics.coveragePercent,
    });
  }

  const totalAvailableMinutes = MINUTES_PER_DAY * 7;
  const weeklyCoveragePercent = Math.round((totalRecordedMinutes / totalAvailableMinutes) * 1000) / 10;
  const averageDailyRecordedMinutes = Math.round(totalRecordedMinutes / 7);

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([categoryId, data]) => {
      const meta = metaMap.get(categoryId);
      return {
        categoryId,
        categoryName: data.name || meta?.name || 'Other Activities',
        colorHex: meta?.colorHex || '#8E9EB3',
        iconKey: meta?.iconKey || 'layers',
        minutes: data.minutes,
        percentageOfRecorded:
          totalRecordedMinutes > 0 ? Math.round((data.minutes / totalRecordedMinutes) * 1000) / 10 : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);

  return {
    dates,
    startDate: dates[0],
    endDate: dates[6],
    totalActivities,
    completedCount,
    plannedCount,
    skippedCount,
    totalRecordedMinutes,
    totalAvailableMinutes,
    weeklyCoveragePercent,
    averageDailyRecordedMinutes,
    daysWithRecords,
    dailyBreakdown,
    categoryBreakdown,
  };
}

export function getDayCoverageState(metrics: DailyOverviewMetrics): 'empty' | 'partial' | 'full' {
  if (metrics.totalActivities === 0) return 'empty';
  if (metrics.recordedMinutes >= MINUTES_PER_DAY) return 'full';
  return 'partial';
}
