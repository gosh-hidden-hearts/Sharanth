import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  ...(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
    ? { measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID }
    : {}),
};

const PLACEHOLDER_TOKENS = ['your-firebase-api-key', 'your-project-id', 'your-firebase-app-id'];

export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      !PLACEHOLDER_TOKENS.some((token) =>
        Object.values(firebaseConfig).some((val) => String(val).includes(token))
      )
  );
}

let appInstance = null;
let authInstance = null;
let analyticsInstance = null;

if (isFirebaseConfigured()) {
  appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);

  if (typeof window !== 'undefined') {
    setPersistence(authInstance, browserLocalPersistence).catch(() => {});

    if (firebaseConfig.measurementId) {
      isAnalyticsSupported()
        .then((supported) => {
          if (supported && appInstance) {
            analyticsInstance = getAnalytics(appInstance);
          }
        })
        .catch(() => {});
    }
  }
}

export const firebaseApp = appInstance;
export const firebaseAuth = authInstance;
export function getFirebaseAnalytics() {
  return analyticsInstance;
}

export async function signInWithEmailPassword(email, password) {
  if (!firebaseAuth) {
    throw new Error('Firebase Authentication is awaiting environment configuration.');
  }
  const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
  return credential.user;
}

export async function signOutFirebase() {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}

export async function requestVerificationEmail() {
  if (!firebaseAuth?.currentUser) {
    throw new Error('No authenticated user session found.');
  }
  await sendEmailVerification(firebaseAuth.currentUser);
}

export async function getFirebaseIdToken(forceRefresh = false) {
  if (!firebaseAuth?.currentUser) return null;
  return firebaseAuth.currentUser.getIdToken(forceRefresh);
}

export function subscribeToAuthChanges(callback) {
  if (!firebaseAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, callback);
}
