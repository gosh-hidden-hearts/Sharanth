import { apiRequest } from '../../../services/api/apiClient.js';

export const privateChatService = {
  listMessages: (limit = 50) => apiRequest(`/chat?limit=${limit}`),
  sendText: (body, replyToId = null) =>
    apiRequest('/chat', {
      method: 'POST',
      body: { body, ...(replyToId ? { reply_to_id: replyToId } : {}) },
    }),
  sendAttachment: (formData) =>
    apiRequest('/chat', {
      method: 'POST',
      body: formData,
    }),
  markRead: (messageId) => apiRequest(`/chat/${encodeURIComponent(messageId)}/read`, { method: 'PATCH' }),
  deleteMessage: (messageId) =>
    apiRequest(`/chat/${encodeURIComponent(messageId)}`, { method: 'DELETE' }),
};
