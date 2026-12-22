import { useState, useEffect, useCallback, useMemo } from 'react';
import AuthContext from './authContextInstance';
import api, {
  AUTH_EXPIRED_EVENT,
  clearLegacyAuthToken,
} from '../services/api';

const ACTIVE_TWIN_SLUG_KEY = 'activeTwinSlug';
const ACTIVE_TWIN_CHANGED_EVENT = 'digitaltwin:active-twin-changed';

const normalizeSlugValue = (slug) => {
  if (typeof slug !== 'string') return null;
  const trimmed = slug.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
  return trimmed;
};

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

const clearStoredEditTokens = () => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const keysToRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (typeof key === 'string' && key.startsWith('twinEditToken:')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {}
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [recentLogins, setRecentLogins] = useState([]);
  const [activeTwinSlug, setActiveTwinSlug] = useState(() =>
    normalizeSlugValue(safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY))
  );
  const [isInitializing, setIsInitializing] = useState(true);

  const selectActiveTwin = useCallback((slug) => {
    const normalized = normalizeSlugValue(slug);
    if (normalized) {
      safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, normalized);
      setActiveTwinSlug(normalized);
    } else {
      safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
      setActiveTwinSlug(null);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(ACTIVE_TWIN_CHANGED_EVENT, { detail: { slug: normalized } })
      );
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const hydrateSession = async () => {
      try {
        clearLegacyAuthToken();
        const response = await api.get('/auth/me', {
          signal: controller.signal,
        });
        if (!isMounted || controller.signal.aborted) return;

        const payload = response.data?.data;
        if (response.data?.success && payload?.user) {
          setUser(payload.user);
          setRecentLogins(Array.isArray(payload.recentLogins) ? payload.recentLogins : []);
          const existingSlug = normalizeSlugValue(safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY));
          const serverSlug = normalizeSlugValue(payload.activeTwinSlug);
          if (serverSlug && !existingSlug) {
            safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, serverSlug);
            setActiveTwinSlug(serverSlug);
          } else if (existingSlug) {
            setActiveTwinSlug(existingSlug);
          }
        } else {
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
      safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
      setUser(null);
      setRecentLogins([]);
      setActiveTwinSlug(null);
      setIsInitializing(false);
    };

    const handleStorage = (event) => {
      if (event.key === ACTIVE_TWIN_SLUG_KEY) {
        setActiveTwinSlug(normalizeSlugValue(event.newValue));
      } else if (event.key === null) {
        setActiveTwinSlug(null);
      }
    };

    const handleActiveTwinChanged = (event) => {
      const detailSlug = event?.detail?.slug;
      const nextSlug =
        detailSlug !== undefined
          ? normalizeSlugValue(detailSlug)
          : normalizeSlugValue(safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY));
      setActiveTwinSlug(nextSlug);
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(ACTIVE_TWIN_CHANGED_EVENT, handleActiveTwinChanged);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(ACTIVE_TWIN_CHANGED_EVENT, handleActiveTwinChanged);
    };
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

  const applyLoginSession = useCallback((payload) => {
    if (!payload?.user) {
      return;
    }

    clearLegacyAuthToken();
    setUser(payload.user);
    setRecentLogins([]);

    const normalizedSlug = normalizeSlugValue(payload.activeTwinSlug);
    if (normalizedSlug) {
      safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, normalizedSlug);
      setActiveTwinSlug(normalizedSlug);
    } else {
      safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
      setActiveTwinSlug(null);
    }
  }, []);

  const loginUser = useCallback(async ({ email, password }) => {
    const response = await api.post('/auth/login', { email, password });
    const payload = response.data?.data;

    if (response.data?.success && payload?.user) {
      applyLoginSession(payload);
    }

    return response.data;
  }, [applyLoginSession]);

  const loginWithGoogle = useCallback(async (code) => {
    const response = await api.post('/auth/google', { code });
    const payload = response.data?.data;

    if (!response.data?.success || !payload?.user) {
      throw new Error(
        response.data?.message || 'Google sign-in returned an invalid session response.'
      );
    }

    applyLoginSession(payload);
    return {
      user: payload.user,
      activeTwinSlug: normalizeSlugValue(payload.activeTwinSlug),
    };
  }, [applyLoginSession]);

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
      const existingSlug = normalizeSlugValue(safeGetStorageItem(ACTIVE_TWIN_SLUG_KEY));
      const serverSlug = normalizeSlugValue(payload.activeTwinSlug);
      if (serverSlug && !existingSlug) {
        safeSetStorageItem(ACTIVE_TWIN_SLUG_KEY, serverSlug);
        setActiveTwinSlug(serverSlug);
      } else if (existingSlug) {
        setActiveTwinSlug(existingSlug);
      }
    }

    return response.data;
  }, []);

  const logoutUser = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
    } finally {
      clearLegacyAuthToken();
      safeRemoveStorageItem(ACTIVE_TWIN_SLUG_KEY);
      clearStoredEditTokens();
      setUser(null);
      setRecentLogins([]);
      setActiveTwinSlug(null);
    }
  }, []);

  const uploadAvatar = useCallback(async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await api.post('/auth/avatar', formData);
    const updatedUser = response.data?.data?.user;
    if (response.data?.success && updatedUser) {
      setUser(updatedUser);
    }
    return response.data;
  }, []);

  const removeAvatar = useCallback(async () => {
    const response = await api.delete('/auth/avatar');
    const updatedUser = response.data?.data?.user;
    if (response.data?.success && updatedUser) {
      setUser(updatedUser);
    }
    return response.data;
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      recentLogins,
      activeTwinSlug,
      isAuthenticated: Boolean(user),
      isInitializing,
      registerUser,
      verifySignupOtp,
      resendOtp,
      loginUser,
      loginWithGoogle,
      requestPasswordReset,
      resetPassword,
      refreshUser,
      logoutUser,
      selectActiveTwin,
      uploadAvatar,
      removeAvatar,
    }),
    [
      user,
      recentLogins,
      activeTwinSlug,
      isInitializing,
      registerUser,
      verifySignupOtp,
      resendOtp,
      loginUser,
      loginWithGoogle,
      requestPasswordReset,
      resetPassword,
      refreshUser,
      logoutUser,
      selectActiveTwin,
      uploadAvatar,
      removeAvatar,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
