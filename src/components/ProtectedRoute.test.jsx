// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute.jsx';
import { AdminRoute } from './AdminRoute.jsx';

const mockState = {
  user: null,
  loading: false,
  isAdmin: false,
  isEmailVerified: false,
  logout: vi.fn(),
  refreshVerification: vi.fn(),
  resendVerificationEmail: vi.fn(),
};

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockState,
}));

afterEach(() => {
  cleanup();
  mockState.user = null;
  mockState.loading = false;
  mockState.isAdmin = false;
  mockState.isEmailVerified = false;
  mockState.logout.mockReset();
  mockState.refreshVerification.mockReset();
  mockState.resendVerificationEmail.mockReset();
});

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Private Sanctuary</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Screen')).toBeTruthy();
    expect(screen.queryByText('Private Sanctuary')).toBeNull();
  });

  it('blocks unverified users behind EmailVerificationGate and supports resend/refresh', async () => {
    mockState.user = { uid: 'u1', email: 'prasanthgokul736@gmail.com', emailVerified: false };
    mockState.isEmailVerified = false;
    mockState.resendVerificationEmail.mockResolvedValueOnce();
    mockState.refreshVerification.mockResolvedValueOnce({ emailVerified: false });

    render(
      <MemoryRouter initialEntries={['/']}>
        <ProtectedRoute>
          <div>Private Sanctuary</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText('Email Verification Required')).toBeTruthy();
    expect(screen.queryByText('Private Sanctuary')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Resend Verification Email/i }));
    await waitFor(() => {
      expect(mockState.resendVerificationEmail).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    await waitFor(() => {
      expect(mockState.refreshVerification).toHaveBeenCalledTimes(1);
    });
  });

  it('renders protected children for verified allowlisted user', () => {
    mockState.user = { uid: 'u1', email: 'sharanyasiva4@gmail.com', emailVerified: true };
    mockState.isEmailVerified = true;

    render(
      <MemoryRouter initialEntries={['/']}>
        <ProtectedRoute>
          <div>Private Sanctuary</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText('Private Sanctuary')).toBeTruthy();
  });

  it('restricts AdminRoute exclusively to authenticated Admin sessions and blocks regular Firebase users', () => {
    mockState.user = {
      uid: 'reg-1',
      email: 'someone@gmail.com',
      emailVerified: true,
      isAdmin: false,
      authMethod: 'firebase',
    };
    mockState.isAdmin = false;
    mockState.isEmailVerified = true;

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminRoute>
          <div>Admin Sanctuary</div>
        </AdminRoute>
      </MemoryRouter>
    );

    expect(screen.queryByText('Admin Sanctuary')).toBeNull();
    expect(screen.getByText(/Admin Access Restricted/i)).toBeTruthy();
    expect(screen.getByText(/someone@gmail.com/i)).toBeTruthy();

    cleanup();

    mockState.user = {
      uid: 'admin:prasanthgokul736@gmail.com',
      email: 'prasanthgokul736@gmail.com',
      emailVerified: true,
      isAdmin: true,
      authMethod: 'admin-cookie',
    };
    mockState.isAdmin = true;

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminRoute>
          <div>Admin Sanctuary</div>
        </AdminRoute>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Sanctuary')).toBeTruthy();
  });
});

describe('public route guards', () => {
  it('renders protected children without authentication', () => {
    render(
      <ProtectedRoute>
        <div>Private Sanctuary</div>
      </ProtectedRoute>
    );

    expect(screen.getByText('Private Sanctuary')).toBeTruthy();
  });

  it('renders admin children without authentication', () => {
    render(
      <AdminRoute>
        <div>Admin Sanctuary</div>
      </AdminRoute>
    );

    expect(screen.getByText('Admin Sanctuary')).toBeTruthy();
  });
});
