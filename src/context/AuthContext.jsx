import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getFirebaseIdToken,
  isFirebaseConfigured,
  reloadCurrentUser,
  requestVerificationEmail,
  sendResetPasswordEmail,
  signInWithEmailPassword,
  signOutFirebase,
  subscribeToAuthChanges,
} from '../services/firebase/firebaseClient.js';
import { apiRequest } from '../services/api/apiClient.js';
import { resetSupabaseClient } from '../services/supabase/supabaseClient.js';
import { appConfig, isEmailAllowlistedClient } from '../config/appConfig.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [backendStatus, setBackendStatus] = useState('idle');
  const [profile, setProfile] = useState(null);
  const lastVerifiedUidRef = useRef(null);

  const configured = isFirebaseConfigured();

  const syncBackendSession = useCallback(async (firebaseUser) => {
    if (!firebaseUser?.emailVerified) {
      setBackendStatus('idle');
      return;
    }

    if (!appConfig.isBackendConfigured) {
      setBackendStatus('backend-unconfigured');
      return;
    }

    if (lastVerifiedUidRef.current === firebaseUser.uid) {
      return;
    }

    setBackendStatus('verifying');
    try {
      const session = await apiRequest('/auth/session');
      if (session?.claimUpdated) {
        await getFirebaseIdToken(true);
      }
      lastVerifiedUidRef.current = firebaseUser.uid;
      setProfile(session?.profile || null);
      setBackendStatus('verified');
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        lastVerifiedUidRef.current = null;
        setBackendStatus('denied');
        setAuthError(error.message || 'Server rejected authorization.');
        await signOutFirebase();
        setUser(null);
        return;
      }
      if (error?.status === 503) {
        setBackendStatus('backend-unconfigured');
        return;
      }
      setBackendStatus('backend-offline');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (firebaseUser) => {
      if (!firebaseUser) {
        lastVerifiedUidRef.current = null;
        setUser(null);
        setProfile(null);
        setBackendStatus('idle');
        setLoading(false);
        return;
      }

      if (!isEmailAllowlistedClient(firebaseUser.email)) {
        lastVerifiedUidRef.current = null;
        setAuthError('Access restricted strictly to the two authorized couple accounts.');
        setBackendStatus('denied');
        await signOutFirebase();
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setAuthError('');
      setUser(firebaseUser);
      setLoading(false);
      await syncBackendSession(firebaseUser);
    });

    return () => unsubscribe();
  }, [syncBackendSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      backendStatus,
      profile,
      isFirebaseConfigured: configured,
      isEmailVerified: Boolean(user?.emailVerified),
      async login(email, password) {
        setAuthError('');
        if (!isEmailAllowlistedClient(email)) {
          const message = 'This email is not on the authorized two-user allowlist.';
          setAuthError(message);
          throw new Error(message);
        }
        const signedInUser = await signInWithEmailPassword(email, password);
        return signedInUser;
      },
      async logout() {
        try {
          if (user && appConfig.isBackendConfigured) {
            await apiRequest('/auth/logout', { method: 'POST' });
          }
        } catch {
          // Always clear local Firebase session even if backend is offline
        } finally {
          lastVerifiedUidRef.current = null;
          resetSupabaseClient();
          await signOutFirebase();
          setUser(null);
          setProfile(null);
          setBackendStatus('idle');
        }
      },
      async refreshVerification() {
        const refreshed = await reloadCurrentUser();
        if (refreshed) {
          setUser({
            uid: refreshed.uid,
            email: refreshed.email,
            emailVerified: Boolean(refreshed.emailVerified),
            displayName: refreshed.displayName || null,
          });
          if (refreshed.emailVerified) {
            lastVerifiedUidRef.current = null;
            await syncBackendSession(refreshed);
          }
        }
        return refreshed;
      },
      async resendVerificationEmail() {
        await requestVerificationEmail();
      },
      async sendPasswordReset(email) {
        if (!isEmailAllowlistedClient(email)) {
          throw new Error('Password reset is restricted to authorized couple emails.');
        }
        await sendResetPasswordEmail(email);
      },
    }),
    [user, loading, authError, backendStatus, profile, configured, syncBackendSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
