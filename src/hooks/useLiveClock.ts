import { useEffect, useState } from 'react';
import type { GreetingBoundaries } from '../types';
import {
  formatFullDisplayDate,
  formatLiveClock,
  getBrowserTimezone,
  getLocalDateParts,
  getPersonalizedGreeting,
  getTodayDateString,
} from '../utils/timeUtils';
import { DEFAULT_GREETING_BOUNDARIES } from '../config/categories';
import { useTimeFormat } from './useTimeFormat';

export interface LiveClockState {
  now: Date;
  timeZone: string;
  timeText: string;
  dateText: string;
  todayDateStr: string;
  hour: number;
  greeting: string;
}

export function useLiveClock(
  name: string,
  boundaries: GreetingBoundaries = DEFAULT_GREETING_BOUNDARIES,
): LiveClockState {
  const [now, setNow] = useState<Date>(() => new Date());
  const [timeZone, setTimeZone] = useState<string>(() => getBrowserTimezone());
  const { timeFormat } = useTimeFormat();

  useEffect(() => {
    const tick = () => {
      const current = new Date();
      setNow(current);
      const detectedTz = getBrowserTimezone();
      setTimeZone((prev) => (prev === detectedTz ? prev : detectedTz));
    };

    const timer = window.setInterval(tick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const { hour } = getLocalDateParts(now, timeZone);

  return {
    now,
    timeZone,
    timeText: formatLiveClock(now, timeZone, timeFormat),
    dateText: formatFullDisplayDate(now, timeZone),
    todayDateStr: getTodayDateString(timeZone, now),
    hour,
    greeting: getPersonalizedGreeting(now, timeZone, name, boundaries),
  };
}
