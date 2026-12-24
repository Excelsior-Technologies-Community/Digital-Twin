import { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';

const ToastContext = createContext(null);
const MAX_VISIBLE_TOASTS = 3;
const DEFAULT_TOAST_DURATION = 3800;
const EXIT_ANIMATION_MS = 180;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toastsRef = useRef([]);
  const timerMetaRef = useRef(new Map());
  const exitTimersRef = useRef(new Map());
  const seqRef = useRef(0);

  const clearActiveTimer = useCallback((id) => {
    const meta = timerMetaRef.current.get(id);
    if (meta?.timerId) {
      clearTimeout(meta.timerId);
    }
    timerMetaRef.current.delete(id);
  }, []);

  const clearExitTimer = useCallback((id) => {
    const exitId = exitTimersRef.current.get(id);
    if (exitId) {
      clearTimeout(exitId);
      exitTimersRef.current.delete(id);
    }
  }, []);

  const removeToastImmediately = useCallback(
    (id) => {
      clearActiveTimer(id);
      clearExitTimer(id);
      const next = toastsRef.current.filter((t) => t.id !== id);
      toastsRef.current = next;
      setToasts(next);
    },
    [clearActiveTimer, clearExitTimer]
  );

  const dismissToast = useCallback(
    (id) => {
      clearActiveTimer(id);
      if (exitTimersRef.current.has(id)) {
        return;
      }

      const target = toastsRef.current.find((t) => t.id === id);
      if (!target) {
        return;
      }

      const next = toastsRef.current.map((t) =>
        t.id === id ? { ...t, isExiting: true } : t
      );
      toastsRef.current = next;
      setToasts(next);

      const exitTimer = setTimeout(() => {
        removeToastImmediately(id);
      }, EXIT_ANIMATION_MS);
      exitTimersRef.current.set(id, exitTimer);
    },
    [clearActiveTimer, removeToastImmediately]
  );

  const scheduleAutoDismiss = useCallback(
    (id, durationMs) => {
      clearActiveTimer(id);
      if (!(durationMs > 0)) {
        return;
      }
      const timerId = setTimeout(() => {
        dismissToast(id);
      }, durationMs);
      timerMetaRef.current.set(id, {
        timerId,
        startedAt: Date.now(),
        remainingMs: durationMs,
        isPaused: false,
      });
    },
    [clearActiveTimer, dismissToast]
  );

  const pauseToast = useCallback((id) => {
    const meta = timerMetaRef.current.get(id);
    if (!meta || meta.isPaused) {
      return;
    }
    if (meta.timerId) {
      clearTimeout(meta.timerId);
    }
    const elapsed = Date.now() - meta.startedAt;
    const remainingMs = Math.max(0, meta.remainingMs - elapsed);
    timerMetaRef.current.set(id, {
      timerId: null,
      startedAt: meta.startedAt,
      remainingMs,
      isPaused: true,
    });
  }, []);

  const resumeToast = useCallback(
    (id) => {
      const meta = timerMetaRef.current.get(id);
      if (!meta || !meta.isPaused) {
        return;
      }
      if (exitTimersRef.current.has(id)) {
        clearActiveTimer(id);
        return;
      }
      const delay = Math.max(80, meta.remainingMs);
      const timerId = setTimeout(() => {
        dismissToast(id);
      }, delay);
      timerMetaRef.current.set(id, {
        timerId,
        startedAt: Date.now(),
        remainingMs: delay,
        isPaused: false,
      });
    },
    [clearActiveTimer, dismissToast]
  );

  const showToast = useCallback(
    (messageOrObj, typeParam = 'info', durationParam = DEFAULT_TOAST_DURATION) => {
      const isObj = typeof messageOrObj === 'object' && messageOrObj !== null;
      const rawMessage = isObj ? messageOrObj.message ?? messageOrObj.title : messageOrObj;
      const rawDescription = isObj ? messageOrObj.description : undefined;
      const type = isObj ? messageOrObj.type || 'info' : typeParam;
      const duration = isObj
        ? messageOrObj.duration ?? DEFAULT_TOAST_DURATION
        : durationParam;

      const message =
        typeof rawMessage === 'string' ? rawMessage.trim() : String(rawMessage ?? '').trim();
      const description =
        typeof rawDescription === 'string' && rawDescription.trim()
          ? rawDescription.trim()
          : '';
      if (!message) return null;

      seqRef.current += 1;
      const currentSeq = seqRef.current;

      const existing = toastsRef.current.find(
        (t) =>
          !t.isExiting &&
          t.message === message &&
          t.description === description &&
          t.type === type
      );
      if (existing) {
        const updatedToast = { ...existing, duration, revision: currentSeq };
        const next = toastsRef.current.map((t) => (t.id === existing.id ? updatedToast : t));
        toastsRef.current = next;
        setToasts(next);
        scheduleAutoDismiss(existing.id, duration);
        return existing.id;
      }

      const id = `toast-${Date.now()}-${currentSeq}`;
      const current = toastsRef.current.filter((t) => !t.isExiting);
      const exiting = toastsRef.current.filter((t) => t.isExiting);
      let kept = current;

      if (current.length >= MAX_VISIBLE_TOASTS) {
        const evictCount = current.length - (MAX_VISIBLE_TOASTS - 1);
        const evicted = current.slice(0, evictCount);
        for (const oldToast of evicted) {
          clearActiveTimer(oldToast.id);
          clearExitTimer(oldToast.id);
        }
        kept = current.slice(evictCount);
      }

      const next = [
        ...exiting,
        ...kept,
        { id, message, description, type, duration, revision: currentSeq, isExiting: false },
      ];
      toastsRef.current = next;
      setToasts(next);
      scheduleAutoDismiss(id, duration);

      return id;
    },
    [clearActiveTimer, clearExitTimer, scheduleAutoDismiss]
  );

  const success = useCallback((msg, duration) => showToast(msg, 'success', duration), [showToast]);
  const error = useCallback((msg, duration) => showToast(msg, 'error', duration), [showToast]);
  const warning = useCallback((msg, duration) => showToast(msg, 'warning', duration), [showToast]);
  const info = useCallback((msg, duration) => showToast(msg, 'info', duration), [showToast]);

  const toast = useMemo(
    () => ({ success, error, warning, info, dismiss: dismissToast }),
    [success, error, warning, info, dismissToast]
  );

  useEffect(() => {
    const activeTimers = timerMetaRef.current;
    const exitTimers = exitTimersRef.current;
    return () => {
      activeTimers.forEach((meta) => {
        if (meta?.timerId) clearTimeout(meta.timerId);
      });
      activeTimers.clear();
      exitTimers.forEach((timerId) => clearTimeout(timerId));
      exitTimers.clear();
      toastsRef.current = [];
    };
  }, []);

  return (
    <ToastContext.Provider
      value={{ toasts, showToast, dismissToast, pauseToast, resumeToast, toast }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export default ToastContext;
