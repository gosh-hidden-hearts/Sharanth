import { apiRequest } from '../../../services/api/apiClient.js';
import { appConfig } from '../../../config/appConfig.js';
import { megaApi } from '../../../services/mega/megaApi.js';

const CURATED_QUOTES = [
  {
    quote_text: 'In all the world, there is no heart for me like yours.',
    author: 'Maya Angelou',
    category: 'daily_love',
    source: 'curated',
  },
  {
    quote_text: 'Whatever our souls are made of, his and mine are the same.',
    author: 'Emily Brontë',
    category: 'relationship',
    source: 'curated',
  },
  {
    quote_text: 'I look at you and see the rest of my life in front of my eyes.',
    author: 'Unknown',
    category: 'romantic_thought',
    source: 'curated',
  },
  {
    quote_text: 'You are my today and all of my tomorrows.',
    author: 'Leo Christopher',
    category: 'daily_love',
    source: 'curated',
  },
];

export function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function computeDaysTogether(anniversaryDate, referenceDate = new Date()) {
  if (!anniversaryDate) return null;
  const start = new Date(`${anniversaryDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return null;
  const nowUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffDays = Math.floor((nowUtc - start.getTime()) / 86400000);
  return diffDays >= 0 ? diffDays + 1 : null;
}

export function getDailyFallbackQuote(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor((date - start) / 86400000);
  return CURATED_QUOTES[dayOfYear % CURATED_QUOTES.length];
}

export function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'US';
}

export const homeService = {
  getCoupleOverview: () => apiRequest('/couple'),
  getMemoryHighlights: (limit = 6) => apiRequest(`/memories/highlights?limit=${limit}`),
  getDailyQuote: () => apiRequest('/quotes/daily'),

  async getDashboardData() {
    const fallbackCoupleSettings = {
      space_title: appConfig.appName,
      relationship_intro:
        'A quiet digital sanctuary built exclusively for our shared memories, private notes, and quiet moments together.',
      anniversary_date: null,
    };
    const fallbackPartner1 = {
      display_name: appConfig.partners.partner1Name,
      avatar_url: null,
      role: 'partner_1',
    };
    const fallbackPartner2 = {
      display_name: appConfig.partners.partner2Name,
      avatar_url: null,
      role: 'partner_2',
    };

    if (!appConfig.isBackendConfigured) {
      return {
        settings: fallbackCoupleSettings,
        partners: [fallbackPartner1, fallbackPartner2],
        highlights: [],
        dailyQuote: getDailyFallbackQuote(),
        megaStatus: null,
        backendReachable: false,
      };
    }

    const [coupleRes, highlightsRes, quoteRes, megaStatusRes] = await Promise.allSettled([
      this.getCoupleOverview(),
      this.getMemoryHighlights(6),
      this.getDailyQuote(),
      megaApi.getStatus(),
    ]);

    const couplePayload = coupleRes.status === 'fulfilled' ? coupleRes.value : null;
    const highlightsPayload = highlightsRes.status === 'fulfilled' ? highlightsRes.value : null;
    const quotePayload = quoteRes.status === 'fulfilled' ? quoteRes.value : null;
    const megaStatus = megaStatusRes.status === 'fulfilled' ? megaStatusRes.value : null;
    const backendReachable =
      coupleRes.status === 'fulfilled' ||
      highlightsRes.status === 'fulfilled' ||
      quoteRes.status === 'fulfilled' ||
      megaStatusRes.status === 'fulfilled';

    const rawPartners = couplePayload?.partners || [];
    const partner1 = rawPartners.find((p) => p.role === 'partner_1') || fallbackPartner1;
    const partner2 = rawPartners.find((p) => p.role === 'partner_2') || fallbackPartner2;

    return {
      settings: couplePayload?.settings || fallbackCoupleSettings,
      partners: [partner1, partner2],
      highlights: highlightsPayload?.items || [],
      dailyQuote: quotePayload?.quote || getDailyFallbackQuote(),
      megaStatus,
      backendReachable,
    };
  },
};
