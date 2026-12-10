import { useEffect, useState } from 'react';
import { appConfig } from '../config/appConfig.js';
import { apiRequest } from '../services/api/apiClient.js';

export function useBackendHealth() {
  const [status, setStatus] = useState(() => ({
    loading: appConfig.isBackendConfigured,
    reachable: false,
    configured: appConfig.isBackendConfigured,
    details: null,
  }));

  useEffect(() => {
    if (!appConfig.isBackendConfigured) {
      setStatus({ loading: false, reachable: false, configured: false, details: null });
      return undefined;
    }

    let active = true;
    apiRequest('/health', { skipAuth: true })
      .then((details) => {
        if (active) setStatus({ loading: false, reachable: true, configured: true, details });
      })
      .catch(() => {
        if (active) setStatus({ loading: false, reachable: false, configured: true, details: null });
      });

    return () => {
      active = false;
    };
  }, []);

  return status;
}
