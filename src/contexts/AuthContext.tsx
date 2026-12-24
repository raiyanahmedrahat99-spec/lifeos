import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  sendEmailVerification,
  type User,
} from 'firebase/auth';
import { auth, extractFirestoreMessage, isFirebaseConfigured, testConnection } from '../config/firebase';
import {
  ADMIN_USER_EMAIL,
  DEFAULT_GREETING_BOUNDARIES,
  PERSONAL_USER_EMAIL,
} from '../config/categories';
import {
  checkAdminMarker,
  createUserProfile,
  fetchSetupLockStatus,
  fetchUserProfile,
  markSetupLocked,
  updateUserProfile as updateProfileDoc,
} from '../services/firebaseService';
import type { GreetingBoundaries, ThemeMode, UserProfile, UserRole } from '../types';
import { getBrowserTimezone } from '../utils/timeUtils';
import { withTimeout } from '../utils/asyncUtils';

export interface AuthContextValue {
  firebaseConfigured: boolean;
  connectionStatus: 'checking' | 'online' | 'offline' | 'unconfigured';
  authReady: boolean;
  user: User | null;
  isLocalSession: boolean;
  profile: UserProfile | null;
  role: UserRole | null;
  emailVerified: boolean;
  greetingBoundaries: GreetingBoundaries;
  authError: string | null;
  setupLocked: Record<UserRole, boolean>;
  setupStatusLoading: boolean;
  signInWithPassword: (
    email: string,
    password: string,
    expectedRole: UserRole,
  ) => Promise<UserRole>;
  createAccount: (
    email: string,
    password: string,
    expectedRole: UserRole,
  ) => Promise<UserRole>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  recheckConnection: () => Promise<'online' | 'offline' | 'unconfigured'>;
  refreshAuthState: () => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  saveProfileChanges: (
    targetUid: string,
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
  ) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SETUP_LOCK_STORAGE_KEY = 'app_setup_locks';

function readLocalSetupLocks(): Record<UserRole, boolean> {
  if (typeof window === 'undefined') return { user: false, admin: false };
  try {
    const raw = window.localStorage.getItem(SETUP_LOCK_STORAGE_KEY);
    if (!raw) return { user: false, admin: false };
    const parsed = JSON.parse(raw) as Partial<Record<UserRole, unknown>>;
    return {
      user: parsed.user === true,
      admin: parsed.admin === true,
    };
  } catch {
    return { user: false, admin: false };
  }
}

function writeLocalSetupLock(targetRole: UserRole) {
  if (typeof window === 'undefined') return;
  try {
    const current = readLocalSetupLocks();
    const next = { ...current, [targetRole]: true };
    window.localStorage.setItem(SETUP_LOCK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted browser modes
  }
}

function mapAuthErrorMessage(error: unknown, isLocked = false): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return isLocked
          ? 'Incorrect password or account unavailable. Use "Reset password?" if you need to reset it.'
          : 'Account not found or wrong password. If this is your first time, tap "First time? Create account" below.';
      case 'auth/email-already-in-use':
        return 'This account is already set up and locked. Please sign in or use Reset password?.';
      case 'auth/weak-password':
        return 'Choose a stronger password (at least 6 characters).';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a minute and try again.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method.';
      case 'auth/network-request-failed':
        return 'Network error. Check your internet connection and try again.';
      default:
        break;
    }
  }
  if (error instanceof Error) return error.message;
  return 'Could not complete sign-in. Please try again.';
}

const PROFILE_NAME_CACHE_PREFIX = 'app_display_name_';

function readCachedDisplayName(uid: string): string {
  if (typeof window === 'undefined' || !uid) return '';
  try {
    return window.localStorage.getItem(`${PROFILE_NAME_CACHE_PREFIX}${uid}`) || '';
  } catch {
    return '';
  }
}

function writeCachedDisplayName(uid: string, name: string) {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${PROFILE_NAME_CACHE_PREFIX}${uid}`, name.trim());
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function resolveRoleFromEmailSync(email: string | null | undefined): UserRole | null {
  const emailLower = (email || '').toLowerCase();
  if (emailLower === ADMIN_USER_EMAIL.toLowerCase()) return 'admin';
  if (emailLower === PERSONAL_USER_EMAIL.toLowerCase()) return 'user';
  return null;
}

async function resolveTrustedRole(firebaseUser: User): Promise<UserRole> {
  const syncRole = resolveRoleFromEmailSync(firebaseUser.email);
  if (syncRole) return syncRole;

  const hasAdminMarker = await checkAdminMarker(firebaseUser.uid);
  if (hasAdminMarker) return 'admin';

  return 'user';
}

function buildImmediateProfile(firebaseUser: User, trustedRole: UserRole): UserProfile {
  const cachedName = readCachedDisplayName(firebaseUser.uid);
  return {
    uid: firebaseUser.uid,
    displayName: cachedName || (trustedRole === 'admin' ? 'Administrator' : ''),
    email: firebaseUser.email || '',
    role: trustedRole,
    accountStatus: 'active',
    timezone: getBrowserTimezone(),
    themePreference: 'dark',
    photoUrl: '',
    morningStartHour: DEFAULT_GREETING_BOUNDARIES.morningStartHour,
    afternoonStartHour: DEFAULT_GREETING_BOUNDARIES.afternoonStartHour,
    eveningStartHour: DEFAULT_GREETING_BOUNDARIES.eveningStartHour,
    nightStartHour: DEFAULT_GREETING_BOUNDARIES.nightStartHour,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [connectionStatus, setConnectionStatus] = useState<
    'checking' | 'online' | 'offline' | 'unconfigured'
  >(isFirebaseConfigured ? 'checking' : 'unconfigured');
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [setupLocked, setSetupLocked] = useState<Record<UserRole, boolean>>(readLocalSetupLocks);
  const [setupStatusLoading, setSetupStatusLoading] = useState<boolean>(false);

  const lockRoleSetup = useCallback(async (targetRole: UserRole, persistRemote = true) => {
    writeLocalSetupLock(targetRole);
    setSetupLocked((prev) => (prev[targetRole] ? prev : { ...prev, [targetRole]: true }));
    if (persistRemote) {
      void markSetupLocked(targetRole);
    }
  }, []);

  useEffect(() => {
    let active = true;
    testConnection().then((status) => {
      if (active) setConnectionStatus(status);
    });
    if (isFirebaseConfigured) {
      Promise.all([fetchSetupLockStatus('user'), fetchSetupLockStatus('admin')]).then(
        ([userLocked, adminLocked]) => {
          if (!active) return;
          setSetupLocked((prev) => {
            const next = {
              user: prev.user || userLocked === true,
              admin: prev.admin || adminLocked === true,
            };
            if (next.user) writeLocalSetupLock('user');
            if (next.admin) writeLocalSetupLock('admin');
            return next;
          });
        },
      );
    }
    return () => {
      active = false;
    };
  }, []);

  const recheckConnection = useCallback(async () => {
    setConnectionStatus('checking');
    const status = await testConnection(true);
    setConnectionStatus(status);
    return status;
  }, []);

  const hydrateFirebaseUser = useCallback(async (firebaseUser: User, knownRole?: UserRole) => {
    // Refresh emailVerified & ID token in case user verified via Gmail link recently
    await withTimeout(firebaseUser.reload(), 2500).catch(() => {});
    await withTimeout(firebaseUser.getIdToken(true), 2500).catch(() => {});

    const trustedRole = knownRole ?? (await withTimeout(resolveTrustedRole(firebaseUser), 2500).catch(() => 'user' as UserRole));
    let existingProfile: UserProfile | null = null;
    try {
      existingProfile = await withTimeout(fetchUserProfile(firebaseUser.uid), 2500);
    } catch {
      existingProfile = null;
    }

    if (!existingProfile && firebaseUser.emailVerified) {
      try {
        existingProfile = await withTimeout(
          createUserProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            role: trustedRole,
            displayName:
              readCachedDisplayName(firebaseUser.uid) ||
              (trustedRole === 'admin' ? 'Administrator' : ''),
            themePreference: 'dark',
            timezone: getBrowserTimezone(),
          }),
          3000,
        );
      } catch {
        existingProfile = null;
      }
    }

    if (existingProfile?.displayName) {
      writeCachedDisplayName(firebaseUser.uid, existingProfile.displayName);
    }

    if (!existingProfile) {
      existingProfile = buildImmediateProfile(firebaseUser, trustedRole);
    }

    return {
      trustedRole,
      userProfile: {
        ...existingProfile,
        role: trustedRole,
        themePreference: 'dark' as ThemeMode,
      },
    };
  }, []);

  // Restore persisted Firebase session cleanly on refresh without hanging.
  useEffect(() => {
    if (!auth) {
      setRole(null);
      setProfile(null);
      setAuthReady(true);
      return;
    }

    const safetyTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 1500);

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      window.clearTimeout(safetyTimer);

      if (!firebaseUser) {
        setUser(null);
        setRole(null);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const syncRole = resolveRoleFromEmailSync(firebaseUser.email);
      setUser(firebaseUser);
      if (syncRole) {
        setRole(syncRole);
        setProfile((prev) =>
          prev?.uid === firebaseUser.uid ? prev : buildImmediateProfile(firebaseUser, syncRole),
        );
        setAuthReady(true);
      }

      // Hydrate full Firestore profile asynchronously without stalling navigation
      void hydrateFirebaseUser(firebaseUser, syncRole ?? undefined).then(
        ({ trustedRole, userProfile }) => {
          setRole(trustedRole);
          setProfile((prev) => {
            if (!prev || prev.uid !== firebaseUser.uid) return userProfile;
            return {
              ...userProfile,
              displayName: userProfile.displayName || prev.displayName,
            };
          });
          setAuthReady(true);
        },
      );
    });

    return () => {
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [hydrateFirebaseUser]);

  const signInWithPassword = useCallback(
    async (email: string, password: string, expectedRole: UserRole): Promise<UserRole> => {
      if (!auth) {
        throw new Error('Firebase Authentication is not configured.');
      }
      setAuthError(null);

      const normalized = email.trim().toLowerCase();
      if (expectedRole === 'admin' && normalized !== ADMIN_USER_EMAIL.toLowerCase()) {
        const msg = 'This email is not authorized for Administrator access.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (expectedRole === 'user' && normalized !== PERSONAL_USER_EMAIL.toLowerCase()) {
        const msg = 'This email is not authorized for Personal User access.';
        setAuthError(msg);
        throw new Error(msg);
      }

      try {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const firebaseUser = credential.user;
        const trustedRole = resolveRoleFromEmailSync(firebaseUser.email) ?? expectedRole;

        if (expectedRole !== trustedRole) {
          await firebaseSignOut(auth);
          setUser(null);
          setProfile(null);
          setRole(null);
          const msg = 'This account does not match the selected role.';
          setAuthError(msg);
          throw new Error(msg);
        }

        // Navigate immediately — hydrate Firestore profile & setup lock in background
        setUser(firebaseUser);
        setRole(trustedRole);
        setProfile(buildImmediateProfile(firebaseUser, trustedRole));
        void lockRoleSetup(trustedRole, true);
        void hydrateFirebaseUser(firebaseUser, trustedRole).then(({ userProfile }) => {
          setProfile((prev) => ({
            ...userProfile,
            displayName: userProfile.displayName || prev?.displayName || '',
          }));
        });
        return trustedRole;
      } catch (error) {
        const msg = mapAuthErrorMessage(error, setupLocked[expectedRole]);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [hydrateFirebaseUser, lockRoleSetup, setupLocked],
  );

  const createAccount = useCallback(
    async (email: string, password: string, expectedRole: UserRole): Promise<UserRole> => {
      if (!auth) {
        throw new Error('Firebase Authentication is not configured.');
      }
      setAuthError(null);

      if (setupLocked[expectedRole]) {
        const msg = 'This account is already set up and locked. Please sign in or use Reset password?.';
        setAuthError(msg);
        throw new Error(msg);
      }

      const normalized = email.trim().toLowerCase();
      if (expectedRole === 'admin' && normalized !== ADMIN_USER_EMAIL.toLowerCase()) {
        const msg = 'This email is not authorized for Administrator account setup.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (expectedRole === 'user' && normalized !== PERSONAL_USER_EMAIL.toLowerCase()) {
        const msg = 'This email is not authorized for Personal User account setup.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (password.length < 6) {
        const msg = 'Password must be at least 6 characters.';
        setAuthError(msg);
        throw new Error(msg);
      }

      try {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const firebaseUser = credential.user;
        const trustedRole = resolveRoleFromEmailSync(firebaseUser.email) ?? expectedRole;

        setUser(firebaseUser);
        setRole(trustedRole);
        setProfile(buildImmediateProfile(firebaseUser, trustedRole));
        void sendEmailVerification(firebaseUser).catch(() => {});
        void lockRoleSetup(trustedRole, true);
        void hydrateFirebaseUser(firebaseUser, trustedRole).then(({ userProfile }) => {
          setProfile((prev) => ({
            ...userProfile,
            displayName: userProfile.displayName || prev?.displayName || '',
          }));
        });
        return trustedRole;
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : '';
        if (code === 'auth/email-already-in-use') {
          void lockRoleSetup(expectedRole, false);
        }
        const msg = mapAuthErrorMessage(error, code === 'auth/email-already-in-use');
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [hydrateFirebaseUser, lockRoleSetup, setupLocked],
  );

  const resetPassword = useCallback(async (email: string) => {
    if (!auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      throw new Error('Enter a valid email address first.');
    }
    try {
      await sendPasswordResetEmail(auth, clean);
    } catch (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const signOut = useCallback(async () => {
    if (auth?.currentUser) {
      await firebaseSignOut(auth);
    }
    setUser(null);
    setProfile(null);
    setRole(null);
    setAuthError(null);
  }, []);

  const refreshAuthState = useCallback(async () => {
    if (!auth?.currentUser) return;
    await auth.currentUser.reload();
    const reloaded = auth.currentUser;
    setUser(reloaded);
    const { trustedRole, userProfile } = await hydrateFirebaseUser(reloaded);
    setRole(trustedRole);
    setProfile(userProfile);
  }, [hydrateFirebaseUser]);

  const sendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) throw new Error('No signed-in account.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const saveProfileChanges = useCallback(
    async (
      targetUid: string,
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
    ) => {
      if (!user) throw new Error('You must be signed in.');

      const isSelfUser = role === 'user' && targetUid === user.uid;
      if (role !== 'admin' && !isSelfUser) {
        throw new Error('You can only update your own profile name.');
      }

      const nextName =
        updates.displayName !== undefined ? updates.displayName.trim() : undefined;
      const previousProfile = profile;

      // Personal User persists displayName & timezone to Firestore (creating parent doc if missing)
      if (isSelfUser) {
        const safeUpdates: { displayName?: string; timezone?: string } = {};
        if (nextName !== undefined) safeUpdates.displayName = nextName;
        if (updates.timezone !== undefined) safeUpdates.timezone = updates.timezone;

        try {
          if (!user.emailVerified) {
            await withTimeout(user.reload(), 3000).catch(() => {});
            await withTimeout(user.getIdToken(true), 3000).catch(() => {});
          }
          const existing = await withTimeout(fetchUserProfile(targetUid), 5000);
          if (existing) {
            await withTimeout(updateProfileDoc(targetUid, safeUpdates), 8000);
          } else {
            await withTimeout(
              createUserProfile({
                uid: user.uid,
                email: user.email || '',
                role: 'user',
                displayName: nextName ?? profile?.displayName ?? '',
                timezone: updates.timezone || getBrowserTimezone(),
                themePreference: 'dark',
              }),
              8000,
            );
          }
          if (nextName !== undefined) writeCachedDisplayName(user.uid, nextName);
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  ...(nextName !== undefined ? { displayName: nextName } : {}),
                  ...(updates.timezone !== undefined ? { timezone: updates.timezone } : {}),
                  themePreference: 'dark',
                }
              : prev,
          );
          return;
        } catch (err) {
          if (previousProfile) setProfile(previousProfile);
          throw new Error(extractFirestoreMessage(err));
        }
      }

      try {
        await withTimeout(
          updateProfileDoc(targetUid, { ...updates, themePreference: 'dark' }),
          8000,
        );
        if (nextName !== undefined && targetUid === user.uid) {
          writeCachedDisplayName(user.uid, nextName);
        }
        if (targetUid === user.uid) {
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  ...(nextName !== undefined ? { displayName: nextName } : {}),
                  ...(updates.timezone !== undefined ? { timezone: updates.timezone } : {}),
                  themePreference: 'dark',
                }
              : prev,
          );
        }
      } catch (err) {
        if (previousProfile && targetUid === user.uid) setProfile(previousProfile);
        throw new Error(extractFirestoreMessage(err));
      }
    },
    [profile, role, user],
  );

  const greetingBoundaries: GreetingBoundaries = useMemo(
    () => ({
      morningStartHour:
        profile?.morningStartHour ?? DEFAULT_GREETING_BOUNDARIES.morningStartHour,
      afternoonStartHour:
        profile?.afternoonStartHour ?? DEFAULT_GREETING_BOUNDARIES.afternoonStartHour,
      eveningStartHour:
        profile?.eveningStartHour ?? DEFAULT_GREETING_BOUNDARIES.eveningStartHour,
      nightStartHour:
        profile?.nightStartHour ?? DEFAULT_GREETING_BOUNDARIES.nightStartHour,
    }),
    [profile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseConfigured: isFirebaseConfigured,
      connectionStatus,
      authReady,
      user,
      isLocalSession: false,
      profile,
      role,
      emailVerified: Boolean(user?.emailVerified),
      greetingBoundaries,
      authError,
      setupLocked,
      setupStatusLoading,
      signInWithPassword,
      createAccount,
      resetPassword,
      signOut,
      recheckConnection,
      refreshAuthState,
      sendVerificationEmail,
      saveProfileChanges,
      clearAuthError: () => setAuthError(null),
    }),
    [
      connectionStatus,
      authReady,
      user,
      profile,
      role,
      greetingBoundaries,
      authError,
      setupLocked,
      setupStatusLoading,
      signInWithPassword,
      createAccount,
      resetPassword,
      signOut,
      recheckConnection,
      refreshAuthState,
      sendVerificationEmail,
      saveProfileChanges,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
