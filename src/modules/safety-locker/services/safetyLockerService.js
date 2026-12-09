import { apiRequest } from '../../../services/api/apiClient.js';

export const safetyLockerService = {
  listRecords: () => apiRequest('/vault'),
  createRecord: (payload) => apiRequest('/vault', { method: 'POST', body: payload }),
  updateRecord: (id, payload) => apiRequest(`/vault/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteRecord: (id) => apiRequest(`/vault/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
