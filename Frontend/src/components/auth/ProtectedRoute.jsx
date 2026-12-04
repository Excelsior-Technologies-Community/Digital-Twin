import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Verifying workspace access"
        className="min-h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] flex items-center justify-center px-4 sm:px-6 py-12 transition-colors"
      >
        <span className="sr-only">Verifying your workspace session...</span>
        <div className="w-full max-w-lg rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8]/70 dark:bg-[#1B2032]/70 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#E2E5F0] dark:bg-[#23293D] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-36 rounded bg-[#E2E5F0] dark:bg-[#23293D] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-5 w-20 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] animate-pulse motion-reduce:animate-none" />
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2.5">
              <div className="h-6 w-2/3 rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-5/6 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="h-14 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 p-3 space-y-2">
                <div className="h-2.5 w-16 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-24 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              </div>
              <div className="h-14 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 p-3 space-y-2">
                <div className="h-2.5 w-14 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-20 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/sign-in"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return children;
}
