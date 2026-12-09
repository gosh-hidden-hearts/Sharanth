import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import {
  getAuth,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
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

export function formatFirebaseAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/user-not-found':
      return 'This authorized account has not been created in Firebase Console yet. Please add it under Authentication -> Users.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again or use Forgot password.';
    case 'auth/invalid-credential':
      return 'Invalid credentials, or this account is not yet registered in Firebase Console.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console (Authentication -> Sign-in method).';
    case 'auth/too-many-requests':
      return 'Too many requests detected. Please wait a few minutes before trying again.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Network error communicating with Firebase Authentication.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

export async function signInWithEmailPassword(email, password) {
  if (!firebaseAuth) {
    throw new Error('Firebase Authentication is awaiting environment configuration.');
  }
  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
    return credential.user;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function signOutFirebase() {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}

export async function requestVerificationEmail() {
  if (!firebaseAuth?.currentUser) {
    throw new Error('No authenticated user session found.');
  }
  try {
    await sendEmailVerification(firebaseAuth.currentUser);
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function sendResetPasswordEmail(email) {
  if (!firebaseAuth) {
    throw new Error('Firebase Authentication is awaiting environment configuration.');
  }
  try {
    await sendPasswordResetEmail(firebaseAuth, email);
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function reloadCurrentUser() {
  if (!firebaseAuth?.currentUser) return null;
  await firebaseAuth.currentUser.reload();
  await firebaseAuth.currentUser.getIdToken(true);
  return firebaseAuth.currentUser;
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
  return onIdTokenChanged(firebaseAuth, callback);
}
