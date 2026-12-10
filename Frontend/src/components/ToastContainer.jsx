import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const renderIcon = (type) => {
    switch (type) {
      case 'success':
        return (
          <CheckCircle2
            className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        );
      case 'error':
        return (
          <AlertCircle
            className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        );
      case 'warning':
        return (
          <AlertTriangle
            className="w-4 h-4 text-[#8C3F24] dark:text-[#F5B69E] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        );
      case 'info':
      default:
        return (
          <Info
            className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        );
    }
  };

  const getAccentBorder = (type) => {
    switch (type) {
      case 'success':
        return 'border-l-[3px] border-l-[#059669] dark:border-l-[#34D399]';
      case 'error':
        return 'border-l-[3px] border-l-rose-600 dark:border-l-rose-400';
      case 'warning':
        return 'border-l-[3px] border-l-[#D98263] dark:border-l-[#F5B69E]';
      case 'info':
      default:
        return 'border-l-[3px] border-l-[#2D295E] dark:border-l-[#8DB9F0]';
    }
  };

  return (
    <aside
      aria-label="Notifications"
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-20 inset-x-4 sm:inset-x-auto sm:right-6 z-50 flex flex-col items-stretch sm:items-end gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-sm sm:w-full pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <motion.div
            key={item.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            role={item.type === 'error' ? 'alert' : 'status'}
            aria-atomic="true"
            className={`pointer-events-auto relative overflow-hidden w-full flex items-start gap-3 p-3.5 rounded-2xl border shadow-[0_12px_32px_-12px_rgba(17,19,34,0.16)] bg-white text-[#111322] border-[#E2E5F0] dark:bg-[#131724] dark:text-[#F4F6FB] dark:border-[#23293D] dark:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.65)] ${getAccentBorder(item.type)}`}
          >
            <div className="pt-0.5">{renderIcon(item.type)}</div>
            <div className="flex-1 text-xs font-sans font-medium leading-relaxed break-words">
              {item.message}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 -mr-1 -mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            {!shouldReduceMotion && (
              <motion.div
                key={`${item.id}-${item.revision ?? 0}`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: (item.duration || 3500) / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#2D295E]/75 dark:bg-[#8DB9F0]"
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </aside>
  );
}
