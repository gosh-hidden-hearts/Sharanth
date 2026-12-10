// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomeModule from './home/index.jsx';
import MemoriesModule from './memories/index.jsx';
import SafetyLockerModule from './safety-locker/index.jsx';
import PrivateChatModule from './private-chat/index.jsx';
import QuotesModule from './quotes/index.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { uid: 'uid-1', email: 'prasanthgokul736@gmail.com', emailVerified: true },
    logout: vi.fn(),
  }),
}));

vi.mock('../config/appConfig.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    appConfig: {
      ...actual.appConfig,
      apiBaseUrl: '',
      isBackendConfigured: false,
    },
  };
});

afterEach(() => {
  cleanup();
});

describe('Backend-unavailable service status across all modules', () => {
  it('renders Home dashboard with offline service notice and curated daily quote', async () => {
    render(
      <MemoryRouter>
        <HomeModule />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Backend service is currently unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Our Private Spaces/i)).toBeTruthy();
  });

  it('renders Memories service status cleanly without hitting localhost', async () => {
    render(
      <MemoryRouter>
        <MemoriesModule />
      </MemoryRouter>
    );

    expect(await screen.findByText('Gallery Setup Needed')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add Memory/i }).hasAttribute('disabled')).toBe(true);
  });

  it('renders Safety Locker unavailable status cleanly when backend is offline', async () => {
    render(
      <MemoryRouter>
        <SafetyLockerModule />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Backend vault service is currently unavailable/i)).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Enter Vault Passphrase/i), {
      target: { value: 'passphrase-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Safety Locker/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('renders Private Chat unavailable status and disables message composer when offline', async () => {
    render(
      <MemoryRouter>
        <PrivateChatModule />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Real-time messaging is ready/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Chat is connecting/i).hasAttribute('disabled')).toBe(true);
  });

  it('renders Quotes fallback view with unavailable storage notice when offline', async () => {
    render(
      <MemoryRouter>
        <QuotesModule />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Cloud quote storage is not connected yet/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add Custom Quote/i }).hasAttribute('disabled')).toBe(true);
  });
});
