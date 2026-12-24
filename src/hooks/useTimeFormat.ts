import { useCallback, useEffect, useState } from 'react';
import {
  getStoredTimeFormat,
  saveStoredTimeFormat,
  subscribeTimeFormat,
  type TimeFormatMode,
} from '../utils/timeUtils';

export function useTimeFormat() {
  const [timeFormat, setTimeFormatState] = useState<TimeFormatMode>(getStoredTimeFormat);

  useEffect(() => {
    return subscribeTimeFormat(setTimeFormatState);
  }, []);

  const setTimeFormat = useCallback((mode: TimeFormatMode) => {
    setTimeFormatState(mode);
    saveStoredTimeFormat(mode);
  }, []);

  return { timeFormat, setTimeFormat };
}
