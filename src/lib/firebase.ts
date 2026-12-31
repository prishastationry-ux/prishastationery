import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth';
import {
  initializeFirestore,
  setLogLevel,
  doc,
  getDocFromServer
} from 'firebase/firestore';

// Set Firebase log level to silent so backoff and transport warnings are suppressed
try {
  setLogLevel('silent');
} catch (e) {}

// Suppress noisy Firestore WebChannel transport warning logs and quota exhaustion errors in console
if (typeof window !== 'undefined') {
  const originalWarn = console.warn;
  console.warn = (...args: any[]) => {
    const msg = args.join(' ');
    if (
      msg.includes('WebChannelConnection') ||
      msg.includes('transport errored') ||
      msg.includes("RPC 'Listen'") ||
      msg.includes('Disconnecting idle stream') ||
      msg.includes('resource-exhausted') ||
      msg.includes('Quota limit') ||
      msg.includes('Using maximum backoff delay') ||
      msg.includes('@firebase/firestore') ||
      msg.includes('WebSocket')
    ) {
      return; // Ignore
    }
    originalWarn(...args);
  };

  const originalError = console.error;
  console.error = (...args: any[]) => {
    const msg = args.join(' ');
    if (
      msg.includes('resource-exhausted') ||
      msg.includes('Quota limit') ||
      msg.includes('Quota exceeded') ||
      msg.includes('429') ||
      msg.includes("RPC 'Write'") ||
      msg.includes("RPC 'Listen'") ||
      msg.includes('Disconnecting idle stream') ||
      msg.includes('exceeds the maximum allowed size') ||
      msg.includes('Using maximum backoff delay') ||
      msg.includes('@firebase/firestore') ||
      msg.includes('WebSocket')
    ) {
      return; // Ignore
    }
    originalError(...args);
  };
}

const firebaseConfig = {
  projectId: "gen-lang-client-0958955246",
  appId: "1:767560405682:web:3089ca4f301b13ff042fab",
  apiKey: "AIzaSyBtbdzHASASU0rxb3wuWrldtbHATBWs4b4",
  authDomain: "gen-lang-client-0958955246.firebaseapp.com",
  storageBucket: "gen-lang-client-0958955246.firebasestorage.app",
  messagingSenderId: "767560405682",
};

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
  },
  "ai-studio-prishastationery-078f1f9e-2724-4c68-837f-5a6cd2f9d7c1"
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Strict single-owner Admin identity (verified via Google OAuth email_verified)
export const ADMIN_EMAIL = 'prishastationry@gmail.com';

export function isAdminAuthUser(user: User | null | undefined): boolean {
  if (!user) return false;
  return (
    Boolean(user.emailVerified) &&
    (user.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export async function signInAdminWithGoogle(): Promise<{ ok: boolean; user?: User; error?: string }> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (!isAdminAuthUser(user)) {
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        error: '❌ આ Google એકાઉન્ટને Admin લૉગિનની પરવાનગી નથી.'
      };
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('prisha_admin_auth_changed'));
    }
    return { ok: true, user };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, error: 'લૉગિન વિન્ડો બંધ કરી દેવામાં આવી.' };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error: '❌ આ ડોમેઇન Firebase Auth માં Authorized Domains માં ઉમેરવું જરૂરી છે.'
      };
    }
    return {
      ok: false,
      error: `❌ Google લૉગિનમાં ભૂલ આવી: ${err?.message || code || 'Unknown error'}`
    };
  }
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth).catch(() => {});
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('prisha_admin_auth_changed'));
  }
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
): FirestoreErrorInfo {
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
  return errInfo;
}

// Validate initial Firestore connectivity without exposing private data
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}
