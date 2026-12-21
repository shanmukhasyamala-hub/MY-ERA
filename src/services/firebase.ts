import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (env.VITE_FIREBASE_APP_ID || '').trim(),
};

export const firebaseDatabaseId = (env.VITE_FIREBASE_DATABASE_ID || '').trim() || undefined;
export const firebaseVapidKey = (env.VITE_FIREBASE_VAPID_KEY || '').trim();

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export const missingFirebaseEnvKeys = REQUIRED_FIREBASE_ENV_KEYS.filter(
  (key) => !String(env[key] || '').trim()
);

export const isFirebaseConfigured = missingFirebaseEnvKeys.length === 0;

if (!isFirebaseConfigured) {
  console.warn(
    `[MY ERA] Missing Firebase environment variables: ${missingFirebaseEnvKeys.join(', ')}. Add them in Environment Variables / Secrets (or .env) for your Firebase project.`
  );
}

// Guard module-level initialization so the app renders a helpful setup checklist instead of crashing before env vars are entered
const initConfig = isFirebaseConfigured
  ? firebaseConfig
  : {
      apiKey: 'pending-env-configuration',
      authDomain: 'my-era-66103.firebaseapp.com',
      projectId: 'my-era-66103',
      storageBucket: 'my-era-66103.firebasestorage.app',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:0000000000000000000000',
    };

function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function createFirestoreInstance(firebaseApp: FirebaseApp): Firestore {
  // experimentalAutoDetectLongPolling prevents "client is offline" stalls behind proxies,
  // firewalls, and embedded preview iframes where WebChannel streaming is blocked.
  const embedded = isEmbeddedIframe();

  // In cross-origin iframes (e.g. preview frames), persistentMultipleTabManager can deadlock
  // lease negotiation under partitioned storage; use single-tab ownership there, and multi-tab
  // persistence on top-level windows (Vercel / standalone PWA).
  try {
    const localCache = persistentLocalCache({
      tabManager: embedded
        ? persistentSingleTabManager({ forceOwnership: true })
        : persistentMultipleTabManager(),
    });
    return firebaseDatabaseId
      ? initializeFirestore(
          firebaseApp,
          { localCache, experimentalAutoDetectLongPolling: true },
          firebaseDatabaseId
        )
      : initializeFirestore(firebaseApp, {
          localCache,
          experimentalAutoDetectLongPolling: true,
        });
  } catch {
    try {
      const fallbackSettings = {
        localCache: memoryLocalCache(),
        experimentalAutoDetectLongPolling: true,
      };
      return firebaseDatabaseId
        ? initializeFirestore(firebaseApp, fallbackSettings, firebaseDatabaseId)
        : initializeFirestore(firebaseApp, fallbackSettings);
    } catch {
      return firebaseDatabaseId
        ? getFirestore(firebaseApp, firebaseDatabaseId)
        : getFirestore(firebaseApp);
    }
  }
}

export const app = initializeApp(initConfig);
export const db = createFirestoreInstance(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

if (isFirebaseConfigured) {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('Could not enforce browserLocalPersistence:', err);
  });
  // Ensure Firestore network transport is explicitly active on boot
  enableNetwork(db).catch(() => {});
}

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn(
        `[MY ERA] Could not reach Cloud Firestore for project "${firebaseConfig.projectId}". Confirm Cloud Firestore Database is created in Firebase Console and check your network.`
      );
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  window.setTimeout(() => {
    void testConnection();
  }, 1500);
}
