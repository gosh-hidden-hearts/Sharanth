import { apiRequest } from '../../../services/api/apiClient.js';

export const quotesService = {
  listQuotes: () => apiRequest('/quotes'),
  getDailyQuote: () => apiRequest('/quotes/daily'),
  createQuote: (payload) => apiRequest('/quotes', { method: 'POST', body: payload }),
  toggleFavorite: (id) => apiRequest(`/quotes/${encodeURIComponent(id)}/favorite`, { method: 'PATCH' }),
};
