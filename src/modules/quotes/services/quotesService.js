import { apiRequest } from '../../../services/api/apiClient.js';

export const quotesService = {
  listQuotes: ({ category = 'all', favoritesOnly = false } = {}) => {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (favoritesOnly) params.set('favoritesOnly', 'true');
    const qs = params.toString();
    return apiRequest(`/quotes${qs ? `?${qs}` : ''}`);
  },
  getDailyQuote: () => apiRequest('/quotes/daily'),
  createQuote: (payload) => apiRequest('/quotes', { method: 'POST', body: payload }),
  toggleFavorite: (id) =>
    apiRequest(`/quotes/${encodeURIComponent(id)}/favorite`, { method: 'PATCH' }),
  setDailyFeatured: (id) =>
    apiRequest(`/quotes/${encodeURIComponent(id)}/daily`, { method: 'PATCH' }),
  deleteQuote: (id) =>
    apiRequest(`/quotes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
