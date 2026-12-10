import { apiRequest } from '../api/apiClient.js';
import { appConfig } from '../../config/appConfig.js';

export function buildMediaStreamUrl(streamPath, { preview = false, download = false } = {}) {
  if (!streamPath || !appConfig.apiBaseUrl) return '';
  const origin = appConfig.apiBaseUrl.replace(/\/api\/?$/, '');
  const url = new URL(`${origin}${streamPath}`);
  if (preview) url.searchParams.set('preview', '1');
  if (download) url.searchParams.set('download', '1');
  return url.toString();
}

export const megaApi = {
  getStatus: () => apiRequest('/mega/status'),
  connect: (secondFactorCode = '') =>
    apiRequest('/mega/connect', {
      method: 'POST',
      body: secondFactorCode ? { secondFactorCode } : {},
    }),
  disconnect: () => apiRequest('/mega/disconnect', { method: 'POST' }),
  bootstrapFolders: () => apiRequest('/mega/folders/bootstrap', { method: 'POST' }),
  createFolder: (folderPath) =>
    apiRequest('/mega/folders', {
      method: 'POST',
      body: { folderPath },
    }),
  listFiles: ({
    folderPath = '',
    search = '',
    type = 'all',
    sort = 'date_desc',
    page = 1,
    limit = 24,
  } = {}) => {
    const params = new URLSearchParams({
      folderPath,
      search,
      type,
      sort,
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
  renameFile: (nodeId, name) =>
    apiRequest(`/mega/files/${encodeURIComponent(nodeId)}`, {
      method: 'PATCH',
      body: { name },
    }),
  deleteFile: (nodeId, permanent = false) =>
    apiRequest(`/mega/files/${encodeURIComponent(nodeId)}?permanent=${permanent}`, {
      method: 'DELETE',
    }),
};
