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
import {
  DEFAULT_CATEGORIES,
  PERSONAL_USER_EMAIL,
} from '../config/categories';
import {
  adminUpdateUserGreetingBoundaries,
  createActivity,
  createCustomCategory,
  createUserProfile,
  deleteCustomCategory,
  fetchAdminSettings,
  fetchUserProfile,
  listPersonalUserProfiles,
  removeActivity,
  saveAdminSettings,
  saveDailyReflection,
  subscribeActivities,
  subscribeCategories,
  subscribeReflections,
  subscribeUserProfile,
  updateActivity,
  updateCustomCategory,
} from '../services/firebaseService';
import type {
  ActivityFormInput,
  ActivityRecord,
  AdminSettings,
  CategoryDefinition,
  CustomCategory,
  DailyReflection,
  GreetingBoundaries,
  UserProfile,
} from '../types';
import { useAuth } from './AuthContext';
import { calculateIntervalDuration, getBrowserTimezone } from '../utils/timeUtils';
import { withTimeout } from '../utils/asyncUtils';

const CACHE_KEYS = {
  activities: 'app_data_activities_v1',
  categories: 'app_data_categories_v1',
  reflections: 'app_data_reflections_v1',
  adminSettings: 'app_data_admin_settings_v1',
} as const;

function readJsonCache<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonCache<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function buildFallbackPersonalProfile(): UserProfile {
  return {
    uid: 'managed-personal-user',
    displayName: 'Personal User',
    email: PERSONAL_USER_EMAIL,
    role: 'user',
    accountStatus: 'active',
    timezone: getBrowserTimezone(),
    themePreference: 'dark',
    photoUrl: '',
    morningStartHour: 5,
    afternoonStartHour: 12,
    eveningStartHour: 17,
    nightStartHour: 21,
  };
}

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
  adminSettings: AdminSettings | null;
  loading: boolean;
  error: string | null;
  isOffline: boolean;
  quickAddOpen: boolean;
  quickAddDate: string;
  openQuickAdd: (defaultDate?: string) => void;
  closeQuickAdd: () => void;
  refreshData: () => Promise<void>;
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

export function DataProvider({ children }: { children: ReactNode }) {
  const { authReady, user, profile, role } = useAuth();
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [targetUserProfile, setTargetUserProfile] = useState<UserProfile | null>(null);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>(() =>
    readJsonCache<ActivityRecord[]>(CACHE_KEYS.activities, []),
  );
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>(() =>
    readJsonCache<CustomCategory[]>(CACHE_KEYS.categories, []),
  );
  const [reflections, setReflections] = useState<DailyReflection[]>(() =>
    readJsonCache<DailyReflection[]>(CACHE_KEYS.reflections, []),
  );
  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(() =>
    readJsonCache<AdminSettings | null>(CACHE_KEYS.adminSettings, null),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDate, setQuickAddDate] = useState(getLocalTodayString);

  const deletedActivityIdsRef = useRef<Set<string>>(new Set());
  const deletedCategoryIdsRef = useRef<Set<string>>(new Set());
  const verifiedParentIdsRef = useRef<Set<string>>(new Set());

  const canManageActivities = role === 'user' || role === 'admin';
  const canManageCategories = role === 'admin';
  const isReadOnly = role === null;

  const openQuickAdd = useCallback((defaultDate?: string) => {
    setQuickAddDate(defaultDate || getLocalTodayString());
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
  }, []);

  // Persist local mirror caches so refreshes & offline sessions never lose entries
  useEffect(() => {
    writeJsonCache(CACHE_KEYS.activities, activities);
  }, [activities]);

  useEffect(() => {
    writeJsonCache(CACHE_KEYS.categories, customCategories);
  }, [customCategories]);

  useEffect(() => {
    writeJsonCache(CACHE_KEYS.reflections, reflections);
  }, [reflections]);

  useEffect(() => {
    if (adminSettings) writeJsonCache(CACHE_KEYS.adminSettings, adminSettings);
  }, [adminSettings]);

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

  // Safely ensure parent users/{uid} document exists before child writes without overwriting saved fields
  const ensureParentProfileExists = useCallback(
    async (uid: string) => {
      if (verifiedParentIdsRef.current.has(uid)) return;
      const existing = await withTimeout(fetchUserProfile(uid), 3000).catch(() => null);
      if (existing) {
        verifiedParentIdsRef.current.add(uid);
        return;
      }
      await withTimeout(
        createUserProfile({
          uid,
          email: uid === user?.uid ? user.email || '' : PERSONAL_USER_EMAIL,
          role: 'user',
          displayName:
            uid === user?.uid
              ? profile?.displayName || ''
              : targetUserProfile?.displayName || 'Personal User',
          timezone: getBrowserTimezone(),
          themePreference: 'dark',
        }),
        3500,
      )
        .then(() => {
          verifiedParentIdsRef.current.add(uid);
        })
        .catch(() => {});
    },
    [profile?.displayName, targetUserProfile?.displayName, user],
  );

  // Resolve target user instantly without ever hanging on loading
  useEffect(() => {
    let cancelled = false;

    if (!authReady || !role || !user) {
      setTargetUserId(null);
      setTargetUserProfile(null);
      setAvailableUsers([]);
      setLoading(false);
      return;
    }

    if (role === 'user') {
      setTargetUserId(user.uid);
      setTargetUserProfile(profile);
      setAvailableUsers(profile ? [profile] : []);
      setLoading(false);
      return;
    }

    // Administrator: show UI immediately using fallback profile while Firestore resolves
    const fallbackProfile = buildFallbackPersonalProfile();
    setTargetUserId((prev) => prev || fallbackProfile.uid);
    setTargetUserProfile((prev) => prev || fallbackProfile);
    setAvailableUsers((prev) => (prev.length > 0 ? prev : [fallbackProfile]));
    setLoading(false);
    setError(null);

    Promise.all([
      withTimeout(listPersonalUserProfiles(), 3500).catch(() => [] as UserProfile[]),
      withTimeout(fetchAdminSettings(), 3500).catch(() => null),
    ]).then(([usersList, settings]) => {
      if (cancelled) return;
      if (settings) setAdminSettings(settings);
      if (usersList.length > 0) {
        setAvailableUsers(usersList);
        const preferred =
          usersList.find(
            (u) =>
              u.email?.toLowerCase() === PERSONAL_USER_EMAIL.toLowerCase() &&
              u.uid !== 'managed-personal-user',
          ) ||
          usersList.find((u) => u.email?.toLowerCase() === PERSONAL_USER_EMAIL.toLowerCase()) ||
          usersList.find((u) => u.uid === settings?.primaryUserUid) ||
          usersList[0];
        if (preferred) {
          verifiedParentIdsRef.current.add(preferred.uid);
          setTargetUserId(preferred.uid);
          setTargetUserProfile(preferred);
        }
      } else {
        void ensureParentProfileExists('managed-personal-user');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, role, profile, ensureParentProfileExists]);

  // Real-time two-way Firestore subscriptions:
  // 1. User profile (so Personal User name changes show live on Admin Overview)
  // 2. Activities (so Personal User logs/edits/deletes show live on Admin & vice versa)
  // 3. Categories (both targetUserId & managed-personal-user so Admin categories appear live for Personal User)
  // 4. Reflections (so Admin daily notes appear live on Personal User Home)
  useEffect(() => {
    if (!authReady || !user || !targetUserId) return;

    setError(null);
    const primaryCatsMap = new Map<string, CustomCategory>();
    const fallbackCatsMap = new Map<string, CustomCategory>();

    const mergeAndSetCategories = () => {
      const mergedByName = new Map<string, CustomCategory>();
      // Fallback (managed-personal-user) first, targetUserId takes precedence
      for (const cat of fallbackCatsMap.values()) {
        if (deletedCategoryIdsRef.current.has(cat.id)) continue;
        mergedByName.set(cat.name.trim().toLowerCase(), cat);
      }
      for (const cat of primaryCatsMap.values()) {
        if (deletedCategoryIdsRef.current.has(cat.id)) continue;
        mergedByName.set(cat.name.trim().toLowerCase(), cat);
      }
      const mergedList = Array.from(mergedByName.values());
      if (mergedList.length > 0) {
        setCustomCategories((prev) => {
          const next = new Map<string, CustomCategory>();
          for (const c of prev) {
            if (!deletedCategoryIdsRef.current.has(c.id)) {
              next.set(c.name.trim().toLowerCase(), c);
            }
          }
          for (const c of mergedList) {
            next.set(c.name.trim().toLowerCase(), c);
          }
          return Array.from(next.values());
        });
      }
    };

    const unsubProfile =
      role === 'admin'
        ? subscribeUserProfile(targetUserId, (remoteProfile) => {
            if (remoteProfile) {
              verifiedParentIdsRef.current.add(targetUserId);
              setTargetUserProfile(remoteProfile);
              setAvailableUsers((prev) =>
                prev.some((u) => u.uid === remoteProfile.uid)
                  ? prev.map((u) => (u.uid === remoteProfile.uid ? remoteProfile : u))
                  : [...prev, remoteProfile],
              );
            }
          })
        : () => {};

    const unsubActivities = subscribeActivities(
      targetUserId,
      (remoteRecords) => {
        const filteredRemote = remoteRecords.filter(
          (r) => !deletedActivityIdsRef.current.has(r.id),
        );
        setActivities((prev) => {
          const byId = new Map<string, ActivityRecord>();
          // Keep any optimistic local record created for this user that isn't deleted
          for (const localItem of prev) {
            if (deletedActivityIdsRef.current.has(localItem.id)) continue;
            if (localItem.userId === targetUserId || remoteRecords.length === 0) {
              byId.set(localItem.id, localItem);
            }
          }
          // Remote server snapshot always wins for matching IDs
          for (const remoteItem of filteredRemote) {
            byId.set(remoteItem.id, remoteItem);
          }
          return Array.from(byId.values()).sort((a, b) => {
            const d = b.activityDate.localeCompare(a.activityDate);
            if (d !== 0) return d;
            return b.startTime.localeCompare(a.startTime);
          });
        });
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );

    const unsubCatsPrimary = subscribeCategories(targetUserId, (cats) => {
      primaryCatsMap.clear();
      for (const c of cats) primaryCatsMap.set(c.id, c);
      mergeAndSetCategories();
    });

    const unsubCatsFallback =
      targetUserId !== 'managed-personal-user'
        ? subscribeCategories('managed-personal-user', (cats) => {
            fallbackCatsMap.clear();
            for (const c of cats) fallbackCatsMap.set(c.id, c);
            mergeAndSetCategories();
          })
        : () => {};

    const unsubReflections = subscribeReflections(targetUserId, (remoteRefs) => {
      if (remoteRefs.length > 0) {
        setReflections((prev) => {
          const map = new Map<string, DailyReflection>();
          for (const r of prev) map.set(r.reflectionDate, r);
          for (const r of remoteRefs) map.set(r.reflectionDate, r);
          return Array.from(map.values()).sort((a, b) =>
            b.reflectionDate.localeCompare(a.reflectionDate),
          );
        });
      }
    });

    return () => {
      unsubProfile();
      unsubActivities();
      unsubCatsPrimary();
      unsubCatsFallback();
      unsubReflections();
    };
  }, [authReady, user, role, targetUserId]);

  const refreshData = useCallback(async () => {
    if (!user) return;
    if (role === 'admin') {
      const [usersList, settings] = await Promise.all([
        withTimeout(listPersonalUserProfiles(), 3500).catch(() => [] as UserProfile[]),
        withTimeout(fetchAdminSettings(), 3500).catch(() => null),
      ]);
      if (settings) setAdminSettings(settings);
      if (usersList.length > 0) {
        setAvailableUsers(usersList);
        const preferred =
          usersList.find(
            (u) =>
              u.email?.toLowerCase() === PERSONAL_USER_EMAIL.toLowerCase() &&
              u.uid !== 'managed-personal-user',
          ) ||
          usersList.find((u) => u.uid === targetUserId) ||
          usersList[0];
        if (preferred) {
          setTargetUserId(preferred.uid);
          setTargetUserProfile(preferred);
        }
      }
    }
  }, [role, targetUserId, user]);

  const selectAdminTargetUser = useCallback(
    (uid: string) => {
      if (role !== 'admin') return;
      const found = availableUsers.find((u) => u.uid === uid) ?? null;
      setTargetUserId(found?.uid ?? null);
      setTargetUserProfile(found);
    },
    [availableUsers, role],
  );

  // Instant optimistic Activity CRUD using identical IDs locally & in Firestore
  const addActivity = useCallback(
    async (input: ActivityFormInput) => {
      if (!user || !role) throw new Error('Sign in to save activities.');
      const activeUid = targetUserId || user.uid;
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

      deletedActivityIdsRef.current.delete(activityId);
      setActivities((prev) => [localRecord, ...prev]);

      // Ensure parent user doc exists BEFORE creating child activity (awaited inside background task)
      void (async () => {
        await ensureParentProfileExists(activeUid);
        await withTimeout(createActivity(activeUid, input, activityId), 5000).catch(() => {});
      })();

      return localRecord;
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const editActivity = useCallback(
    async (activityId: string, input: ActivityFormInput) => {
      if (!user || !role) throw new Error('Sign in to edit activities.');
      const activeUid = targetUserId || user.uid;
      const { durationMinutes, crossesMidnight } = calculateIntervalDuration(
        input.startTime,
        input.endTime,
      );

      setActivities((prev) =>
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

      void (async () => {
        await ensureParentProfileExists(activeUid);
        await withTimeout(updateActivity(activeUid, activityId, input), 5000).catch(async () => {
          // If the record only existed locally before, create it with the exact same ID
          await withTimeout(createActivity(activeUid, input, activityId), 5000).catch(() => {});
        });
      })();
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const deleteActivity = useCallback(
    async (activityId: string) => {
      if (!user || !role) throw new Error('Sign in to delete activities.');
      const activeUid = targetUserId || user.uid;

      deletedActivityIdsRef.current.add(activityId);
      setActivities((prev) => prev.filter((a) => a.id !== activityId));
      void withTimeout(removeActivity(activeUid, activityId), 5000).catch(() => {});
    },
    [role, targetUserId, user],
  );

  // Instant optimistic Category CRUD (Admin only) using identical IDs
  const addCategory = useCallback(
    async (params: { name: string; iconKey: string; colorHex: string; subcategories: string[] }) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can add categories.');
      }
      const activeUid = targetUserId || 'managed-personal-user';
      const categoryId = makeLocalId('cat');
      const localCat: CustomCategory = {
        id: categoryId,
        userId: activeUid,
        name: params.name.trim(),
        iconKey: params.iconKey,
        colorHex: params.colorHex,
        isDefault: false,
        subcategories: params.subcategories,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      deletedCategoryIdsRef.current.delete(categoryId);
      setCustomCategories((prev) => {
        if (prev.some((c) => c.name.trim().toLowerCase() === localCat.name.toLowerCase())) {
          return prev;
        }
        return [...prev, localCat];
      });

      void (async () => {
        await ensureParentProfileExists(activeUid);
        await withTimeout(createCustomCategory(activeUid, params, categoryId), 5000).catch(
          () => {},
        );
      })();

      return localCat;
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const editCategory = useCallback(
    async (
      categoryId: string,
      params: { name: string; iconKey: string; colorHex: string; subcategories: string[] },
    ) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can edit categories.');
      }
      const activeUid = targetUserId || 'managed-personal-user';
      setCustomCategories((prev) =>
        prev.map((c) =>
          c.id === categoryId
            ? { ...c, ...params, name: params.name.trim(), updatedAt: new Date() }
            : c,
        ),
      );
      void (async () => {
        await ensureParentProfileExists(activeUid);
        await withTimeout(updateCustomCategory(activeUid, categoryId, params), 5000).catch(
          async () => {
            await withTimeout(createCustomCategory(activeUid, params, categoryId), 5000).catch(
              () => {},
            );
          },
        );
      })();
    },
    [ensureParentProfileExists, role, targetUserId, user],
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      if (role !== 'admin' || !user) {
        throw new Error('Only the Administrator can delete categories.');
      }
      const activeUid = targetUserId || 'managed-personal-user';
      deletedCategoryIdsRef.current.add(categoryId);
      setCustomCategories((prev) => prev.filter((c) => c.id !== categoryId));
      void withTimeout(deleteCustomCategory(activeUid, categoryId), 5000).catch(() => {});
    },
    [role, targetUserId, user],
  );

  // Instant optimistic Reflection save (Admin only)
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
      const activeUid = targetUserId || 'managed-personal-user';
      const localRef: DailyReflection = {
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
        const filtered = prev.filter((r) => r.reflectionDate !== localRef.reflectionDate);
        return [localRef, ...filtered].sort((a, b) =>
          b.reflectionDate.localeCompare(a.reflectionDate),
        );
      });

      void (async () => {
        await ensureParentProfileExists(activeUid);
        await withTimeout(saveDailyReflection(activeUid, params), 5000).catch(() => {});
      })();
      return localRef;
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
      const nextSettings: AdminSettings = {
        id: 'default',
        ...settings,
        updatedBy: user.uid,
        updatedAt: new Date(),
      };
      setAdminSettings(nextSettings);

      void withTimeout(
        saveAdminSettings(user.uid, {
          ...settings,
          defaultReportTimezone: settings.defaultReportTimezone || getBrowserTimezone(),
        }),
        5000,
      ).catch(() => {});

      if (targetUserId) {
        void withTimeout(
          adminUpdateUserGreetingBoundaries(targetUserId, {
            morningStartHour: settings.morningStartHour,
            afternoonStartHour: settings.afternoonStartHour,
            eveningStartHour: settings.eveningStartHour,
            nightStartHour: settings.nightStartHour,
          }),
          5000,
        ).catch(() => {});
      }
    },
    [role, targetUserId, user],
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
      adminSettings,
      loading,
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
      adminSettings,
      loading,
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
