import type {
  ActivityRecord,
  CategoryBreakdownItem,
  CategoryDefinition,
  ReportPeriodType,
} from '../types';
import { calculateDailyMetrics } from './activityCalculations';
import { calculateDomainSummaries } from './analyticsUtils';
import { MINUTES_PER_DAY, addDays, formatDuration } from './timeUtils';

export interface SmartSuggestionInput {
  periodType: ReportPeriodType;
  periodLabel: string;
  dates: string[];
  activities: ActivityRecord[];
  categories: CategoryDefinition[];
  totalRecordedMinutes: number;
  coveragePercent: number;
  daysWithRecords: number;
  completedCount: number;
  avgDailyMinutes: number;
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface SmartSuggestionResult {
  summary: string;
  suggestions: string;
  tags: string[];
}

function computePeriodRecordedMinutes(
  activities: ActivityRecord[],
  dates: string[],
  categories: CategoryDefinition[],
): { recordedMinutes: number; completedCount: number } {
  let recordedMinutes = 0;
  let completedCount = 0;
  for (const date of dates) {
    const m = calculateDailyMetrics(activities, date, categories);
    recordedMinutes += m.recordedMinutes;
    completedCount += m.completedCount;
  }
  return { recordedMinutes, completedCount };
}

function getPreviousDates(dates: string[]): string[] {
  if (dates.length === 0) return [];
  const count = dates.length;
  const endOfPrev = addDays(dates[0], -1);
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(addDays(endOfPrev, -i));
  }
  return result;
}

/**
 * Deterministic, AI-free English report & coaching suggestion generator.
 * Computes factual insights strictly from the selected user's actual logged records.
 */
export function generateSmartReportDraft(input: SmartSuggestionInput): SmartSuggestionResult {
  const {
    periodType,
    periodLabel,
    dates,
    activities,
    categories,
    totalRecordedMinutes,
    coveragePercent,
    daysWithRecords,
    completedCount,
    avgDailyMinutes,
    categoryBreakdown,
  } = input;

  const totalDays = Math.max(dates.length, 1);
  const periodTitle = periodType === 'weekly' ? 'Weekly' : 'Monthly';
  const dateSet = new Set(dates);

  // Domain totals & top app strictly within this period
  const domain = calculateDomainSummaries(activities, dates);
  const periodEntries = activities.filter((a) => dateSet.has(a.activityDate));
  const totalPeriodEntries = periodEntries.length;
  const skippedCount = periodEntries.filter((a) => a.status === 'Skipped').length;

  // Previous equivalent window trend
  const prevDates = getPreviousDates(dates);
  const prevStats = computePeriodRecordedMinutes(activities, prevDates, categories);
  const hasTrendData = completedCount > 0 && prevStats.completedCount > 0;
  const recordedDeltaMinutes = totalRecordedMinutes - prevStats.recordedMinutes;

  // Build factual Progress Summary
  const summaryParts: string[] = [];
  if (completedCount === 0 && totalPeriodEntries === 0) {
    summaryParts.push(
      `No activities were logged during ${periodLabel}. Starting with a few core entries each day will unlock accurate insights and habit tracking.`,
    );
  } else {
    summaryParts.push(
      `${periodTitle} total recorded: ${formatDuration(totalRecordedMinutes)} (${coveragePercent.toFixed(1)}% of ${totalDays * 24}h).`,
    );
    summaryParts.push(
      `Logged ${daysWithRecords}/${totalDays} days with ${completedCount} completed entries (avg ${formatDuration(avgDailyMinutes)}/day).`,
    );
    const topCategory = categoryBreakdown[0];
    if (topCategory) {
      summaryParts.push(
        `Top focus: ${topCategory.categoryName} (${formatDuration(topCategory.minutes)}, ${topCategory.percentageOfRecorded.toFixed(1)}% of recorded time).`,
      );
    }
    if (hasTrendData && Math.abs(recordedDeltaMinutes) >= 30) {
      const direction = recordedDeltaMinutes > 0 ? 'up' : 'down';
      summaryParts.push(
        `Compared to the previous ${periodType === 'weekly' ? 'week' : 'month'}, recorded time is ${direction} by ${formatDuration(Math.abs(recordedDeltaMinutes))}.`,
      );
    }
  }

  // Evaluate prioritized rules for actionable coaching suggestions
  const tips: Array<{ priority: number; tag: string; text: string }> = [];
  const activeDaysDivisor = Math.max(daysWithRecords, 1);

  // Rule 1: Zero / very low logging onboarding
  if (daysWithRecords === 0 || completedCount === 0) {
    tips.push({
      priority: 100,
      tag: 'No logs yet',
      text: 'Start with 3 quick daily logs: sleep, your main work or study block, and evening screen time.',
    });
    tips.push({
      priority: 90,
      tag: 'Build habit',
      text: 'Set a consistent 2-minute check-in before bed to record what you completed each day.',
    });
    return {
      summary: summaryParts.join(' ').slice(0, 1950),
      suggestions: tips.map((t) => `• ${t.text}`).join('\n').slice(0, 1950),
      tags: tips.map((t) => t.tag),
    };
  }

  // Rule 2: Consistency & missing days
  const missingDays = Math.max(0, totalDays - daysWithRecords);
  const loggedRatio = daysWithRecords / totalDays;
  if (loggedRatio < 0.5) {
    tips.push({
      priority: 95,
      tag: 'Missing days',
      text: `You missed ${missingDays} ${missingDays === 1 ? 'day' : 'days'} in this window. Try logging at least 2 core activities daily to keep your routine visible.`,
    });
  } else if (loggedRatio >= 0.85) {
    tips.push({
      priority: 30,
      tag: 'Strong consistency',
      text: `Great consistency logging ${daysWithRecords}/${totalDays} days. Keep this momentum and aim to log short breaks or transitions too.`,
    });
  } else if (missingDays >= 2) {
    tips.push({
      priority: 55,
      tag: 'Fill gaps',
      text: `${missingDays} days had no entries. Logging right after finishing each task makes weekly tracking effortless.`,
    });
  }

  // Rule 3: Sleep & Rest balance (measured per logged day with sleep data or active days)
  const sleepDaysBasis = Math.max(domain.sleepCount, 1);
  if (domain.sleepMinutes === 0 && daysWithRecords >= 3) {
    tips.push({
      priority: 68,
      tag: 'Track sleep',
      text: 'Sleep & rest entries are missing. Tracking sleep duration helps connect energy levels to daily focus.',
    });
  } else if (domain.sleepMinutes > 0) {
    const avgSleepPerSession = domain.sleepMinutes / sleepDaysBasis;
    if (avgSleepPerSession < 390) {
      // Under 6.5h
      tips.push({
        priority: 92,
        tag: 'Low sleep',
        text: `Average logged sleep is ${formatDuration(avgSleepPerSession)}. Aim for 7–8h by winding down 30–45 minutes earlier.`,
      });
    } else if (avgSleepPerSession > 570) {
      // Over 9.5h
      tips.push({
        priority: 60,
        tag: 'High rest time',
        text: `Average logged sleep is ${formatDuration(avgSleepPerSession)}. Try anchoring a steady wake-up time to keep morning hours energized.`,
      });
    }
  }

  // Rule 4: Digital Screen Time & top app
  if (domain.screenTimeMinutes > 0) {
    const avgScreenPerDay = domain.screenTimeMinutes / activeDaysDivisor;
    const screenShare =
      totalRecordedMinutes > 0 ? (domain.screenTimeMinutes / totalRecordedMinutes) * 100 : 0;
    const topApp = domain.appBreakdown[0];
    if (avgScreenPerDay > 180 || screenShare > 30) {
      const appNote = topApp
        ? ` (${topApp.appName} leads at ${formatDuration(topApp.minutes)})`
        : '';
      tips.push({
        priority: 88,
        tag: 'High screen time',
        text: `Screen time averages ${formatDuration(avgScreenPerDay)}/day${appNote}. Trim 30–45 minutes daily and redirect it to rest, learning, or exercise.`,
      });
    }
  }

  // Rule 5: Study & Learning focus
  const studyTargetPerWeek = 300; // 5h/week baseline suggestion
  const studyScaledTarget = (studyTargetPerWeek * totalDays) / 7;
  if (domain.studyMinutes === 0 && totalDays >= 7) {
    tips.push({
      priority: 62,
      tag: 'Add learning',
      text: 'No study or learning time was logged. Scheduling even 30 minutes a day builds steady long-term growth.',
    });
  } else if (domain.studyMinutes > 0 && domain.studyMinutes < studyScaledTarget * 0.6) {
    tips.push({
      priority: 58,
      tag: 'Boost focus',
      text: `Learning totaled ${formatDuration(domain.studyMinutes)} in this period. Try protecting one distraction-free 45-minute focus block daily.`,
    });
  }

  // Rule 6: Physical Activity
  const expectedSessions = Math.max(2, Math.round((3 * totalDays) / 7));
  if (domain.physicalMinutes === 0) {
    tips.push({
      priority: 74,
      tag: 'Low activity',
      text: 'Add 20–30 minutes of walking, stretching, or workout sessions at least 3 days a week for better stamina.',
    });
  } else if (domain.physicalCount < expectedSessions) {
    tips.push({
      priority: 52,
      tag: 'More movement',
      text: `Physical activity appeared ${domain.physicalCount} ${domain.physicalCount === 1 ? 'time' : 'times'}. Aim for ${expectedSessions} short sessions across the next ${periodType === 'weekly' ? 'week' : 'month'}.`,
    });
  }

  // Rule 7: Skipped tasks ratio
  if (totalPeriodEntries >= 4 && skippedCount / totalPeriodEntries >= 0.25) {
    const skippedPct = Math.round((skippedCount / totalPeriodEntries) * 100);
    tips.push({
      priority: 78,
      tag: 'Skipped tasks',
      text: `${skippedPct}% of entries were marked Skipped. Plan smaller, more realistic time blocks to raise completion rates.`,
    });
  }

  // Rule 8: Coverage balance
  const avgCoveragePerLoggedDay =
    daysWithRecords > 0
      ? (totalRecordedMinutes / (daysWithRecords * MINUTES_PER_DAY)) * 100
      : 0;
  if (avgCoveragePerLoggedDay < 35 && daysWithRecords >= 2) {
    tips.push({
      priority: 65,
      tag: 'Low coverage',
      text: `Active days average ${avgCoveragePerLoggedDay.toFixed(0)}% coverage. Capturing sleep, meals, and commute blocks gives a clearer picture of your day.`,
    });
  }

  // Rule 9: Positive trend or gentle recovery nudge
  if (hasTrendData && recordedDeltaMinutes <= -180) {
    tips.push({
      priority: 70,
      tag: 'Downtrend',
      text: `Recorded time dropped by ${formatDuration(Math.abs(recordedDeltaMinutes))} compared to the prior ${periodType === 'weekly' ? 'week' : 'month'}. Pick one anchor habit to rebuild momentum next.`,
    });
  } else if (hasTrendData && recordedDeltaMinutes >= 180) {
    tips.push({
      priority: 35,
      tag: 'Upward trend',
      text: `Nice progress — you logged ${formatDuration(recordedDeltaMinutes)} more than last ${periodType === 'weekly' ? 'week' : 'month'}. Stay consistent with your core routines.`,
    });
  }

  // Keep highest-priority 4 unique suggestions (or a balanced default if all metrics look great)
  const sorted = tips.sort((a, b) => b.priority - a.priority).slice(0, 4);
  if (sorted.length === 0) {
    sorted.push({
      priority: 20,
      tag: 'Well balanced',
      text: 'Your routine looks well balanced across recorded categories. Keep maintaining steady sleep, movement, and focus blocks.',
    });
  }

  return {
    summary: summaryParts.join(' ').slice(0, 1950),
    suggestions: sorted.map((t) => `• ${t.text}`).join('\n').slice(0, 1950),
    tags: sorted.map((t) => t.tag),
  };
}
