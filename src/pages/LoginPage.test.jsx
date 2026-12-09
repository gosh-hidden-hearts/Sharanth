// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from './LoginPage.jsx';

const mockLogin = vi.fn();
const mockReset = vi.fn();

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: null,
    authError: '',
    isFirebaseConfigured: true,
    login: mockLogin,
    sendPasswordReset: mockReset,
  }),
}));

vi.mock('../hooks/useBackendHealth.js', () => ({
  useBackendHealth: () => ({ loading: false, reachable: true, details: null }),
}));

afterEach(() => {
  cleanup();
  mockLogin.mockReset();
  mockReset.mockReset();
});

describe('LoginPage authentication & two-user security UX', () => {
  it('contains no public registration or sign-up controls', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.queryByText(/sign up/i)).toBeNull();
    expect(screen.queryByText(/create account/i)).toBeNull();
    expect(screen.getByText(/Public registration is permanently disabled/i)).toBeTruthy();
  });

  it('toggles password visibility and submits login credentials', async () => {
    mockLogin.mockResolvedValueOnce({ email: 'prasanthgokul736@gmail.com' });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText(/Authorized Email/i);
    const passwordInput = screen.getByLabelText(/^Password$/i);
    const toggleBtn = screen.getByLabelText('Show password');

    expect(passwordInput.getAttribute('type')).toBe('password');
    fireEvent.click(toggleBtn);
    expect(passwordInput.getAttribute('type')).toBe('text');

    fireEvent.change(emailInput, { target: { value: 'prasanthgokul736@gmail.com' } });
    fireEvent.change(passwordInput, { target: { value: 'correct-horse-battery' } });
    fireEvent.click(screen.getByRole('button', { name: /Enter Private Universe/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('prasanthgokul736@gmail.com', 'correct-horse-battery');
    });
  });

  it('renders error alert when login rejects non-allowlisted user', async () => {
    mockLogin.mockRejectedValueOnce(
      new Error('This email is not on the authorized two-user allowlist.')
    );

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Authorized Email/i), {
      target: { value: 'outsider@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'some-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enter Private Universe/i }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('allowlist');
  });

  it('triggers password reset flow when authorized email is entered', async () => {
    mockReset.mockResolvedValueOnce();

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Authorized Email/i), {
      target: { value: 'sharanyasiva4@gmail.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));

    await waitFor(() => {
      expect(mockReset).toHaveBeenCalledWith('sharanyasiva4@gmail.com');
    });
    expect(await screen.findByRole('status')).toBeTruthy();
  });
});
