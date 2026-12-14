import axios from 'axios';
import { extractRetryAfterSeconds, isRateLimitError } from '../utils/rateLimit';

export const USER_AUTH_TOKEN_KEY = 'digitalTwinAuthToken';
export const AUTH_EXPIRED_EVENT = 'digitaltwin:auth-expired';

const PUBLIC_AUTH_CREDENTIAL_ENDPOINTS = [
  '/auth/login',
  '/auth/google',
  '/auth/register',
  '/auth/verify-signup-otp',
  '/auth/reset-password',
];

export const getStoredAuthToken = () => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(USER_AUTH_TOKEN_KEY);
    if (typeof raw !== 'string') {
      return null;
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
};

export const setStoredAuthToken = (token) => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    if (typeof token === 'string' && token.trim()) {
      window.localStorage.setItem(USER_AUTH_TOKEN_KEY, token.trim());
    } else {
      window.localStorage.removeItem(USER_AUTH_TOKEN_KEY);
    }
  } catch {}
};

export const clearStoredAuthToken = () => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(USER_AUTH_TOKEN_KEY);
  } catch {}
};

const isAuthCredentialEndpoint = (url) => {
  if (typeof url !== 'string') {
    return false;
  }
  const normalized = url.split('?')[0];
  return PUBLIC_AUTH_CREDENTIAL_ENDPOINTS.some(
    (endpoint) => normalized === endpoint || normalized.endsWith(endpoint)
  );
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

    const existingAuth =
      typeof config.headers?.get === 'function'
        ? config.headers.get('Authorization')
        : config.headers?.Authorization ?? config.headers?.authorization;

    if (!existingAuth) {
      const token = getStoredAuthToken();
      if (token) {
        config.headers = config.headers || {};
        if (typeof config.headers.set === 'function') {
          config.headers.set('Authorization', `Bearer ${token}`);
        } else {
          config.headers.Authorization = `Bearer ${token}`;
        }
        config._usedUserAuthToken = true;
      }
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
      error?.config?._usedUserAuthToken === true &&
      !isAuthCredentialEndpoint(error?.config?.url)
    ) {
      clearStoredAuthToken();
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
