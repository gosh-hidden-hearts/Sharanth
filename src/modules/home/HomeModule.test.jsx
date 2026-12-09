// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { computeDaysTogether, getDailyFallbackQuote, getInitials, getTimeGreeting } from './services/homeService.js';
import { WelcomeHero } from './components/WelcomeHero.jsx';
import { QuickAccessGrid } from './components/QuickAccessGrid.jsx';
import { MemoryHighlights } from './components/MemoryHighlights.jsx';
import { DailyQuoteCard } from './components/DailyQuoteCard.jsx';
import { HomeFooter } from './components/HomeFooter.jsx';
import HomeModule from './index.jsx';

vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { email: 'partner1@example.com' },
    logout: vi.fn(),
  }),
}));

vi.mock('./services/homeService.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    homeService: {
      ...actual.homeService,
      getDashboardData: vi.fn().mockResolvedValue({
        settings: {
          space_title: 'US — Our Private Universe',
          relationship_intro: 'Every sunrise together feels timeless.',
          anniversary_date: '2024-02-14',
        },
        partners: [
          { display_name: 'Aria', avatar_url: null, role: 'partner_1' },
          { display_name: 'Liam', avatar_url: null, role: 'partner_2' },
        ],
        highlights: [],
        dailyQuote: {
          quote_text: 'In all the world, there is no heart for me like yours.',
          author: 'Maya Angelou',
          category: 'daily_love',
        },
        megaStatus: { connected: false },
      }),
    },
  };
});

afterEach(() => {
  cleanup();
});

describe('homeService helpers', () => {
  it('computes greetings, initials, days together, and daily quote deterministically', () => {
    expect(getTimeGreeting(new Date(2026, 0, 1, 9, 0))).toBe('Good Morning');
    expect(getTimeGreeting(new Date(2026, 0, 1, 14, 0))).toBe('Good Afternoon');
    expect(getTimeGreeting(new Date(2026, 0, 1, 20, 0))).toBe('Good Evening');
    expect(getInitials('Partner One')).toBe('PO');
    expect(computeDaysTogether('2026-01-01', new Date(2026, 0, 10))).toBe(10);
    expect(getDailyFallbackQuote(new Date('2026-05-05T10:00:00Z')).quote_text).toBeTruthy();
  });
});

describe('Home dashboard sections', () => {
  it('renders WelcomeHero with couple names, intro, and days together milestone', () => {
    render(
      <WelcomeHero
        settings={{
          relationship_intro: 'Our private constellation.',
          anniversary_date: '2025-01-01',
        }}
        partners={[
          { display_name: 'Partner One', avatar_url: null, role: 'partner_1' },
          { display_name: 'Partner Two', avatar_url: null, role: 'partner_2' },
        ]}
        currentUserEmail="partner1@example.com"
      />
    );

    expect(screen.getByText(/Partner One/i)).toBeTruthy();
    expect(screen.getByText(/Partner Two/i)).toBeTruthy();
    expect(screen.getByText('Our private constellation.')).toBeTruthy();
    expect(screen.getByText('Days Together')).toBeTruthy();
  });

  it('renders QuickAccessGrid links for all primary modules', () => {
    render(
      <MemoryRouter>
        <QuickAccessGrid />
      </MemoryRouter>
    );

    const links = screen.getAllByRole('link').map((el) => el.getAttribute('href'));
    expect(links).toContain('/safety-locker');
    expect(links).toContain('/memories');
    expect(links).toContain('/mega-cloud');
    expect(links).toContain('/private-chat');
    expect(links).toContain('/quotes');
  });

  it('renders honest empty state in MemoryHighlights when no memories exist', () => {
    render(
      <MemoryRouter>
        <MemoryHighlights highlights={[]} megaStatus={{ connected: false }} />
      </MemoryRouter>
    );

    expect(screen.getByText('Your Story Gallery Awaits')).toBeTruthy();
    expect(screen.getByText('Add First Memory').closest('a')?.getAttribute('href')).toBe('/memories');
    expect(screen.getByText('Connect MEGA Cloud').closest('a')?.getAttribute('href')).toBe('/mega-cloud');
  });

  it('renders DailyQuoteCard and HomeFooter', () => {
    render(
      <MemoryRouter>
        <DailyQuoteCard quote={{ quote_text: 'Always yours.', author: 'Us' }} />
        <HomeFooter />
      </MemoryRouter>
    );

    expect(screen.getByText(/Always yours\./)).toBeTruthy();
    expect(screen.getByText(/— Us/)).toBeTruthy();
    expect(screen.getByText(/Client-Side AES-256-GCM Vault/)).toBeTruthy();
  });

  it('renders complete HomeModule dashboard', async () => {
    render(
      <MemoryRouter>
        <HomeModule />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Aria/i)).toBeTruthy();
    expect(screen.getByText('Every sunrise together feels timeless.')).toBeTruthy();
  });
});
