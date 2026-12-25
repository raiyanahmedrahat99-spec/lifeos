import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  type Unsubscribe,
  onSnapshot,
} from 'firebase/firestore';
import {
  db,
  OperationType,
  handleFirestoreError,
} from '../config/firebase';
import {
  DEFAULT_GREETING_BOUNDARIES,
  PRIMARY_USER_DEFAULT_NAME,
} from '../config/categories';
import type {
  ActivityFormInput,
  ActivityRecord,
  AdminSettings,
  CustomCategory,
  DailyReflection,
  FeedbackReport,
  GreetingBoundaries,
  ReportPeriodType,
  ThemeMode,
  UserProfile,
  UserRole,
} from '../types';
import { calculateIntervalDuration, getBrowserTimezone } from '../utils/timeUtils';
import { LIMITS, sanitizeText, slugifyId } from '../utils/validation';

function requireDb() {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

export async function checkAdminMarker(uid: string): Promise<boolean> {
  const firestore = requireDb();
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(firestore, 'admins', uid));
    return snap.exists();
  } catch (error) {
    // Non-admins querying their own missing doc may receive permission-denied if rules deny,
    // which safely evaluates to false.
    console.warn('Admin marker lookup result:', path, error instanceof Error ? error.message : error);
    return false;
  }
}

export async function fetchSetupLockStatus(role: UserRole): Promise<boolean | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'setupStatus', role));
    if (!snap.exists()) return false;
    const data = snap.data() as { locked?: boolean };
    return Boolean(data.locked);
  } catch {
    // Rules may not include setupStatus yet or client may be offline.
    return null;
  }
}

export async function markSetupLocked(role: UserRole): Promise<void> {
  if (!db) return;
  try {
    await setDoc(doc(db, 'setupStatus', role), {
      locked: true,
      lockedAt: serverTimestamp(),
    });
  } catch {
    // Silently ignore if write-once lock already exists or rules are not yet updated.
  }
}

export function subscribeUserProfile(
  uid: string,
  onUpdate: (profile: UserProfile | null) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  return onSnapshot(
    doc(firestore, 'users', uid),
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const firestore = requireDb();
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(firestore, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code).toLowerCase()
        : '';
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      code === 'unavailable' ||
      code === 'permission-denied' ||
      msg.includes('client is offline') ||
      msg.includes('could not reach cloud firestore')
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(params: {
  uid: string;
  email: string;
  role: UserRole;
  displayName?: string;
  themePreference?: ThemeMode;
  timezone?: string;
}): Promise<UserProfile> {
  const firestore = requireDb();
  const path = `users/${params.uid}`;
  const defaultName =
    params.displayName?.trim() ||
    (params.role === 'admin' ? 'Administrator' : PRIMARY_USER_DEFAULT_NAME);

  const payload = {
    uid: params.uid,
    displayName: sanitizeText(defaultName, LIMITS.displayNameMax),
    email: sanitizeText(params.email, LIMITS.emailMax),
    role: params.role,
    accountStatus: 'active' as const,
    timezone: sanitizeText(params.timezone || getBrowserTimezone(), LIMITS.timezoneMax),
    themePreference: params.themePreference || ('dark' as ThemeMode),
    photoUrl: '',
    morningStartHour: DEFAULT_GREETING_BOUNDARIES.morningStartHour,
    afternoonStartHour: DEFAULT_GREETING_BOUNDARIES.afternoonStartHour,
    eveningStartHour: DEFAULT_GREETING_BOUNDARIES.eveningStartHour,
    nightStartHour: DEFAULT_GREETING_BOUNDARIES.nightStartHour,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestore, 'users', params.uid), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<{
    displayName: string;
    timezone: string;
    themePreference: ThemeMode;
    photoUrl: string;
    morningStartHour: number;
    afternoonStartHour: number;
    eveningStartHour: number;
    nightStartHour: number;
  }>,
): Promise<void> {
  const firestore = requireDb();
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.displayName !== undefined) {
    clean.displayName = sanitizeText(updates.displayName, LIMITS.displayNameMax);
  }
  if (updates.timezone !== undefined) {
    clean.timezone = sanitizeText(updates.timezone, LIMITS.timezoneMax);
  }
  if (updates.themePreference !== undefined) {
    clean.themePreference = updates.themePreference;
  }
  if (updates.photoUrl !== undefined) {
    clean.photoUrl = sanitizeText(updates.photoUrl, LIMITS.photoUrlMax);
  }
  if (updates.morningStartHour !== undefined) clean.morningStartHour = updates.morningStartHour;
  if (updates.afternoonStartHour !== undefined) clean.afternoonStartHour = updates.afternoonStartHour;
  if (updates.eveningStartHour !== undefined) clean.eveningStartHour = updates.eveningStartHour;
  if (updates.nightStartHour !== undefined) clean.nightStartHour = updates.nightStartHour;

  try {
    await updateDoc(doc(firestore, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePersonalUserProfiles(
  onUpdate: (profiles: UserProfile[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const q = query(collection(firestore, 'users'), where('role', '==', 'user'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as UserProfile));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function listPersonalUserProfiles(): Promise<UserProfile[]> {
  const firestore = requireDb();
  const path = 'users';
  try {
    const q = query(collection(firestore, 'users'), where('role', '==', 'user'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeActivities(
  userId: string,
  onUpdate: (records: ActivityRecord[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const path = `users/${userId}/activities`;
  const q = query(
    collection(firestore, 'users', userId, 'activities'),
    orderBy('activityDate', 'desc'),
    limit(500),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) => d.data() as ActivityRecord);
      onUpdate(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function fetchActivitiesOnce(userId: string): Promise<ActivityRecord[]> {
  const firestore = requireDb();
  const path = `users/${userId}/activities`;
  try {
    const q = query(
      collection(firestore, 'users', userId, 'activities'),
      orderBy('activityDate', 'desc'),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function generateActivityId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `act_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function createActivity(
  userId: string,
  input: ActivityFormInput,
  explicitId?: string,
): Promise<ActivityRecord> {
  const firestore = requireDb();
  const id = explicitId || generateActivityId();
  const path = `users/${userId}/activities/${id}`;
  const { durationMinutes, crossesMidnight } = calculateIntervalDuration(
    input.startTime,
    input.endTime,
  );

  const payload = {
    id,
    userId,
    title: sanitizeText(input.title, LIMITS.titleMax),
    categoryId: sanitizeText(input.categoryId, 80),
    categoryName: sanitizeText(input.categoryName, LIMITS.categoryNameMax),
    subcategoryId: input.subcategoryId ? sanitizeText(input.subcategoryId, 80) : '',
    subcategoryName: input.subcategoryName
      ? sanitizeText(input.subcategoryName, LIMITS.subcategoryNameMax)
      : '',
    appName: input.appName ? sanitizeText(input.appName, LIMITS.appNameMax) : '',
    activityDate: input.activityDate,
    startTime: input.startTime,
    endTime: input.endTime,
    durationMinutes,
    crossesMidnight,
    status: input.status,
    notes: sanitizeText(input.notes || '', LIMITS.notesMax),
    timezone: sanitizeText(input.timezone || getBrowserTimezone(), LIMITS.timezoneMax),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestore, 'users', userId, 'activities', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActivity(
  userId: string,
  activityId: string,
  input: ActivityFormInput,
): Promise<void> {
  const firestore = requireDb();
  const path = `users/${userId}/activities/${activityId}`;
  const { durationMinutes, crossesMidnight } = calculateIntervalDuration(
    input.startTime,
    input.endTime,
  );

  const payload = {
    title: sanitizeText(input.title, LIMITS.titleMax),
    categoryId: sanitizeText(input.categoryId, 80),
    categoryName: sanitizeText(input.categoryName, LIMITS.categoryNameMax),
    subcategoryId: input.subcategoryId ? sanitizeText(input.subcategoryId, 80) : '',
    subcategoryName: input.subcategoryName
      ? sanitizeText(input.subcategoryName, LIMITS.subcategoryNameMax)
      : '',
    appName: input.appName ? sanitizeText(input.appName, LIMITS.appNameMax) : '',
    activityDate: input.activityDate,
    startTime: input.startTime,
    endTime: input.endTime,
    durationMinutes,
    crossesMidnight,
    status: input.status,
    notes: sanitizeText(input.notes || '', LIMITS.notesMax),
    timezone: sanitizeText(input.timezone || getBrowserTimezone(), LIMITS.timezoneMax),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(firestore, 'users', userId, 'activities', activityId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeActivity(userId: string, activityId: string): Promise<void> {
  const firestore = requireDb();
  const path = `users/${userId}/activities/${activityId}`;
  try {
    await deleteDoc(doc(firestore, 'users', userId, 'activities', activityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomCategories(userId: string): Promise<CustomCategory[]> {
  const firestore = requireDb();
  const path = `users/${userId}/categories`;
  try {
    const q = query(collection(firestore, 'users', userId, 'categories'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomCategory);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeCategories(
  userId: string,
  onUpdate: (categories: CustomCategory[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const q = query(collection(firestore, 'users', userId, 'categories'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as CustomCategory));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function createCustomCategory(
  userId: string,
  params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
  explicitId?: string,
): Promise<CustomCategory> {
  const firestore = requireDb();
  const id =
    explicitId ||
    `cat_${slugifyId(params.name, 'custom')}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${userId}/categories/${id}`;
  const cleanSubs = params.subcategories
    .map((s) => sanitizeText(s, LIMITS.subcategoryItemMax))
    .filter(Boolean)
    .slice(0, LIMITS.maxSubcategories);

  const payload = {
    id,
    userId,
    name: sanitizeText(params.name, LIMITS.categoryNameMax),
    iconKey: params.iconKey,
    colorHex: params.colorHex,
    isDefault: false,
    subcategories: cleanSubs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestore, 'users', userId, 'categories', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomCategory(
  userId: string,
  categoryId: string,
  params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
): Promise<void> {
  const firestore = requireDb();
  const path = `users/${userId}/categories/${categoryId}`;
  const cleanSubs = params.subcategories
    .map((s) => sanitizeText(s, LIMITS.subcategoryItemMax))
    .filter(Boolean)
    .slice(0, LIMITS.maxSubcategories);

  try {
    await updateDoc(doc(firestore, 'users', userId, 'categories', categoryId), {
      name: sanitizeText(params.name, LIMITS.categoryNameMax),
      iconKey: params.iconKey,
      colorHex: params.colorHex,
      subcategories: cleanSubs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomCategory(userId: string, categoryId: string): Promise<void> {
  const firestore = requireDb();
  const path = `users/${userId}/categories/${categoryId}`;
  try {
    await deleteDoc(doc(firestore, 'users', userId, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSharedCategories(
  onUpdate: (categories: CustomCategory[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const q = query(collection(firestore, 'sharedCategories'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as CustomCategory));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function createSharedCategory(
  adminUid: string,
  params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
  explicitId?: string,
): Promise<CustomCategory> {
  const firestore = requireDb();
  const id =
    explicitId ||
    `cat_${slugifyId(params.name, 'custom')}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `sharedCategories/${id}`;
  const cleanSubs = params.subcategories
    .map((s) => sanitizeText(s, LIMITS.subcategoryItemMax))
    .filter(Boolean)
    .slice(0, LIMITS.maxSubcategories);

  const payload = {
    id,
    userId: adminUid,
    name: sanitizeText(params.name, LIMITS.categoryNameMax),
    iconKey: params.iconKey,
    colorHex: params.colorHex,
    isDefault: false,
    subcategories: cleanSubs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestore, 'sharedCategories', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedCategory(
  categoryId: string,
  params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
): Promise<void> {
  const firestore = requireDb();
  const path = `sharedCategories/${categoryId}`;
  const cleanSubs = params.subcategories
    .map((s) => sanitizeText(s, LIMITS.subcategoryItemMax))
    .filter(Boolean)
    .slice(0, LIMITS.maxSubcategories);

  try {
    await updateDoc(doc(firestore, 'sharedCategories', categoryId), {
      name: sanitizeText(params.name, LIMITS.categoryNameMax),
      iconKey: params.iconKey,
      colorHex: params.colorHex,
      subcategories: cleanSubs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedCategory(categoryId: string): Promise<void> {
  const firestore = requireDb();
  const path = `sharedCategories/${categoryId}`;
  try {
    await deleteDoc(doc(firestore, 'sharedCategories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeFeedbackReports(
  userId: string,
  onUpdate: (reports: FeedbackReport[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, 'users', userId, 'feedbackReports'),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as FeedbackReport));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function createFeedbackReport(
  userId: string,
  adminUid: string,
  params: {
    periodType: ReportPeriodType;
    periodLabel: string;
    summary: string;
    suggestions: string;
  },
  explicitId?: string,
): Promise<FeedbackReport> {
  const firestore = requireDb();
  const id =
    explicitId ||
    `rep_${params.periodType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${userId}/feedbackReports/${id}`;

  const payload = {
    id,
    userId,
    periodType: params.periodType,
    periodLabel: sanitizeText(params.periodLabel, 80),
    summary: sanitizeText(params.summary, 2000),
    suggestions: sanitizeText(params.suggestions, 2000),
    sentBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firestore, 'users', userId, 'feedbackReports', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFeedbackReport(userId: string, reportId: string): Promise<void> {
  const firestore = requireDb();
  const path = `users/${userId}/feedbackReports/${reportId}`;
  try {
    await deleteDoc(doc(firestore, 'users', userId, 'feedbackReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeReflections(
  userId: string,
  onUpdate: (reflections: DailyReflection[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, 'users', userId, 'reflections'),
    orderBy('reflectionDate', 'desc'),
    limit(90),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as DailyReflection));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function fetchReflections(userId: string): Promise<DailyReflection[]> {
  const firestore = requireDb();
  const path = `users/${userId}/reflections`;
  try {
    const q = query(
      collection(firestore, 'users', userId, 'reflections'),
      orderBy('reflectionDate', 'desc'),
      limit(90),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DailyReflection);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDailyReflection(
  userId: string,
  params: {
    reflectionDate: string;
    wentWell: string;
    toImprove: string;
    personalNotes: string;
    timezone: string;
  },
): Promise<DailyReflection> {
  const firestore = requireDb();
  const path = `users/${userId}/reflections/${params.reflectionDate}`;
  const ref = doc(firestore, 'users', userId, 'reflections', params.reflectionDate);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        wentWell: sanitizeText(params.wentWell, LIMITS.reflectionMax),
        toImprove: sanitizeText(params.toImprove, LIMITS.reflectionMax),
        personalNotes: sanitizeText(params.personalNotes, LIMITS.reflectionMax),
        timezone: sanitizeText(params.timezone, LIMITS.timezoneMax),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: params.reflectionDate,
        userId,
        reflectionDate: params.reflectionDate,
        wentWell: sanitizeText(params.wentWell, LIMITS.reflectionMax),
        toImprove: sanitizeText(params.toImprove, LIMITS.reflectionMax),
        personalNotes: sanitizeText(params.personalNotes, LIMITS.reflectionMax),
        timezone: sanitizeText(params.timezone, LIMITS.timezoneMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const updated = await getDoc(ref);
    return updated.data() as DailyReflection;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAdminSettings(
  onUpdate: (settings: AdminSettings | null) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const firestore = requireDb();
  return onSnapshot(
    doc(firestore, 'adminSettings', 'default'),
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as AdminSettings) : null);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function fetchAdminSettings(): Promise<AdminSettings | null> {
  const firestore = requireDb();
  const path = 'adminSettings/default';
  try {
    const snap = await getDoc(doc(firestore, 'adminSettings', 'default'));
    if (!snap.exists()) return null;
    return snap.data() as AdminSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminSettings(
  adminUid: string,
  settings: GreetingBoundaries & { defaultReportTimezone: string; primaryUserUid?: string },
): Promise<void> {
  const firestore = requireDb();
  const path = 'adminSettings/default';
  const ref = doc(firestore, 'adminSettings', 'default');

  try {
    const existing = await getDoc(ref);
    const body = {
      id: 'default',
      morningStartHour: settings.morningStartHour,
      afternoonStartHour: settings.afternoonStartHour,
      eveningStartHour: settings.eveningStartHour,
      nightStartHour: settings.nightStartHour,
      defaultReportTimezone: sanitizeText(settings.defaultReportTimezone, LIMITS.timezoneMax),
      primaryUserUid: settings.primaryUserUid ? sanitizeText(settings.primaryUserUid, 128) : '',
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, body);
    } else {
      await setDoc(ref, body);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateUserGreetingBoundaries(
  targetUserId: string,
  boundaries: GreetingBoundaries,
): Promise<void> {
  const firestore = requireDb();
  const path = `users/${targetUserId}`;
  try {
    await updateDoc(doc(firestore, 'users', targetUserId), {
      morningStartHour: boundaries.morningStartHour,
      afternoonStartHour: boundaries.afternoonStartHour,
      eveningStartHour: boundaries.eveningStartHour,
      nightStartHour: boundaries.nightStartHour,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
