import { appConfig } from '../../config/appConfig.js';
import { getFirebaseIdToken } from '../firebase/firebaseClient.js';

export class ApiError extends Error {
  constructor(message, status, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuth = false } = options;
  const requestHeaders = { ...headers };

  if (!skipAuth) {
    const token = await getFirebaseIdToken(false);
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let requestBody = body;
  if (body && !(body instanceof FormData) && typeof body === 'object') {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  if (!appConfig.apiBaseUrl) {
    throw new ApiError(
      'Backend service is unavailable for this deployment.',
      503,
      { backendUnavailable: true }
    );
  }

  let response;
  try {
    response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
      method,
      headers: requestHeaders,
      body: requestBody,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'Backend service is currently unreachable. Please check your connection or server status.',
      503,
      { backendUnavailable: true }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}
