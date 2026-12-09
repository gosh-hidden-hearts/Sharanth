import { apiRequest } from '../../../services/api/apiClient.js';

export const memoriesService = {
  listAlbums: () => apiRequest('/memories/albums'),
  listMemories: () => apiRequest('/memories'),
  createMemory: (payload) => apiRequest('/memories', { method: 'POST', body: payload }),
  deleteMemory: (id) => apiRequest(`/memories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
