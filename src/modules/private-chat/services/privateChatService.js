import { apiRequest } from '../../../services/api/apiClient.js';

export const privateChatService = {
  listMessages: (limit = 50) => apiRequest(`/chat?limit=${limit}`),
  sendMessage: (payload) => apiRequest('/chat', { method: 'POST', body: payload }),
  markRead: (messageId) => apiRequest(`/chat/${encodeURIComponent(messageId)}/read`, { method: 'PATCH' }),
  deleteMessage: (messageId) => apiRequest(`/chat/${encodeURIComponent(messageId)}`, { method: 'DELETE' }),
};
