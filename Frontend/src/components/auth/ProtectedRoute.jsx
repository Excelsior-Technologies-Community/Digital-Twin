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
        className="min-h-[100dvh] bg-[#F7F4EF] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-[#F8FAFC] flex items-center justify-center px-4 sm:px-6 py-12 transition-colors"
      >
        <span className="sr-only">Verifying your workspace session...</span>
        <div className="w-full max-w-lg rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] shadow-sm shadow-[#1D2B3A]/5 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/70 dark:bg-[#0F172A]/60 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-36 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-5 w-20 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2.5">
              <div className="h-6 w-2/3 rounded-lg bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-5/6 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="h-14 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/60 p-3 space-y-2">
                <div className="h-2.5 w-16 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-24 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
              </div>
              <div className="h-14 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/60 p-3 space-y-2">
                <div className="h-2.5 w-14 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-20 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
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
