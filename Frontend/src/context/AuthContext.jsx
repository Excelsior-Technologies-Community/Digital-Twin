import { useState, useEffect, useCallback, useMemo } from 'react';
import AuthContext from './authContextInstance';
import api, {
  AUTH_EXPIRED_EVENT,
  getStoredAuthToken,
  setStoredAuthToken,
  clearStoredAuthToken,
} from '../services/api';

const ACTIVE_TWIN_SLUG_KEY = 'activeTwinSlug';

const safeGetStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorageItem = (key, value) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

const safeRemoveStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(key);
  } catch {}
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [recentLogins, setRecentLogins] = useState([]);
  const [isInitializing, setIsInitializing] = useState(() => Boolean(getStoredAuthToken()));

  useEffect(() => {
    const token = getStoredAuthToken();
    if (!token) {
      return undefined;
    }

    let isMounted = true;
    const controller = new AbortController();

    const hydrateSession = async () => {
      try {
        const response = await api.get('/auth/me', {
          signal: controller.signal,
        });
        if (!isMounted || controller.signal.aborted) return;

        const payload = response.data?.data;
        if (response.data?.success && payload?.user) {
          setUser(payload.user);
          setRecentLogins(Array.isArray(payload.recentLogins) ? payload.recentLogins : []);
          if (
            typeof payload.activeTwinSlug === 'string' &&
            payload.activeTwinSlug.trim() &&
            !safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY)
          ) {
            safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, payload.activeTwinSlug.trim());
          }
        } else {
          clearStoredAuthToken();
          setUser(null);
          setRecentLogins([]);
        }
      } catch (err) {
        if (
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'CanceledError' ||
          controller.signal.aborted
        ) {
          return;
        }
        clearStoredAuthToken();
        if (isMounted) {
          setUser(null);
          setRecentLogins([]);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setIsInitializing(false);
        }
      }
    };

    hydrateSession();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleAuthExpired = () => {
      setUser(null);
      setRecentLogins([]);
      setIsInitializing(false);
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
  }, []);

  const registerUser = useCallback(async ({ name, phone, email, password }) => {
    const response = await api.post('/auth/register', { name, phone, email, password });
    return response.data;
  }, []);

  const verifySignupOtp = useCallback(async ({ email, otp }) => {
    const response = await api.post('/auth/verify-signup-otp', { email, otp });
    return response.data;
  }, []);

  const resendOtp = useCallback(async ({ email, purpose }) => {
    const response = await api.post('/auth/resend-otp', { email, purpose });
    return response.data;
  }, []);

  const loginUser = useCallback(async ({ email, password }) => {
    const response = await api.post('/auth/login', { email, password });
    const payload = response.data?.data;

    if (response.data?.success && payload?.token && payload?.user) {
      setStoredAuthToken(payload.token);
      setUser(payload.user);
      setRecentLogins([]);

      if (typeof payload.activeTwinSlug === 'string' && payload.activeTwinSlug.trim()) {
        safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, payload.activeTwinSlug.trim());
      } else {
        safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
      }
    }

    return response.data;
  }, []);

  const requestPasswordReset = useCallback(async ({ email }) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  }, []);

  const resetPassword = useCallback(async ({ email, otp, newPassword }) => {
    const response = await api.post('/auth/reset-password', { email, otp, newPassword });
    return response.data;
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await api.get('/auth/me');
    const payload = response.data?.data;

    if (response.data?.success && payload?.user) {
      setUser(payload.user);
      setRecentLogins(Array.isArray(payload.recentLogins) ? payload.recentLogins : []);
      if (
        typeof payload.activeTwinSlug === 'string' &&
        payload.activeTwinSlug.trim() &&
        !safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY)
      ) {
        safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, payload.activeTwinSlug.trim());
      }
    }

    return response.data;
  }, []);

  const logoutUser = useCallback(() => {
    clearStoredAuthToken();
    safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
    setUser(null);
    setRecentLogins([]);
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      recentLogins,
      isAuthenticated: Boolean(user),
      isInitializing,
      registerUser,
      verifySignupOtp,
      resendOtp,
      loginUser,
      requestPasswordReset,
      resetPassword,
      refreshUser,
      logoutUser,
    }),
    [
      user,
      recentLogins,
      isInitializing,
      registerUser,
      verifySignupOtp,
      resendOtp,
      loginUser,
      requestPasswordReset,
      resetPassword,
      refreshUser,
      logoutUser,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
