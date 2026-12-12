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
import { appConfig, isAdminEmailClient, isLocalDevAuthBypass } from '../config/appConfig.js';

const DEV_MANUAL_LOGIN_KEY = 'us_dev_manual_login';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [backendStatus, setBackendStatus] = useState('idle');
  const [profile, setProfile] = useState(null);
  const lastVerifiedUidRef = useRef(null);
  const activeAuthMethodRef = useRef(null);

  const configured = isFirebaseConfigured();

  const syncBackendSession = useCallback(async (authTarget) => {
    if (!authTarget?.emailVerified) {
      setBackendStatus('idle');
      return;
    }

    if (!appConfig.isBackendConfigured) {
      setBackendStatus('backend-unconfigured');
      return;
    }

    if (lastVerifiedUidRef.current === authTarget.uid) {
      return;
    }

    setBackendStatus('verifying');
    try {
      const session = await apiRequest('/auth/session', {
        skipAuth: authTarget.authMethod === 'admin-cookie',
      });
      if (session?.claimUpdated && authTarget.authMethod !== 'admin-cookie') {
        await getFirebaseIdToken(true);
      }
      lastVerifiedUidRef.current = authTarget.uid;
      setProfile(session?.profile || null);
      setBackendStatus('verified');
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        lastVerifiedUidRef.current = null;
        activeAuthMethodRef.current = null;
        setBackendStatus('denied');
        setAuthError(error.message || 'Server rejected authorization.');
        await signOutFirebase().catch(() => {});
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
    let mounted = true;
    let adminSettled = false;
    let firebaseSettled = false;

    function finishLoadingIfReady() {
      if (mounted && adminSettled && firebaseSettled) {
        setLoading(false);
      }
    }

    async function checkExistingAdminSession() {
      if (!appConfig.isBackendConfigured) {
        adminSettled = true;
        finishLoadingIfReady();
        return false;
      }

      try {
        const sessionRes = await apiRequest('/auth/admin/session', { skipAuth: true });
        if (!mounted) return false;

        if (
          sessionRes?.authenticated &&
          sessionRes?.isAdmin &&
          isAdminEmailClient(sessionRes?.user?.email)
        ) {
          activeAuthMethodRef.current = 'admin-cookie';
          lastVerifiedUidRef.current = sessionRes.user.uid;
          await signOutFirebase().catch(() => {});
          if (!mounted) return true;
          setAuthError('');
          setUser({
            uid: sessionRes.user.uid,
            email: sessionRes.user.email,
            emailVerified: true,
            displayName: sessionRes.profile?.display_name || sessionRes.user.email,
            role: 'admin',
            isAdmin: true,
            authMethod: 'admin-cookie',
          });
          setProfile(sessionRes.profile || null);
          setBackendStatus('verified');
          adminSettled = true;
          setLoading(false);
          return true;
        }
      } catch (error) {
        if (mounted && error?.status === 401) {
          activeAuthMethodRef.current = null;
        }
      }

      if (import.meta.env.DEV && !import.meta.env.PROD && isLocalDevAuthBypass()) {
        try {
          const devRes = await apiRequest('/auth/admin/dev-session', {
            method: 'POST',
            skipAuth: true,
          });
          if (!mounted) return false;
          if (devRes?.authenticated && devRes?.isAdmin && devRes?.user) {
            activeAuthMethodRef.current = 'admin-cookie';
            lastVerifiedUidRef.current = devRes.user.uid;
            setAuthError('');
            setUser({
              uid: devRes.user.uid,
              email: devRes.user.email,
              emailVerified: true,
              displayName: devRes.profile?.display_name || devRes.user.email,
              role: 'admin',
              isAdmin: true,
              authMethod: 'admin-cookie',
            });
            setProfile(devRes.profile || null);
            setBackendStatus('verified');
            adminSettled = true;
            setLoading(false);
            return true;
          }
        } catch {
          if (!mounted) return false;
          const fallbackEmail = appConfig.adminEmails[0] || 'prasanthgokul736@gmail.com';
          activeAuthMethodRef.current = 'dev-local-offline';
          setAuthError('');
          setUser({
            uid: `admin:${fallbackEmail}`,
            email: fallbackEmail,
            emailVerified: true,
            displayName: appConfig.partners.partner1Name || fallbackEmail,
            role: 'admin',
            isAdmin: true,
            authMethod: 'dev-local-offline',
          });
          setProfile(null);
          setBackendStatus('backend-offline');
          adminSettled = true;
          setLoading(false);
          return true;
        }
      }

      adminSettled = true;
      finishLoadingIfReady();
      return false;
    }

    const adminCheckPromise = checkExistingAdminSession();

    const unsubscribe = subscribeToAuthChanges(async (firebaseUser) => {
      await adminCheckPromise;
      if (!mounted) return;

      if (activeAuthMethodRef.current === 'admin-cookie' || activeAuthMethodRef.current === 'dev-local-offline') {
        firebaseSettled = true;
        finishLoadingIfReady();
        return;
      }

      if (!firebaseUser) {
        lastVerifiedUidRef.current = null;
        activeAuthMethodRef.current = null;
        setUser(null);
        setProfile(null);
        setBackendStatus('idle');
        firebaseSettled = true;
        finishLoadingIfReady();
        return;
      }

      if (isAdminEmailClient(firebaseUser.email)) {
        lastVerifiedUidRef.current = null;
        activeAuthMethodRef.current = null;
        setAuthError('Admin accounts must sign in using Admin backend authentication.');
        setBackendStatus('denied');
        await signOutFirebase().catch(() => {});
        if (!mounted) return;
        setUser(null);
        setProfile(null);
        firebaseSettled = true;
        finishLoadingIfReady();
        return;
      }

      activeAuthMethodRef.current = 'firebase';
      const regularUser = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        emailVerified: Boolean(firebaseUser.emailVerified),
        displayName: firebaseUser.displayName || null,
        role: 'user',
        isAdmin: false,
        authMethod: 'firebase',
      };
      setAuthError('');
      setUser(regularUser);
      firebaseSettled = true;
      finishLoadingIfReady();
      await syncBackendSession(regularUser);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [syncBackendSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      backendStatus,
      profile,
      isFirebaseConfigured: configured,
      isAdmin: Boolean(user?.isAdmin === true),
      isEmailVerified: Boolean(user?.isAdmin || user?.emailVerified),
      async login(email, password) {
        const normalizedEmail = String(email || '').trim().toLowerCase();
        setAuthError('');

        if (isAdminEmailClient(normalizedEmail)) {
          if (!appConfig.isBackendConfigured) {
            const message = 'Backend Admin authentication service is not configured yet.';
            setAuthError(message);
            throw new Error(message);
          }

          await signOutFirebase().catch(() => {});

          const result = await apiRequest('/auth/admin/login', {
            method: 'POST',
            body: { email: normalizedEmail, password },
            skipAuth: true,
          });

          if (!result?.authenticated || !result?.isAdmin || !result?.user) {
            const message = 'Invalid email or password for Admin account.';
            setAuthError(message);
            throw new Error(message);
          }

          const adminUser = {
            uid: result.user.uid,
            email: result.user.email,
            emailVerified: true,
            displayName: result.profile?.display_name || result.user.email,
            role: 'admin',
            isAdmin: true,
            authMethod: 'admin-cookie',
          };

          activeAuthMethodRef.current = 'admin-cookie';
          lastVerifiedUidRef.current = adminUser.uid;
          if (typeof window !== 'undefined') {
            window.sessionStorage?.removeItem(DEV_MANUAL_LOGIN_KEY);
          }
          setUser(adminUser);
          setProfile(result.profile || null);
          setBackendStatus('verified');
          setLoading(false);
          return adminUser;
        }

        const signedInUser = await signInWithEmailPassword(normalizedEmail, password);
        return signedInUser;
      },
      async logout() {
        const wasAdminCookie =
          activeAuthMethodRef.current === 'admin-cookie' ||
          user?.authMethod === 'admin-cookie' ||
          user?.isAdmin === true;

        if (import.meta.env.DEV && !import.meta.env.PROD && typeof window !== 'undefined') {
          window.sessionStorage?.setItem(DEV_MANUAL_LOGIN_KEY, '1');
        }

        try {
          if (appConfig.isBackendConfigured) {
            if (wasAdminCookie) {
              await apiRequest('/auth/admin/logout', { method: 'POST', skipAuth: true });
            } else if (user) {
              await apiRequest('/auth/logout', { method: 'POST' });
            }
          }
        } catch {
          // Always clear local session even if backend is unreachable
        } finally {
          activeAuthMethodRef.current = null;
          lastVerifiedUidRef.current = null;
          resetSupabaseClient();
          await signOutFirebase().catch(() => {});
          setUser(null);
          setProfile(null);
          setBackendStatus('idle');
        }
      },
      async refreshVerification() {
        if (activeAuthMethodRef.current === 'admin-cookie' || user?.isAdmin) {
          return user;
        }
        const refreshed = await reloadCurrentUser();
        if (refreshed) {
          const updatedUser = {
            uid: refreshed.uid,
            email: refreshed.email,
            emailVerified: Boolean(refreshed.emailVerified),
            displayName: refreshed.displayName || null,
            role: 'user',
            isAdmin: false,
            authMethod: 'firebase',
          };
          setUser(updatedUser);
          if (refreshed.emailVerified) {
            lastVerifiedUidRef.current = null;
            await syncBackendSession(updatedUser);
          }
        }
        return refreshed;
      },
      async resendVerificationEmail() {
        if (activeAuthMethodRef.current === 'admin-cookie' || user?.isAdmin) {
          return;
        }
        await requestVerificationEmail();
      },
      async sendPasswordReset(email) {
        const normalizedEmail = String(email || '').trim().toLowerCase();
        if (isAdminEmailClient(normalizedEmail)) {
          throw new Error(
            'Admin accounts authenticate via the backend shared password and do not use Firebase password reset.'
          );
        }
        await sendResetPasswordEmail(normalizedEmail);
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
