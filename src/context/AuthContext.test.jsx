// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext.jsx';

const mockSignIn = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue();
const mockResetEmail = vi.fn().mockResolvedValue();
const mockReload = vi.fn();
const mockApiRequest = vi.fn();
let mockBackendConfigured = false;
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
    apiBaseUrl: 'http://localhost:4001/api',
    get isBackendConfigured() {
      return mockBackendConfigured;
    },
    allowedEmails: ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
    adminEmails: ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
    partners: { partner1Name: 'Gokul', partner2Name: 'Sharanth' },
  },
  isEmailAllowlistedClient: (email) =>
    ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'].includes(
      String(email || '').trim().toLowerCase()
    ),
  isAdminEmailClient: (email) =>
    ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'].includes(
      String(email || '').trim().toLowerCase()
    ),
  isLocalDevAuthBypass: () => false,
}));

vi.mock('../services/api/apiClient.js', () => ({
  apiRequest: (...args) => mockApiRequest(...args),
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
      <span data-testid="admin">{String(auth.isAdmin)}</span>
      <span data-testid="method">{auth.user?.authMethod || 'none'}</span>
      <span data-testid="verified">{String(auth.isEmailVerified)}</span>
      <span data-testid="backend">{auth.backendStatus}</span>
      <span data-testid="error">{auth.authError}</span>
    </div>
  );
}

afterEach(() => {
  cleanup();
  mockSignIn.mockReset();
  mockSignOut.mockReset().mockResolvedValue();
  mockResetEmail.mockReset().mockResolvedValue();
  mockReload.mockReset();
  mockApiRequest.mockReset();
  mockBackendConfigured = false;
  authCallback = null;
});

describe('AuthContext dual Admin cookie auth and regular Firebase auth routing', () => {
  it('routes both Admin emails to backend /auth/admin/login without calling Firebase', async () => {
    mockBackendConfigured = true;
    mockApiRequest
      .mockResolvedValueOnce({ authenticated: false, isAdmin: false, user: null })
      .mockResolvedValueOnce({
        authenticated: true,
        isAdmin: true,
        role: 'admin',
        user: { uid: 'admin:prasanthgokul736@gmail.com', email: 'prasanthgokul736@gmail.com' },
        profile: { display_name: 'Gokul' },
      })
      .mockResolvedValueOnce({ loggedOut: true, sessionInvalidated: true })
      .mockResolvedValueOnce({
        authenticated: true,
        isAdmin: true,
        role: 'admin',
        user: { uid: 'admin:sharanyasiva4@gmail.com', email: 'sharanyasiva4@gmail.com' },
        profile: { display_name: 'Sharanya' },
      });

    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/auth/admin/session', { skipAuth: true });
    });

    await act(async () => {
      await ctx.login('prasanthgokul736@gmail.com', 'MockAdminSecret#123');
    });
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockApiRequest).toHaveBeenCalledWith('/auth/admin/login', {
      method: 'POST',
      body: { email: 'prasanthgokul736@gmail.com', password: 'MockAdminSecret#123' },
      skipAuth: true,
    });
    expect(screen.getByTestId('admin').textContent).toBe('true');
    expect(screen.getByTestId('method').textContent).toBe('admin-cookie');

    await act(async () => {
      await ctx.logout();
    });
    expect(mockApiRequest).toHaveBeenCalledWith('/auth/admin/logout', {
      method: 'POST',
      skipAuth: true,
    });
    expect(screen.getByTestId('email').textContent).toBe('none');

    await act(async () => {
      await ctx.login('sharanyasiva4@gmail.com', 'MockAdminSecret#123');
    });
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(screen.getByTestId('email').textContent).toBe('sharanyasiva4@gmail.com');
    expect(screen.getByTestId('admin').textContent).toBe('true');
  });

  it('restores Admin session across browser refresh from HTTP-only session check even when Firebase user is null', async () => {
    mockBackendConfigured = true;
    mockApiRequest.mockResolvedValueOnce({
      authenticated: true,
      isAdmin: true,
      role: 'admin',
      user: { uid: 'admin:sharanyasiva4@gmail.com', email: 'sharanyasiva4@gmail.com' },
      profile: { display_name: 'Sharanya' },
    });

    render(
      <AuthProvider>
        <Probe onReady={() => {}} />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('email').textContent).toBe('sharanyasiva4@gmail.com');
      expect(screen.getByTestId('admin').textContent).toBe('true');
      expect(screen.getByTestId('method').textContent).toBe('admin-cookie');
      expect(screen.getByTestId('backend').textContent).toBe('verified');
    });
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('routes non-Admin emails to Firebase Authentication without Admin privileges and blocks Firebase for Admin emails', async () => {
    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await waitFor(() => expect(authCallback).not.toBeNull());

    await expect(ctx.sendPasswordReset('prasanthgokul736@gmail.com')).rejects.toThrow(/shared password/i);
    expect(mockResetEmail).not.toHaveBeenCalled();

    await act(async () => {
      await ctx.sendPasswordReset('regular@gmail.com');
    });
    expect(mockResetEmail).toHaveBeenCalledWith('regular@gmail.com');

    mockSignIn.mockResolvedValueOnce({ uid: 'reg-1', email: 'regular@gmail.com', emailVerified: true });
    await act(async () => {
      await ctx.login('regular@gmail.com', 'MockAdminSecret#123');
    });
    expect(mockSignIn).toHaveBeenCalledWith('regular@gmail.com', 'MockAdminSecret#123');
    expect(mockApiRequest).not.toHaveBeenCalledWith('/auth/admin/login', expect.anything());

    await act(async () => {
      await authCallback({ uid: 'reg-1', email: 'regular@gmail.com', emailVerified: true });
    });
    expect(screen.getByTestId('email').textContent).toBe('regular@gmail.com');
    expect(screen.getByTestId('admin').textContent).toBe('false');
    expect(screen.getByTestId('method').textContent).toBe('firebase');

    // Guard against any Firebase session claiming an Admin email
    await act(async () => {
      await authCallback({ uid: 'spoof', email: 'prasanthgokul736@gmail.com', emailVerified: true });
    });
    expect(mockSignOut).toHaveBeenCalled();
    expect(screen.getByTestId('email').textContent).toBe('none');
    expect(screen.getByTestId('error').textContent).toContain('Admin');
  });

  it('updates emailVerified state cleanly for non-Admin Firebase users when refreshVerification resolves verified', async () => {
    mockReload.mockResolvedValueOnce({
      uid: 'reg-2',
      email: 'regular@gmail.com',
      emailVerified: true,
      displayName: 'Regular User',
    });

    let ctx;
    render(
      <AuthProvider>
        <Probe onReady={(val) => { ctx = val; }} />
      </AuthProvider>
    );

    await waitFor(() => expect(authCallback).not.toBeNull());

    await act(async () => {
      await authCallback({ uid: 'reg-2', email: 'regular@gmail.com', emailVerified: false });
    });
    expect(screen.getByTestId('verified').textContent).toBe('false');
    expect(screen.getByTestId('admin').textContent).toBe('false');

    await act(async () => {
      await ctx.refreshVerification();
    });
    expect(screen.getByTestId('verified').textContent).toBe('true');
    expect(screen.getByTestId('admin').textContent).toBe('false');
  });
});
