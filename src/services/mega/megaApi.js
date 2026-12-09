import { apiRequest } from '../api/apiClient.js';

export const megaApi = {
  getStatus: () => apiRequest('/mega/status'),
  connect: (secondFactorCode = '') =>
    apiRequest('/mega/connect', {
      method: 'POST',
      body: secondFactorCode ? { secondFactorCode } : {},
    }),
  disconnect: () => apiRequest('/mega/disconnect', { method: 'POST' }),
  bootstrapFolders: () => apiRequest('/mega/folders/bootstrap', { method: 'POST' }),
  listFiles: ({ folderPath = '', search = '', type = 'all', page = 1, limit = 30 } = {}) => {
    const params = new URLSearchParams({
      folderPath,
      search,
      type,
      page: String(page),
      limit: String(limit),
    });
    return apiRequest(`/mega/files?${params.toString()}`);
  },
  getStreamToken: (nodeId) => apiRequest(`/mega/media-token/${encodeURIComponent(nodeId)}`),
  uploadFile: (formData) =>
    apiRequest('/mega/upload', {
      method: 'POST',
      body: formData,
    }),
  deleteFile: (nodeId, permanent = false) =>
    apiRequest(`/mega/files/${encodeURIComponent(nodeId)}?permanent=${permanent}`, {
      method: 'DELETE',
    }),
};
