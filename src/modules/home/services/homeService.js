import { apiRequest } from '../../../services/api/apiClient.js';

export const homeService = {
  getCoupleOverview: () => apiRequest('/couple'),
};
