// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext.jsx';

const mockSignIn = vi.fn();
const mockSignOut = vi.fn();
const mockResetEmail = vi.fn();
const mockReload = vi.fn();
let authCallback = null;

vi.mock('../services/firebase/firebaseClient.js', () => ({
  getFirebaseIdToken: vi.fn().mockResolvedValue('tok-123'),
  isFirebaseConfigured: () => true,
  reloadCurrentUser: (...args) => mockReload(...args),
  requestVerificationEmail: vi.fn(),
  sendResetPasswordEmail: (...args) => mockResetEmail(...args),
  signInWithEmailPassword: (...args) => mockSignIn(...args),
  signOutFirebase: (...args) => mockSignOut(...args),
  subscribeToAuthChanges: (cb) => {
    authCallback = cb;
    cb(null);
    return () => {};
  },
}));

vi.mock('../config/appConfig.js', () => ({
  appConfig: {
    appName: 'US',
    appVersion: '0.2.0',
    apiBaseUrl: '',
    isBackendConfigured: false,
    allowedEmails: ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
    partners: { partner1Name: 'Gokul', partner2Name: 'Sharanth' },
  },
  isEmailAllowlistedClient: (email) =>
    ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'].includes(
      String(email || '').trim().toLowerCase()
    ),
}));

vi.mock('../services/api/apiClient.js', () => ({
  apiRequest: vi.fn(),
}));

vi.mock('../services/supabase/supabaseClient.js', () => ({
  resetSupabaseClient: vi.fn(),
}));

function Probe({ onReady }) {
  const auth = useAuth();
  onReady(auth);
  return (
    <div>
      <span data-testid="email">{auth.user?.email || 'none'}</span>
      <span data-testid="verified">{String(auth.isEmailVerified)}</span>
      <span data-testid="backend">{auth.backendStatus}</span>
      <span data-testid="error">{auth.authError}</span>
    </div>
  );
}

afterEach(() => {
  cleanup();
  mockSignIn.mockReset();
  mockSignOut.mockReset();
  mockResetEmail.mockReset();
  mockReload.mockReset();
  authCallback = null;
});

describe('AuthContext allowlist, verification, reset, and offline resilience', () => {
  it('rejects non-allowlisted sign-in and password reset without calling Firebase', async () => {
    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await expect(ctx.login('intruder@example.com', 'secret')).rejects.toThrow(/allowlist/i);
    expect(mockSignIn).not.toHaveBeenCalled();

    await expect(ctx.sendPasswordReset('intruder@example.com')).rejects.toThrow(/restricted/i);
    expect(mockResetEmail).not.toHaveBeenCalled();
  });

  it('signs out non-allowlisted user pushed from auth listener and handles verified offline login/logout', async () => {
    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await act(async () => {
      await authCallback({ uid: 'bad', email: 'stranger@example.com', emailVerified: true });
    });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('email').textContent).toBe('none');
    expect(screen.getByTestId('error').textContent).toContain('restricted');

    await act(async () => {
      await authCallback({ uid: 'u1', email: 'prasanthgokul736@gmail.com', emailVerified: true });
    });
    await waitFor(() => {
      expect(screen.getByTestId('email').textContent).toBe('prasanthgokul736@gmail.com');
      expect(screen.getByTestId('verified').textContent).toBe('true');
      expect(screen.getByTestId('backend').textContent).toBe('backend-unconfigured');
    });

    await act(async () => {
      await ctx.logout();
    });
    expect(screen.getByTestId('email').textContent).toBe('none');
  });

  it('updates emailVerified state cleanly when refreshVerification resolves verified', async () => {
    mockReload.mockResolvedValueOnce({
      uid: 'u2',
      email: 'sharanyasiva4@gmail.com',
      emailVerified: true,
      displayName: 'Sharanya',
    });
    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await act(async () => {
      await authCallback({ uid: 'u2', email: 'sharanyasiva4@gmail.com', emailVerified: false });
    });
    expect(screen.getByTestId('verified').textContent).toBe('false');

    await act(async () => {
      await ctx.refreshVerification();
    });
    expect(screen.getByTestId('verified').textContent).toBe('true');
  });
});
