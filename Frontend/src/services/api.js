import axios from 'axios';
import { extractRetryAfterSeconds, isRateLimitError } from '../utils/rateLimit';

const LEGACY_AUTH_TOKEN_KEY = 'digitalTwinAuthToken';
export const AUTH_EXPIRED_EVENT = 'digitaltwin:auth-expired';

const PUBLIC_AUTH_CREDENTIAL_ENDPOINTS = [
  '/auth/login',
  '/auth/google',
  '/auth/register',
  '/auth/verify-signup-otp',
  '/auth/reset-password',
  '/auth/logout',
  '/auth/me',
];

export const clearLegacyAuthToken = () => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
  } catch {}
};

clearLegacyAuthToken();

const isAuthNonExpiryEndpoint = (url) => {
  if (typeof url !== 'string') {
    return false;
  }
  const normalized = url.split('?')[0];
  return PUBLIC_AUTH_CREDENTIAL_ENDPOINTS.some(
    (endpoint) => normalized === endpoint || normalized.endsWith(endpoint)
  );
};

const hasExplicitEditTokenHeader = (config) => {
  if (!config?.headers) {
    return false;
  }
  const getHeader = (name) =>
    typeof config.headers.get === 'function'
      ? config.headers.get(name)
      : config.headers[name] ?? config.headers[name.toLowerCase()];
  return Boolean(getHeader('Authorization') || getHeader('x-edit-token'));
};

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const baseURL = rawBaseUrl.endsWith('/api') ? rawBaseUrl : `${rawBaseUrl}/api`;

export const resolveAssetUrl = (relativePath) => {
  if (!relativePath || typeof relativePath !== 'string') {
    return null;
  }

  const trimmed = relativePath.trim();
  if (!trimmed) {
    return null;
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }

  const fallbackOrigin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const strippedBase =
    typeof baseURL === 'string' ? baseURL.trim().replace(/\/api\/?$/i, '').replace(/\/+$/, '') : '';
  const cleanOrigin = strippedBase || fallbackOrigin;
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

  return `${cleanOrigin}${normalizedPath}`;
};

const api = axios.create({
  baseURL,
  timeout: 60000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      }
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error?.response?.status === 401 &&
      !isAuthNonExpiryEndpoint(error?.config?.url) &&
      !hasExplicitEditTokenHeader(error?.config)
    ) {
      clearLegacyAuthToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
      }
    }
    if (isRateLimitError(error)) {
      try {
        error.isRateLimited = true;
        error.retryAfterSeconds = extractRetryAfterSeconds(error);
      } catch {}
    }
    return Promise.reject(error);
  }
);

export default api;
