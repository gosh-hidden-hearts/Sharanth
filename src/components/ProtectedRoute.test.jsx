// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute.jsx';

const mockState = {
  user: null,
  loading: false,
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
});
