import { apiRequest } from '../../../services/api/apiClient.js';

export const memoriesService = {
  listAlbums: () => apiRequest('/memories/albums'),
  createAlbum: (payload) => apiRequest('/memories/albums', { method: 'POST', body: payload }),
  listMemories: (filters = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '' && value !== false && value !== 'all') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    return apiRequest(`/memories${qs ? `?${qs}` : ''}`);
  },
  uploadMemory: (formData) => apiRequest('/memories', { method: 'POST', body: formData }),
  importMegaMemory: (payload) =>
    apiRequest('/memories/import-mega', { method: 'POST', body: payload }),
  syncAllMega: () => apiRequest('/memories/sync-mega', { method: 'POST' }),
  updateMemory: (id, payload) =>
    apiRequest(`/memories/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteMemory: (id, deleteMega = false) =>
    apiRequest(`/memories/${encodeURIComponent(id)}?deleteMega=${deleteMega}`, {
      method: 'DELETE',
    }),
};
