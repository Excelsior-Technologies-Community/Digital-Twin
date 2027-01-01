import React, { useEffect, useRef } from 'react';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const getVariantClassName = (type) => {
  switch (type) {
    case 'success':
      return 'dt-toast-success';
    case 'error':
      return 'dt-toast-error';
    case 'warning':
      return 'dt-toast-warning';
    case 'info':
    default:
      return 'dt-toast-info';
  }
};

const getBadgeMeta = (type) => {
  switch (type) {
    case 'success':
      return {
        Icon: null,
        badgeClass:
          'bg-emerald-500/[0.12] text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
      };
    case 'error':
      return {
        Icon: AlertCircle,
        badgeClass: 'bg-rose-500/[0.12] text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
      };
    case 'warning':
      return {
        Icon: AlertTriangle,
        badgeClass: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
      };
    case 'info':
    default:
      return {
        Icon: Info,
        badgeClass:
          'bg-violet-500/[0.12] text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
      };
  }
};

function ToastItem({ item, onDismiss, onPause, onResume }) {
  const cardRef = useRef(null);
  const isHoveredRef = useRef(false);
  const isFocusedRef = useRef(false);
  const durationMs = Number(item.duration);
  const hasAutoDismiss = Number.isFinite(durationMs) && durationMs > 0;
  const { Icon, badgeClass } = getBadgeMeta(item.type);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || !hasAutoDismiss) return;
    node.style.setProperty('--dt-toast-duration', `${durationMs}ms`);
  }, [durationMs, hasAutoDismiss, item.revision]);

  const syncPauseState = () => {
    if (isHoveredRef.current || isFocusedRef.current) {
      onPause(item.id);
    } else {
      onResume(item.id);
    }
  };

  return (
    <div
      ref={cardRef}
      role={item.type === 'error' ? 'alert' : 'status'}
      aria-live={item.type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      onMouseEnter={() => {
        isHoveredRef.current = true;
        syncPauseState();
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        syncPauseState();
      }}
      onFocus={() => {
        isFocusedRef.current = true;
        syncPauseState();
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) {
          return;
        }
        isFocusedRef.current = false;
        syncPauseState();
      }}
      className={`dt-toast-card ${getVariantClassName(item.type)} ${
        item.isExiting ? 'dt-toast-exiting' : ''
      } pointer-events-auto relative`}
    >
      <div
        className={`flex gap-3 px-4 pt-3.5 ${hasAutoDismiss ? 'pb-2.5' : 'pb-3.5'} ${
          item.description ? 'items-start' : 'items-center'
        }`}
      >
        <div
          key={`${item.id}-${item.revision ?? 0}-icon`}
          className={`dt-toast-icon-badge h-9 w-9 shrink-0 rounded-full flex items-center justify-center ${badgeClass}`}
          aria-hidden="true"
        >
          {item.type === 'success' ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-[22px] h-[22px]"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="currentColor"
                strokeWidth="2"
                className="dt-toast-check-circle"
              />
              <path
                d="M8 12.4l2.7 2.7 5.6-5.9"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="dt-toast-check-path"
              />
            </svg>
          ) : (
            <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
          )}
        </div>

        <div className="flex-1 min-w-0 pr-1">
          <p className="font-sans text-[13.5px] font-semibold leading-snug text-[#111322] dark:text-[#F4F6FB] break-words">
            {item.message}
          </p>
          {item.description && (
            <p className="font-sans text-[12px] leading-relaxed text-[#4E536B] dark:text-[#A3A9C2] mt-0.5 break-words">
              {item.description}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss notification"
          className="h-7 w-7 shrink-0 rounded-lg flex items-center justify-center text-[#6E748F] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {hasAutoDismiss && (
        <div className="px-4 pb-2.5">
          <div className="dt-toast-progress-track" aria-hidden="true">
            <div
              key={`${item.id}-${item.revision ?? 0}`}
              className="dt-toast-progress-bar"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function ToastContainer() {
  const { toasts, dismissToast, pauseToast, resumeToast } = useToast();

  return (
    <aside
      aria-label="Notifications"
      className="dt-toast-region fixed top-4 inset-x-4 bottom-auto sm:top-20 sm:right-5 sm:bottom-auto sm:left-auto z-[9999] flex flex-col items-center sm:items-end gap-2.5 pointer-events-none"
    >
      {toasts.map((item) => (
        <ToastItem
          key={item.id}
          item={item}
          onDismiss={dismissToast}
          onPause={pauseToast}
          onResume={resumeToast}
        />
      ))}
    </aside>
  );
}
