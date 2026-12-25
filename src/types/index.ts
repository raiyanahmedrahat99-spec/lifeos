import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'inactive';
export type ThemeMode = 'dark' | 'light';
export type ActivityStatus = 'Completed' | 'Planned' | 'Skipped';

export type AppRoute =
  | '/login'
  | '/admin'
  | '/admin/login'
  | '/user/dashboard'
  | '/user/activity'
  | '/user/add-activity'
  | '/user/history'
  | '/user/calendar'
  | '/user/insights'
  | '/user/profile'
  | '/admin/dashboard'
  | '/admin/users'
  | '/admin/reports/daily'
  | '/admin/reports/weekly'
  | '/admin/analytics'
  | '/admin/settings';

export interface GreetingBoundaries {
  morningStartHour: number;   // default 5 (05:00 - 11:59)
  afternoonStartHour: number; // default 12 (12:00 - 16:59)
  eveningStartHour: number;   // default 17 (17:00 - 20:59)
  nightStartHour: number;     // default 21 (21:00 - 04:59)
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  timezone: string;
  themePreference: ThemeMode;
  photoUrl?: string;
  morningStartHour?: number;
  afternoonStartHour?: number;
  eveningStartHour?: number;
  nightStartHour?: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ActivityRecord {
  id: string;
  userId: string;
  title: string;
  categoryId: string;
  categoryName: string;
  subcategoryId?: string;
  subcategoryName?: string;
  appName?: string;
  activityDate: string; // YYYY-MM-DD
  startTime: string;    // HH:mm (24h)
  endTime: string;      // HH:mm (24h)
  durationMinutes: number;
  crossesMidnight: boolean;
  status: ActivityStatus;
  notes?: string;
  timezone: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ActivityFormInput {
  id?: string;
  title: string;
  categoryId: string;
  categoryName: string;
  subcategoryId?: string;
  subcategoryName?: string;
  appName?: string;
  activityDate: string;
  startTime: string;
  endTime: string;
  status: ActivityStatus;
  notes?: string;
  timezone: string;
}

export interface CustomCategory {
  id: string;
  userId: string;
  name: string;
  iconKey: string;
  colorHex: string;
  isDefault: boolean;
  subcategories: string[];
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CategoryDefinition {
  id: string;
  name: string;
  iconKey: string;
  colorHex: string;
  isDefault: boolean;
  subcategories: string[];
}

export interface DailyReflection {
  id: string; // YYYY-MM-DD
  userId: string;
  reflectionDate: string;
  wentWell: string;
  toImprove: string;
  personalNotes: string;
  timezone: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface AdminSettings {
  id: string;
  morningStartHour: number;
  afternoonStartHour: number;
  eveningStartHour: number;
  nightStartHour: number;
  defaultReportTimezone: string;
  primaryUserUid?: string;
  updatedBy: string;
  updatedAt?: Timestamp | Date | null;
}

export type ReportPeriodType = 'weekly' | 'monthly';

export interface FeedbackReport {
  id: string;
  userId: string;
  periodType: ReportPeriodType;
  periodLabel: string;
  summary: string;
  suggestions: string;
  sentBy: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface TimeInterval {
  startMin: number;
  endMin: number;
  activityId: string;
  categoryId: string;
}

export interface OverlapConflict {
  existing: ActivityRecord;
  overlapMinutes: number;
  overlapRangeLabel: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  colorHex: string;
  iconKey: string;
  minutes: number;
  percentageOfRecorded: number;
  count: number;
}

export interface DailyOverviewMetrics {
  date: string;
  totalActivities: number;
  completedCount: number;
  plannedCount: number;
  skippedCount: number;
  /** Non-overlapping sum of completed activity minutes within this 24h day (0..1440). */
  recordedMinutes: number;
  /** Raw sum of completed durations (can exceed recordedMinutes if overlapping). */
  rawCompletedMinutes: number;
  /** Sum of planned durations (excluded from recorded time). */
  plannedMinutes: number;
  /** Sum of skipped durations (excluded from recorded time). */
  skippedMinutes: number;
  /** 1440 - recordedMinutes. Always labeled "Not Recorded". */
  unrecordedMinutes: number;
  /** Percentage of the 1440-minute day that is recorded (0..100). */
  coveragePercent: number;
  /** Whether any completed records overlap on this date. */
  hasOverlaps: boolean;
  /** Merged non-overlapping completed intervals (minutes from midnight). */
  mergedIntervals: Array<{ startMin: number; endMin: number }>;
  /** Unrecorded time gaps across the 24h day (minutes from midnight). */
  unrecordedGaps: Array<{ startMin: number; endMin: number }>;
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface WeeklySummaryMetrics {
  dates: string[];
  startDate: string;
  endDate: string;
  totalActivities: number;
  completedCount: number;
  plannedCount: number;
  skippedCount: number;
  totalRecordedMinutes: number;
  totalAvailableMinutes: number; // 7 * 1440 = 10080
  weeklyCoveragePercent: number;
  averageDailyRecordedMinutes: number;
  daysWithRecords: number;
  dailyBreakdown: Array<{
    date: string;
    label: string;
    recordedMinutes: number;
    unrecordedMinutes: number;
    count: number;
    coveragePercent: number;
  }>;
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}
