import type { GreetingBoundaries, ActivityRecord, OverlapConflict } from '../types';
import { DEFAULT_GREETING_BOUNDARIES } from '../config/categories';

export const MINUTES_PER_DAY = 1440;

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getLocalDateParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const lookup = (type: string): number => {
      const found = parts.find((p) => p.type === type)?.value ?? '0';
      return Number.parseInt(found, 10);
    };
    const rawHour = lookup('hour');
    return {
      year: lookup('year'),
      month: lookup('month'),
      day: lookup('day'),
      hour: rawHour === 24 ? 0 : rawHour,
      minute: lookup('minute'),
      second: lookup('second'),
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
    };
  }
}

export function getTodayDateString(timeZone = getBrowserTimezone(), now = new Date()): string {
  const { year, month, day } = getLocalDateParts(now, timeZone);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatLiveClock(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US');
  }
}

export function formatCompactClock(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
}

export function formatFullDisplayDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function formatDateHeading(dateStr: string): string {
  const parsed = parseDateString(dateStr);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatShortDateLabel(dateStr: string): string {
  const parsed = parseDateString(dateStr);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatWeekdayShort(dateStr: string): string {
  const parsed = parseDateString(dateStr);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const d = new Date(Date.UTC(year, monthIndex, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function getGreetingPeriod(
  hour: number,
  boundaries: GreetingBoundaries = DEFAULT_GREETING_BOUNDARIES,
): 'Good Morning' | 'Good Afternoon' | 'Good Evening' | 'Good Night' {
  const { morningStartHour, afternoonStartHour, eveningStartHour, nightStartHour } = boundaries;
  if (hour >= morningStartHour && hour < afternoonStartHour) return 'Good Morning';
  if (hour >= afternoonStartHour && hour < eveningStartHour) return 'Good Afternoon';
  if (hour >= eveningStartHour && hour < nightStartHour) return 'Good Evening';
  return 'Good Night';
}

export function getPersonalizedGreeting(
  date: Date,
  timeZone: string,
  name: string,
  boundaries: GreetingBoundaries = DEFAULT_GREETING_BOUNDARIES,
): string {
  const { hour } = getLocalDateParts(date, timeZone);
  const period = getGreetingPeriod(hour, boundaries);
  return `${period}, ${name}`;
}

export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, offset: number): string {
  const d = parseDateString(dateStr);
  d.setUTCDate(d.getUTCDate() + offset);
  return formatDateUTC(d);
}

/** Returns exactly 7 calendar dates ending on endDateStr (inclusive). */
export function getTrailingWeekDates(endDateStr: string): string[] {
  const dates: string[] = [];
  for (let i = 6; i >= 0; i--) {
    dates.push(addDays(endDateStr, -i));
  }
  return dates;
}

/** Returns exactly 7 calendar dates (Sun..Sat) containing referenceDateStr. */
export function getCalendarWeekDates(referenceDateStr: string): string[] {
  const d = parseDateString(referenceDateStr);
  const dayOfWeek = d.getUTCDay(); // 0 = Sun
  const start = addDays(referenceDateStr, -dayOfWeek);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthCalendarCells(year: number, monthIndex: number): Array<string | null> {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(
      `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function timeStringToMinutes(timeStr: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr);
  if (!match) return -1;
  return Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
}

export function minutesToTimeString(minutes: number): string {
  const clamped = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(timeStr: string): string {
  const mins = timeStringToMinutes(timeStr);
  if (mins < 0) return timeStr;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) return '0m';
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

export function formatDurationShort(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours}:${String(rem).padStart(2, '0')}`;
}

/**
 * Calculates duration between HH:mm start and end times.
 * If end < start, it is treated as crossing midnight to the following day.
 */
export function calculateIntervalDuration(
  startTime: string,
  endTime: string,
): { durationMinutes: number; crossesMidnight: boolean } {
  const start = timeStringToMinutes(startTime);
  const end = timeStringToMinutes(endTime);
  if (start < 0 || end < 0) {
    return { durationMinutes: 0, crossesMidnight: false };
  }
  if (end === start) {
    return { durationMinutes: 0, crossesMidnight: false };
  }
  if (end > start) {
    return { durationMinutes: end - start, crossesMidnight: false };
  }
  return { durationMinutes: MINUTES_PER_DAY - start + end, crossesMidnight: true };
}

/**
 * Projects an activity record onto the requested calendar date [0, 1440].
 * Handles activities crossing midnight from either the previous day or starting on the current day.
 */
export function getActivitySegmentsForDate(
  activity: Pick<ActivityRecord, 'activityDate' | 'startTime' | 'endTime' | 'crossesMidnight'>,
  targetDate: string,
): Array<{ startMin: number; endMin: number }> {
  const start = timeStringToMinutes(activity.startTime);
  const end = timeStringToMinutes(activity.endTime);
  if (start < 0 || end < 0) return [];

  if (activity.activityDate === targetDate) {
    if (activity.crossesMidnight || end < start) {
      return [{ startMin: start, endMin: MINUTES_PER_DAY }];
    }
    if (end > start) {
      return [{ startMin: start, endMin: end }];
    }
    return [];
  }

  // Overflow portion from previous day's midnight-crossing activity
  const prevDate = addDays(targetDate, -1);
  if (activity.activityDate === prevDate && (activity.crossesMidnight || end < start) && end > 0) {
    return [{ startMin: 0, endMin: end }];
  }

  return [];
}

/**
 * Detects overlaps between a candidate activity and existing activities (excluding self when editing).
 * Checks both the activity date and adjacent date for midnight-crossing records.
 */
export function detectActivityOverlaps(
  candidate: {
    id?: string;
    activityDate: string;
    startTime: string;
    endTime: string;
    crossesMidnight: boolean;
  },
  existingRecords: ActivityRecord[],
): OverlapConflict[] {
  const datesToCheck = candidate.crossesMidnight
    ? [candidate.activityDate, addDays(candidate.activityDate, 1)]
    : [candidate.activityDate];

  const conflictsMap = new Map<string, OverlapConflict>();

  for (const date of datesToCheck) {
    const candidateSegs = getActivitySegmentsForDate(candidate, date);
    if (candidateSegs.length === 0) continue;

    for (const record of existingRecords) {
      if (candidate.id && record.id === candidate.id) continue;
      if (record.status === 'Skipped') continue;

      const recordSegs = getActivitySegmentsForDate(record, date);
      for (const cSeg of candidateSegs) {
        for (const rSeg of recordSegs) {
          const ovStart = Math.max(cSeg.startMin, rSeg.startMin);
          const ovEnd = Math.min(cSeg.endMin, rSeg.endMin);
          if (ovEnd > ovStart) {
            const existingConflict = conflictsMap.get(record.id);
            const addedMins = ovEnd - ovStart;
            const rangeLabel = `${formatTime12h(minutesToTimeString(ovStart))} – ${formatTime12h(minutesToTimeString(ovEnd === MINUTES_PER_DAY ? 0 : ovEnd))}`;
            conflictsMap.set(record.id, {
              existing: record,
              overlapMinutes: (existingConflict?.overlapMinutes ?? 0) + addedMins,
              overlapRangeLabel: rangeLabel,
            });
          }
        }
      }
    }
  }

  return Array.from(conflictsMap.values());
}

export function getSuggestedNextTimeSlot(
  dateStr: string,
  timeZone = getBrowserTimezone(),
): { startTime: string; endTime: string } {
  const now = new Date();
  const { hour, minute } = getLocalDateParts(now, timeZone);
  const roundedStart = Math.floor((hour * 60 + minute) / 15) * 15;
  const start = dateStr === getTodayDateString(timeZone, now) ? roundedStart : 9 * 60;
  const end = Math.min(start + 60, MINUTES_PER_DAY - 15);
  return {
    startTime: minutesToTimeString(start),
    endTime: minutesToTimeString(end <= start ? (start + 30) % MINUTES_PER_DAY : end),
  };
}
