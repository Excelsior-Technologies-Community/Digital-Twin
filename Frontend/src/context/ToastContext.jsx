import { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';

const ToastContext = createContext(null);
const MAX_VISIBLE_TOASTS = 3;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toastsRef = useRef([]);
  const timersRef = useRef(new Map());
  const seqRef = useRef(0);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    const next = toastsRef.current.filter((t) => t.id !== id);
    toastsRef.current = next;
    setToasts(next);
  }, []);

  const showToast = useCallback(
    (messageOrObj, typeParam = 'info', durationParam = 3500) => {
      const rawMessage =
        typeof messageOrObj === 'object' && messageOrObj !== null
          ? messageOrObj.message
          : messageOrObj;
      const type =
        typeof messageOrObj === 'object' && messageOrObj !== null
          ? messageOrObj.type || 'info'
          : typeParam;
      const duration =
        typeof messageOrObj === 'object' && messageOrObj !== null
          ? messageOrObj.duration ?? 3500
          : durationParam;

      const message = typeof rawMessage === 'string' ? rawMessage.trim() : String(rawMessage ?? '').trim();
      if (!message) return null;

      seqRef.current += 1;
      const currentSeq = seqRef.current;

      const existing = toastsRef.current.find((t) => t.message === message && t.type === type);
      if (existing) {
        const existingTimer = timersRef.current.get(existing.id);
        if (existingTimer) {
          clearTimeout(existingTimer);
          timersRef.current.delete(existing.id);
        }

        const updatedToast = { ...existing, duration, revision: currentSeq };
        const next = toastsRef.current.map((t) => (t.id === existing.id ? updatedToast : t));
        toastsRef.current = next;
        setToasts(next);

        if (duration > 0) {
          const timer = setTimeout(() => {
            dismissToast(existing.id);
          }, duration);
          timersRef.current.set(existing.id, timer);
        }

        return existing.id;
      }

      const id = `toast-${Date.now()}-${currentSeq}`;
      const current = toastsRef.current;
      let kept = current;

      if (current.length >= MAX_VISIBLE_TOASTS) {
        const evictCount = current.length - (MAX_VISIBLE_TOASTS - 1);
        const evicted = current.slice(0, evictCount);
        for (const oldToast of evicted) {
          const oldTimer = timersRef.current.get(oldToast.id);
          if (oldTimer) {
            clearTimeout(oldTimer);
            timersRef.current.delete(oldToast.id);
          }
        }
        kept = current.slice(evictCount);
      }

      const next = [...kept, { id, message, type, duration, revision: currentSeq }];
      toastsRef.current = next;
      setToasts(next);

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast]
  );

  const success = useCallback((msg, duration) => showToast(msg, 'success', duration), [showToast]);
  const error = useCallback((msg, duration) => showToast(msg, 'error', duration), [showToast]);
  const info = useCallback((msg, duration) => showToast(msg, 'info', duration), [showToast]);

  const toast = useMemo(() => ({ success, error, info }), [success, error, info]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      toastsRef.current = [];
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast, toast }}>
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
