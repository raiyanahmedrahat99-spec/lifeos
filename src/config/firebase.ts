import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence, type Auth } from 'firebase/auth';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

interface FirebasePublicConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

const defaultWebConfig: FirebasePublicConfig = {
  apiKey: 'AIzaSyAHLvk_B5nIecoiVz6GnRhg08iFXv5tBBs',
  authDomain: 'lifeos-2e8d7.firebaseapp.com',
  projectId: 'lifeos-2e8d7',
  storageBucket: 'lifeos-2e8d7.firebasestorage.app',
  messagingSenderId: '609703459334',
  appId: '1:609703459334:web:96fb9488b1a18bddaa2187',
  measurementId: 'G-9S822JLXNM',
};

const envConfig = {
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
};

const resolvedConfig: FirebasePublicConfig = envConfig.apiKey
  ? (envConfig as FirebasePublicConfig)
  : defaultWebConfig;

export const isFirebaseConfigured = Boolean(
  resolvedConfig.apiKey &&
    resolvedConfig.projectId &&
    resolvedConfig.appId &&
    resolvedConfig.authDomain,
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let analyticsInstance: Analytics | null = null;

if (isFirebaseConfigured) {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(resolvedConfig);
  authInstance = getAuth(appInstance);
  setPersistence(authInstance, browserLocalPersistence).catch(() => {
    // Ignore persistence fallback errors in restricted browser contexts
  });
  try {
    dbInstance = resolvedConfig.firestoreDatabaseId
      ? initializeFirestore(
          appInstance,
          { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true },
          resolvedConfig.firestoreDatabaseId,
        )
      : initializeFirestore(appInstance, {
          experimentalAutoDetectLongPolling: true,
          ignoreUndefinedProperties: true,
        });
  } catch {
    dbInstance = resolvedConfig.firestoreDatabaseId
      ? getFirestore(appInstance, resolvedConfig.firestoreDatabaseId)
      : getFirestore(appInstance);
  }

  if (typeof window !== 'undefined' && resolvedConfig.measurementId) {
    isSupported()
      .then((supported) => {
        if (supported && appInstance) {
          analyticsInstance = getAnalytics(appInstance);
        }
      })
      .catch(() => {
        // Analytics unavailable in restricted browser contexts
      });
  }
}

export const app = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const getFirebaseAnalytics = () => analyticsInstance;
export const activeProjectId = resolvedConfig.projectId || '';
export const activeDatabaseId = resolvedConfig.firestoreDatabaseId || '(default)';

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) ?? [],
    },
  };
  const errorCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code).toLowerCase()
      : '';
  const errorMsg = errInfo.error.toLowerCase();
  const isOfflineLike =
    errorCode === 'unavailable' ||
    errorMsg.includes('client is offline') ||
    errorMsg.includes('could not reach cloud firestore');

  if (!isOfflineLike) {
    console.error('Firestore Error:', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

export function extractFirestoreMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'You do not have permission to perform this action. If your email is not yet verified, please verify it from your profile.';
        }
        if (parsed.error.toLowerCase().includes('quota')) {
          return 'Daily database quota has been reached. It resets at midnight Pacific time.';
        }
        if (parsed.error.toLowerCase().includes('offline')) {
          return 'Database is currently unreachable. Check your internet connection.';
        }
        return parsed.error;
      }
    } catch {
      // Not a JSON-wrapped Firestore error
    }
    return error.message;
  }
  return 'An unexpected error occurred while accessing the database.';
}

let connectionTested = false;

export async function testConnection(force = false): Promise<'online' | 'offline' | 'unconfigured'> {
  if (!db) return 'unconfigured';
  if (connectionTested && !force) return 'online';
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'offline';
  }
  try {
    await Promise.race([
      getDocFromServer(doc(db, '_health', 'ping')),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('the client is offline')), 3500),
      ),
    ]);
    connectionTested = true;
    return 'online';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code).toLowerCase()
        : '';
    const msg = error instanceof Error ? error.message.toLowerCase() : '';

    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('could not reach cloud firestore backend')
    ) {
      return 'offline';
    }

    // Any server-side response (e.g. permission-denied from rules) confirms Firestore is reachable.
    connectionTested = true;
    return 'online';
  }
}
