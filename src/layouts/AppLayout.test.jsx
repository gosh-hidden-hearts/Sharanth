// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './AppLayout.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { email: 'partner1@example.com' },
    logout: vi.fn(),
  }),
}));

vi.mock('../hooks/useBackendHealth.js', () => ({
  useBackendHealth: () => ({ loading: false, reachable: true, details: null }),
}));

afterEach(() => {
  cleanup();
});

describe('AppLayout navigation', () => {
  it('renders desktop sidebar links, mobile dock, and opens mobile drawer for all modules', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<div>Home Body</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Home Body')).toBeTruthy();
    expect(screen.getByLabelText('Primary Navigation')).toBeTruthy();
    expect(screen.getByLabelText('Mobile Navigation')).toBeTruthy();
    expect(screen.queryByText('Cloud Drive')).toBeNull();

    const moreButton = screen.getByLabelText('More modules');
    fireEvent.click(moreButton);

    const dialog = screen.getByRole('dialog', { name: 'All Modules' });
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Love Quotes');
    expect(dialog.textContent).toContain('Private Chat');
  });
});
