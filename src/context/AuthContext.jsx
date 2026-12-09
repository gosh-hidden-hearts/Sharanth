import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  isFirebaseConfigured,
  signInWithEmailPassword,
  signOutFirebase,
  subscribeToAuthChanges,
} from '../services/firebase/firebaseClient.js';
import { isEmailAllowlistedClient } from '../config/appConfig.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const configured = isFirebaseConfigured();

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      if (!isEmailAllowlistedClient(firebaseUser.email)) {
        setAuthError('Access restricted strictly to authorized couple accounts.');
        await signOutFirebase();
        setUser(null);
        setLoading(false);
        return;
      }

      setAuthError('');
      setUser(firebaseUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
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
        await signOutFirebase();
        setUser(null);
      },
    }),
    [user, loading, authError, configured]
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
