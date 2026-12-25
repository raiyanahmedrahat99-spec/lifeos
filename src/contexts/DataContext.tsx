import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_CATEGORIES } from '../config/categories';
import { extractFirestoreMessage } from '../config/firebase';
import {
  adminUpdateUserGreetingBoundaries,
  createActivity,
  createFeedbackReport,
  createSharedCategory,
  createUserProfile,
  deleteFeedbackReport,
  deleteSharedCategory,
  fetchActivitiesOnce,
  fetchAdminSettings,
  fetchReflections,
  fetchUserProfile,
  listPersonalUserProfiles,
  removeActivity,
  saveAdminSettings,
  saveDailyReflection,
  subscribeActivities,
  subscribeAdminSettings,
  subscribeCategories,
  subscribeFeedbackReports,
  subscribePersonalUserProfiles,
  subscribeReflections,
  subscribeSharedCategories,
  subscribeUserProfile,
  updateActivity,
  updateSharedCategory,
} from '../services/firebaseService';
import type {
  ActivityFormInput,
  ActivityRecord,
  AdminSettings,
  CategoryDefinition,
  CustomCategory,
  DailyReflection,
  FeedbackReport,
  GreetingBoundaries,
  ReportPeriodType,
  UserProfile,
} from '../types';
import { useAuth } from './AuthContext';
import { calculateIntervalDuration, getBrowserTimezone } from '../utils/timeUtils';
import { withTimeout } from '../utils/asyncUtils';

interface DataContextValue {
  targetUserId: string | null;
  targetUserProfile: UserProfile | null;
  availableUsers: UserProfile[];
  isReadOnly: boolean;
  canManageActivities: boolean;
  canManageCategories: boolean;
  activities: ActivityRecord[];
  customCategories: CustomCategory[];
  allCategories: CategoryDefinition[];
  reflections: DailyReflection[];
  feedbackReports: FeedbackReport[];
  adminSettings: AdminSettings | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isOffline: boolean;
  quickAddOpen: boolean;
  quickAddDate: string;
  openQuickAdd: (defaultDate?: string) => void;
  closeQuickAdd: () => void;
  refreshData: () => Promise<boolean>;
  selectAdminTargetUser: (uid: string) => void;
  addActivity: (input: ActivityFormInput) => Promise<ActivityRecord>;
  editActivity: (activityId: string, input: ActivityFormInput) => Promise<void>;
  deleteActivity: (activityId: string) => Promise<void>;
  addCategory: (params: {
    name: string;
    iconKey: string;
    colorHex: string;
    subcategories: string[];
  }) => Promise<CustomCategory>;
  editCategory: (
    categoryId: string,
    params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
  ) => Promise<void>;
  removeCategory: (categoryId: string) => Promise<void>;
  sendFeedbackReport: (params: {
    periodType: ReportPeriodType;
    periodLabel: string;
    summary: string;
    suggestions: string;
  }) => Promise<FeedbackReport>;
  removeFeedbackReport: (reportId: string) => Promise<void>;
  saveReflection: (params: {
    reflectionDate: string;
    wentWell: string;
    toImprove: string;
    personalNotes: string;
    timezone: string;
  }) => Promise<DailyReflection>;
  updateAdminConfiguration: (
    settings: GreetingBoundaries & { defaultReportTimezone: string; primaryUserUid?: string },
  ) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

function makeLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function getLocalTodayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

function sortActivities(list: ActivityRecord[]): ActivityRecord[] {
  return [...list].sort((a, b) => {
    const d = b.activityDate.localeCompare(a.activityDate);
    if (d !== 0) return d;
    return b.startTime.localeCompare(a.startTime);
  });
}

function pickPreferredPersonalUser(
  usersList: UserProfile[],
  primaryUserUid?: string,
): UserProfile | null {
  if (usersList.length === 0) return null;
  return (
    (primaryUserUid
      ? usersList.find((u) => u.uid === primaryUserUid && u.uid !== 'managed-personal-user')
      : null) ||
    usersList.find((u) => u.uid !== 'managed-personal-user') ||
    usersList[0]
  );
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { authReady, user, profile, role } = useAuth();
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [targetUserProfile, setTargetUserProfile] = useState<UserProfile | null>(null);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [reflections, setReflections] = useState<DailyReflection[]>([]);
  const [feedbackReports, setFeedbackReports] = useState<FeedbackReport[]>([]);
  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshEpoch, setRefreshEpoch] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDate, setQuickAddDate] = useState(getLocalTodayString);

  // Track only actively pending writes so server snapshots remain single source of truth
  const inFlightActivityIdsRef = useRef<Set<string>>(new Set());
  const inFlightDeletedActivityIdsRef = useRef<Set<string>>(new Set());
  const inFlightCategoryIdsRef = useRef<Set<string>>(new Set());
  const inFlightDeletedCategoryIdsRef = useRef<Set<string>>(new Set());
  const verifiedParentIdsRef = useRef<Set<string>>(new Set());
  const manualAdminSelectionRef = useRef<string | null>(null);
  const primaryUserUidRef = useRef<string | undefined>(undefined);
  const prevTargetUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    primaryUserUidRef.current = adminSettings?.primaryUserUid;
  }, [adminSettings?.primaryUserUid]);

  const isVerifiedStandardUser = role === 'user' && Boolean(user?.emailVerified);
  const canManageActivities = isVerifiedStandardUser;
  const canManageCategories = role === 'admin';
  const isReadOnly = role !== 'user';

  const openQuickAdd = useCallback((defaultDate?: string) => {
    setQuickAddDate(defaultDate || getLocalTodayString());
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Safely ensure parent users/{uid} exists before writing subcollection documents
  const ensureParentProfileExists = useCallback(
    async (uid: string) => {
      if (verifiedParentIdsRef.current.has(uid)) return;
      if (user && uid === user.uid && !user.emailVerified) {
        await withTimeout(user.reload(), 3000).catch(() => {});
        await withTimeout(user.getIdToken(true), 3000).catch(() => {});
      }

      const existing = await withTimeout(fetchUserProfile(uid), 5000).catch(() => null);
      if (existing) {
        verifiedParentIdsRef.current.add(uid);
        return;
      }

      await withTimeout(
        createUserProfile({
          uid,
          email: uid === user?.uid ? user.email || '' : targetUserProfile?.email || '',
          role: 'user',
          displayName:
            uid === user?.uid
              ? profile?.displayName || ''
              : targetUserProfile?.displayName || '',
          timezone: getBrowserTimezone(),
          themePreference: 'dark',
        }),
        6000,
      );
      verifiedParentIdsRef.current.add(uid);
    },
    [profile?.displayName, targetUserProfile?.displayName, targetUserProfile?.email, user],
  );

  // Cleanly resolve target user & live-watch personal user profiles for Administrator
  useEffect(() => {
    if (!authReady || !role || !user || (role === 'user' && !user.emailVerified)) {
      setTargetUserId(null);
      setTargetUserProfile(null);
      setAvailableUsers([]);
      setActivities([]);
      setCustomCategories([]);
      setReflections([]);
      setFeedbackReports([]);
      setAdminSettings(null);
      setError(null);
      setLoading(false);
      verifiedParentIdsRef.current.clear();
      inFlightActivityIdsRef.current.clear();
      inFlightDeletedActivityIdsRef.current.clear();
      inFlightCategoryIdsRef.current.clear();
      inFlightDeletedCategoryIdsRef.current.clear();
      manualAdminSelectionRef.current = null;
      return;
    }

    if (role === 'user') {
      manualAdminSelectionRef.current = null;
      setTargetUserId(user.uid);
      setTargetUserProfile(profile);
      setAvailableUsers(profile ? [profile] : []);
      return;
    }

    // Administrator: live-subscribe to all real registered users only (no fake fallback profile)
    setError(null);

    const unsubSettings = subscribeAdminSettings((settings) => {
      if (settings) setAdminSettings(settings);
    });

    const unsubUsers = subscribePersonalUserProfiles(
      (usersList) => {
        const realUsers = usersList.filter((u) => u.uid !== 'managed-personal-user');
        setAvailableUsers(realUsers);

        if (realUsers.length === 0) {
          setTargetUserId(null);
          setTargetUserProfile(null);
          setActivities([]);
          setReflections([]);
          setFeedbackReports([]);
          setLoading(false);
          return;
        }

        const manuallyPicked = manualAdminSelectionRef.current
          ? realUsers.find((u) => u.uid === manualAdminSelectionRef.current) ?? null
          : null;
        const preferred =
          manuallyPicked || pickPreferredPersonalUser(realUsers, primaryUserUidRef.current);

        if (preferred) {
          verifiedParentIdsRef.current.add(preferred.uid);
          setTargetUserId(preferred.uid);
          setTargetUserProfile(preferred);
        }
      },
      (err) => {
        setError(extractFirestoreMessage(err));
      },
    );

    return () => {
      unsubSettings();
      unsubUsers();
    };
  }, [authReady, user, role, profile, refreshEpoch]);

  // Direct real-time Firestore mirror subscriptions for the active targetUserId
  useEffect(() => {
    if (!authReady || !user || !role || !targetUserId) return;
    if (role === 'user' && !user.emailVerified) return;

    setError(null);
    const isSwitchingUser = prevTargetUserIdRef.current !== targetUserId;
    prevTargetUserIdRef.current = targetUserId;
    if (isSwitchingUser) {
      setLoading(true);
      setActivities([]);
      setReflections([]);
      setFeedbackReports([]);
    }

    const sharedCatsMap = new Map<string, CustomCategory>();
    const primaryCatsMap = new Map<string, CustomCategory>();
    const fallbackCatsMap = new Map<string, CustomCategory>();

    const loadingSafetyTimer = window.setTimeout(() => {
      setLoading(false);
    }, 4500);

    const mergeAndSetCategories = () => {
      const mergedByName = new Map<string, CustomCategory>();
      // Legacy fallback first, then per-user, then Admin sharedCategories takes precedence
      for (const cat of fallbackCatsMap.values()) {
        if (inFlightDeletedCategoryIdsRef.current.has(cat.id)) continue;
        mergedByName.set(cat.name.trim().toLowerCase(), cat);
      }
      for (const cat of primaryCatsMap.values()) {
        if (inFlightDeletedCategoryIdsRef.current.has(cat.id)) continue;
        mergedByName.set(cat.name.trim().toLowerCase(), cat);
      }
      for (const cat of sharedCatsMap.values()) {
        if (inFlightDeletedCategoryIdsRef.current.has(cat.id)) continue;
        mergedByName.set(cat.name.trim().toLowerCase(), cat);
      }

      setCustomCategories((prev) => {
        const next = new Map<string, CustomCategory>(mergedByName);
        for (const c of prev) {
          if (
            inFlightCategoryIdsRef.current.has(c.id) &&
            !inFlightDeletedCategoryIdsRef.current.has(c.id)
          ) {
            next.set(c.name.trim().toLowerCase(), c);
          }
        }
        return Array.from(next.values());
      });
    };

    const unsubProfile = subscribeUserProfile(
      targetUserId,
      (remoteProfile) => {
        if (!remoteProfile) return;
        verifiedParentIdsRef.current.add(targetUserId);
        setTargetUserProfile(remoteProfile);
        if (role === 'admin') {
          setAvailableUsers((prev) =>
            prev.some((u) => u.uid === remoteProfile.uid)
              ? prev.map((u) => (u.uid === remoteProfile.uid ? remoteProfile : u))
              : [...prev, remoteProfile],
          );
        }
      },
      () => {
        // Non-fatal if doc does not exist yet
      },
    );

    const unsubActivities = subscribeActivities(
      targetUserId,
      (remoteRecords) => {
        window.clearTimeout(loadingSafetyTimer);
        const serverIds = new Set(remoteRecords.map((r) => r.id));

        setActivities((prev) => {
          const byId = new Map<string, ActivityRecord>();
          // Server snapshot is the single source of truth
          for (const remoteItem of remoteRecords) {
            if (inFlightDeletedActivityIdsRef.current.has(remoteItem.id)) continue;
            byId.set(remoteItem.id, remoteItem);
          }
          // Overlay only actively pending in-flight local writes not yet echoed by server
          for (const localItem of prev) {
            if (
              inFlightActivityIdsRef.current.has(localItem.id) &&
              !inFlightDeletedActivityIdsRef.current.has(localItem.id) &&
              !serverIds.has(localItem.id) &&
              localItem.userId === targetUserId
            ) {
              byId.set(localItem.id, localItem);
            }
          }
          return sortActivities(Array.from(byId.values()));
        });
        setError(null);
        setLoading(false);
      },
      (err) => {
        window.clearTimeout(loadingSafetyTimer);
        setError(extractFirestoreMessage(err));
        setLoading(false);
      },
    );

    const unsubSharedCats = subscribeSharedCategories(
      (cats) => {
        sharedCatsMap.clear();
        for (const c of cats) sharedCatsMap.set(c.id, c);
        mergeAndSetCategories();
      },
      () => {
        // Non-fatal if rules not yet published in external console
      },
    );

    const unsubCatsPrimary = subscribeCategories(
      targetUserId,
      (cats) => {
        primaryCatsMap.clear();
        for (const c of cats) primaryCatsMap.set(c.id, c);
        mergeAndSetCategories();
      },
      () => {
        // Legacy per-user fallback is optional
      },
    );

    const unsubCatsFallback =
      role === 'admin' && targetUserId !== 'managed-personal-user'
        ? subscribeCategories('managed-personal-user', (cats) => {
            fallbackCatsMap.clear();
            for (const c of cats) fallbackCatsMap.set(c.id, c);
            mergeAndSetCategories();
          })
        : () => {};

    const unsubReflections = subscribeReflections(targetUserId, (remoteRefs) => {
      setReflections(
        [...remoteRefs].sort((a, b) => b.reflectionDate.localeCompare(a.reflectionDate)),
      );
    });

    const unsubFeedback = subscribeFeedbackReports(
      targetUserId,
      (remoteReports) => {
        setFeedbackReports(remoteReports);
      },
      () => {
        // Non-fatal if feedbackReports rules not yet published
      },
    );

    return () => {
      window.clearTimeout(loadingSafetyTimer);
      unsubProfile();
      unsubActivities();
      unsubSharedCats();
      unsubCatsPrimary();
      unsubCatsFallback();
      unsubReflections();
      unsubFeedback();
    };
  }, [authReady, user, role, targetUserId, refreshEpoch]);

  const refreshData = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    setRefreshing(true);
    const startedAt = Date.now();
    let ok = true;

    try {
      if (role === 'admin') {
        const [usersList, settings] = await Promise.all([
          withTimeout(listPersonalUserProfiles(), 6000),
          withTimeout(fetchAdminSettings(), 6000).catch(() => null),
        ]);
        if (settings) setAdminSettings(settings);
        const realUsers = usersList.filter((u) => u.uid !== 'managed-personal-user');
        setAvailableUsers(realUsers);

        let activeUid: string | null = null;
        if (realUsers.length > 0) {
          const manuallyPicked = manualAdminSelectionRef.current
            ? realUsers.find((u) => u.uid === manualAdminSelectionRef.current) ?? null
            : null;
          const preferred =
            manuallyPicked ||
            pickPreferredPersonalUser(
              realUsers,
              settings?.primaryUserUid ?? primaryUserUidRef.current,
            );
          if (preferred) {
            activeUid = preferred.uid;
            setTargetUserId(preferred.uid);
            setTargetUserProfile(preferred);
          }
        } else {
          setTargetUserId(null);
          setTargetUserProfile(null);
          setActivities([]);
          setReflections([]);
          setFeedbackReports([]);
        }

        if (activeUid) {
          const [freshActivities, freshReflections] = await Promise.all([
            withTimeout(fetchActivitiesOnce(activeUid), 6000).catch(() => null),
            withTimeout(fetchReflections(activeUid), 6000).catch(() => null),
          ]);
          if (freshActivities) setActivities(sortActivities(freshActivities));
          if (freshReflections) {
            setReflections(
              [...freshReflections].sort((a, b) =>
                b.reflectionDate.localeCompare(a.reflectionDate),
              ),
            );
          }
        }
      } else {
        const [freshActivities, freshReflections] = await Promise.all([
          withTimeout(fetchActivitiesOnce(user.uid), 6000).catch(() => null),
          withTimeout(fetchReflections(user.uid), 6000).catch(() => null),
        ]);
        if (freshActivities) setActivities(sortActivities(freshActivities));
        if (freshReflections) {
          setReflections(
            [...freshReflections].sort((a, b) =>
              b.reflectionDate.localeCompare(a.reflectionDate),
            ),
          );
        }
      }

      setError(null);
      setRefreshEpoch((e) => e + 1);
    } catch (err) {
      ok = false;
      setError(extractFirestoreMessage(err));
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 380) {
        await new Promise((resolve) => window.setTimeout(resolve, 380 - elapsed));
      }
      setRefreshing(false);
    }
    return ok;
  }, [role, user]);

  const selectAdminTargetUser = useCallback(
    (uid: string) => {
      if (role !== 'admin') return;
      manualAdminSelectionRef.current = uid;
      const found = availableUsers.find((u) => u.uid === uid) ?? null;
      setTargetUserId(found?.uid ?? null);
      setTargetUserProfile(found);
    },
    [availableUsers, role],
  );

  // Real Firestore-backed Activity CRUD (verified standard users only; Admin is review-only)
  const addActivity = useCallback(
    async (input: ActivityFormInput) => {
      if (!user || role !== 'user') {
        throw new Error('Only users can log their own activities.');
      }
      const activeUid = user.uid;
      const activityId = makeLocalId('act');
      const { durationMinutes, crossesMidnight } = calculateIntervalDuration(
        input.startTime,
        input.endTime,
      );
      const localRecord: ActivityRecord = {
        id: activityId,
        userId: activeUid,
        title: input.title.trim(),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        subcategoryId: input.subcategoryId || '',
        subcategoryName: input.subcategoryName || '',
        appName: input.appName || '',
        activityDate: input.activityDate,
        startTime: input.startTime,
        endTime: input.endTime,
        durationMinutes,
        crossesMidnight,
        status: input.status,
        notes: input.notes || '',
        timezone: input.timezone || getBrowserTimezone(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      inFlightDeletedActivityIdsRef.current.delete(activityId);
      inFlightActivityIdsRef.current.add(activityId);
      setActivities((prev) => sortActivities([localRecord, ...prev]));

      try {
        await ensureParentProfileExists(activeUid);
        const saved = await withTimeout(createActivity(activeUid, input, activityId), 8000);
        inFlightActivityIdsRef.current.delete(activityId);
        setError(null);
        return saved;
      } catch (err) {
        inFlightActivityIdsRef.current.delete(activityId);
        setActivities((prev) => prev.filter((a) => a.id !== activityId));
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [ensureParentProfileExists, role, user],
  );

  const editActivity = useCallback(
    async (activityId: string, input: ActivityFormInput) => {
      if (!user || role !== 'user') {
        throw new Error('Only users can edit their own activities.');
      }
      const activeUid = user.uid;
      const { durationMinutes, crossesMidnight } = calculateIntervalDuration(
        input.startTime,
        input.endTime,
      );

      let previousSnapshot: ActivityRecord[] = [];
      inFlightActivityIdsRef.current.add(activityId);
      setActivities((prev) => {
        previousSnapshot = prev;
        return sortActivities(
          prev.map((a) =>
            a.id === activityId
              ? {
                  ...a,
                  title: input.title.trim(),
                  categoryId: input.categoryId,
                  categoryName: input.categoryName,
                  subcategoryId: input.subcategoryId || '',
                  subcategoryName: input.subcategoryName || '',
                  appName: input.appName || '',
                  activityDate: input.activityDate,
                  startTime: input.startTime,
                  endTime: input.endTime,
                  durationMinutes,
                  crossesMidnight,
                  status: input.status,
                  notes: input.notes || '',
                  timezone: input.timezone || a.timezone,
                  updatedAt: new Date(),
                }
              : a,
          ),
        );
      });

      try {
        await ensureParentProfileExists(activeUid);
        await withTimeout(updateActivity(activeUid, activityId, input), 8000);
        inFlightActivityIdsRef.current.delete(activityId);
        setError(null);
      } catch (err) {
        inFlightActivityIdsRef.current.delete(activityId);
        setActivities(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [ensureParentProfileExists, role, user],
  );

  const deleteActivity = useCallback(
    async (activityId: string) => {
      if (!user || role !== 'user') {
        throw new Error('Only users can delete their own activities.');
      }
      const activeUid = user.uid;

      let previousSnapshot: ActivityRecord[] = [];
      inFlightDeletedActivityIdsRef.current.add(activityId);
      setActivities((prev) => {
        previousSnapshot = prev;
        return prev.filter((a) => a.id !== activityId);
      });

      try {
        await withTimeout(removeActivity(activeUid, activityId), 8000);
        inFlightDeletedActivityIdsRef.current.delete(activityId);
        setError(null);
      } catch (err) {
        inFlightDeletedActivityIdsRef.current.delete(activityId);
        setActivities(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [role, user],
  );

  // Real Firestore-backed Shared Category CRUD (Admin only) with rollback on failure
  const addCategory = useCallback(
    async (params: { name: string; iconKey: string; colorHex: string; subcategories: string[] }) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can add categories.');
      }
      const categoryId = makeLocalId('cat');
      const localCat: CustomCategory = {
        id: categoryId,
        userId: user.uid,
        name: params.name.trim(),
        iconKey: params.iconKey,
        colorHex: params.colorHex,
        isDefault: false,
        subcategories: params.subcategories,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      inFlightDeletedCategoryIdsRef.current.delete(categoryId);
      inFlightCategoryIdsRef.current.add(categoryId);
      setCustomCategories((prev) => {
        if (prev.some((c) => c.name.trim().toLowerCase() === localCat.name.toLowerCase())) {
          return prev;
        }
        return [...prev, localCat];
      });

      try {
        const saved = await withTimeout(
          createSharedCategory(user.uid, params, categoryId),
          8000,
        );
        inFlightCategoryIdsRef.current.delete(categoryId);
        setError(null);
        return saved;
      } catch (err) {
        inFlightCategoryIdsRef.current.delete(categoryId);
        setCustomCategories((prev) => prev.filter((c) => c.id !== categoryId));
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [role, user],
  );

  const editCategory = useCallback(
    async (
      categoryId: string,
      params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
    ) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can edit categories.');
      }
      let previousSnapshot: CustomCategory[] = [];
      inFlightCategoryIdsRef.current.add(categoryId);
      setCustomCategories((prev) => {
        previousSnapshot = prev;
        return prev.map((c) =>
          c.id === categoryId
            ? { ...c, ...params, name: params.name.trim(), updatedAt: new Date() }
            : c,
        );
      });

      try {
        await withTimeout(updateSharedCategory(categoryId, params), 8000);
        inFlightCategoryIdsRef.current.delete(categoryId);
        setError(null);
      } catch (err) {
        inFlightCategoryIdsRef.current.delete(categoryId);
        setCustomCategories(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [role, user],
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can delete categories.');
      }
      let previousSnapshot: CustomCategory[] = [];
      inFlightDeletedCategoryIdsRef.current.add(categoryId);
      setCustomCategories((prev) => {
        previousSnapshot = prev;
        return prev.filter((c) => c.id !== categoryId);
      });

      try {
        await withTimeout(deleteSharedCategory(categoryId), 8000);
        inFlightDeletedCategoryIdsRef.current.delete(categoryId);
        setError(null);
      } catch (err) {
        inFlightDeletedCategoryIdsRef.current.delete(categoryId);
        setCustomCategories(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [role, user],
  );

  // Admin sends Weekly / Monthly Feedback Report + Suggestions to the selected user
  const sendFeedbackReport = useCallback(
    async (params: {
      periodType: ReportPeriodType;
      periodLabel: string;
      summary: string;
      suggestions: string;
    }) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can send reports.');
      }
      if (!targetUserId) {
        throw new Error('Select a user first.');
      }
      const reportId = makeLocalId('rep');
      const optimistic: FeedbackReport = {
        id: reportId,
        userId: targetUserId,
        periodType: params.periodType,
        periodLabel: params.periodLabel.trim(),
        summary: params.summary.trim(),
        suggestions: params.suggestions.trim(),
        sentBy: user.uid,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setFeedbackReports((prev) => [optimistic, ...prev]);

      try {
        await ensureParentProfileExists(targetUserId);
        const saved = await withTimeout(
          createFeedbackReport(targetUserId, user.uid, params, reportId),
          8000,
        );
        setError(null);
        return saved;
      } catch (err) {
        setFeedbackReports((prev) => prev.filter((r) => r.id !== reportId));
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const removeFeedbackReport = useCallback(
    async (reportId: string) => {
      if (role !== 'admin' || !user || !targetUserId) {
        throw new Error('Only the Administrator can delete reports.');
      }
      let previousSnapshot: FeedbackReport[] = [];
      setFeedbackReports((prev) => {
        previousSnapshot = prev;
        return prev.filter((r) => r.id !== reportId);
      });
      try {
        await withTimeout(deleteFeedbackReport(targetUserId, reportId), 8000);
        setError(null);
      } catch (err) {
        setFeedbackReports(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [role, targetUserId, user],
  );

  // Real Firestore-backed Reflection save (Admin only)
  const saveReflection = useCallback(
    async (params: {
      reflectionDate: string;
      wentWell: string;
      toImprove: string;
      personalNotes: string;
      timezone: string;
    }) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can update daily notes.');
      }
      if (!targetUserId) {
        throw new Error('Select a user first before saving daily notes.');
      }
      const activeUid = targetUserId;
      let previousSnapshot: DailyReflection[] = [];
      const optimisticRef: DailyReflection = {
        id: params.reflectionDate,
        userId: activeUid,
        reflectionDate: params.reflectionDate,
        wentWell: params.wentWell.trim(),
        toImprove: params.toImprove.trim(),
        personalNotes: params.personalNotes.trim(),
        timezone: params.timezone || getBrowserTimezone(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      setReflections((prev) => {
        previousSnapshot = prev;
        const filtered = prev.filter((r) => r.reflectionDate !== optimisticRef.reflectionDate);
        return [optimisticRef, ...filtered].sort((a, b) =>
          b.reflectionDate.localeCompare(a.reflectionDate),
        );
      });

      try {
        await ensureParentProfileExists(activeUid);
        const saved = await withTimeout(saveDailyReflection(activeUid, params), 8000);
        setError(null);
        return saved;
      } catch (err) {
        setReflections(previousSnapshot);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const updateAdminConfiguration = useCallback(
    async (
      settings: GreetingBoundaries & { defaultReportTimezone: string; primaryUserUid?: string },
    ) => {
      if (role !== 'admin' || !user) {
        throw new Error('Administrator access required.');
      }
      const previousSettings = adminSettings;
      const nextSettings: AdminSettings = {
        id: 'default',
        ...settings,
        updatedBy: user.uid,
        updatedAt: new Date(),
      };
      setAdminSettings(nextSettings);

      try {
        await withTimeout(
          saveAdminSettings(user.uid, {
            ...settings,
            defaultReportTimezone: settings.defaultReportTimezone || getBrowserTimezone(),
          }),
          8000,
        );
        if (targetUserId) {
          await withTimeout(
            adminUpdateUserGreetingBoundaries(targetUserId, {
              morningStartHour: settings.morningStartHour,
              afternoonStartHour: settings.afternoonStartHour,
              eveningStartHour: settings.eveningStartHour,
              nightStartHour: settings.nightStartHour,
            }),
            8000,
          ).catch(() => {
            // Non-blocking if target user doc is still pending setup
          });
        }
        setError(null);
      } catch (err) {
        setAdminSettings(previousSettings);
        const message = extractFirestoreMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    [adminSettings, role, targetUserId, user],
  );

  const allCategories: CategoryDefinition[] = useMemo(() => {
    const customMapped: CategoryDefinition[] = customCategories.map((c) => ({
      id: c.id,
      name: c.name,
      iconKey: c.iconKey,
      colorHex: c.colorHex,
      isDefault: c.isDefault,
      subcategories: c.subcategories,
    }));
    return [...DEFAULT_CATEGORIES, ...customMapped];
  }, [customCategories]);

  const value = useMemo<DataContextValue>(
    () => ({
      targetUserId,
      targetUserProfile,
      availableUsers,
      isReadOnly,
      canManageActivities,
      canManageCategories,
      activities,
      customCategories,
      allCategories,
      reflections,
      feedbackReports,
      adminSettings,
      loading,
      refreshing,
      error,
      isOffline,
      quickAddOpen,
      quickAddDate,
      openQuickAdd,
      closeQuickAdd,
      refreshData,
      selectAdminTargetUser,
      addActivity,
      editActivity,
      deleteActivity,
      addCategory,
      editCategory,
      removeCategory,
      sendFeedbackReport,
      removeFeedbackReport,
      saveReflection,
      updateAdminConfiguration,
    }),
    [
      targetUserId,
      targetUserProfile,
      availableUsers,
      isReadOnly,
      canManageActivities,
      canManageCategories,
      activities,
      customCategories,
      allCategories,
      reflections,
      feedbackReports,
      adminSettings,
      loading,
      refreshing,
      error,
      isOffline,
      quickAddOpen,
      quickAddDate,
      openQuickAdd,
      closeQuickAdd,
      refreshData,
      selectAdminTargetUser,
      addActivity,
      editActivity,
      deleteActivity,
      addCategory,
      editCategory,
      removeCategory,
      sendFeedbackReport,
      removeFeedbackReport,
      saveReflection,
      updateAdminConfiguration,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
