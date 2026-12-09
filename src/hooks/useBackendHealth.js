import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api/apiClient.js';

export function useBackendHealth() {
  const [status, setStatus] = useState({ loading: true, reachable: false, details: null });

  useEffect(() => {
    let active = true;
    apiRequest('/health', { skipAuth: true })
      .then((details) => {
        if (active) setStatus({ loading: false, reachable: true, details });
      })
      .catch(() => {
        if (active) setStatus({ loading: false, reachable: false, details: null });
      });

    return () => {
      active = false;
    };
  }, []);

  return status;
}
