import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowLeft, UploadCloud, UserCheck } from 'lucide-react';
import MarketingLayout from '../components/MarketingLayout';

const readValidActiveSlug = () => {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    const rawSlug = window.localStorage.getItem('activeTwinSlug');
    if (typeof rawSlug === 'string') {
      const trimmed = rawSlug.trim();
      if (trimmed && trimmed !== 'undefined' && trimmed !== 'null') {
        return trimmed;
      }
    }
  } catch {
    return '';
  }
  return '';
};

export default function NotFound() {
  const [hasActiveTwin] = useState(() => Boolean(readValidActiveSlug()));

  return (
    <MarketingLayout>
      <section className="w-full min-h-[calc(100dvh-12rem)] bg-[#F7F4EF] dark:bg-[#0F172A] px-4 sm:px-6 py-12 sm:py-20 flex items-center justify-center font-sans transition-colors">
        <div className="w-full max-w-xl bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 sm:p-10 text-center space-y-6 shadow-[0_14px_36px_-14px_rgba(29,43,58,0.12)]">
          <div
            aria-hidden="true"
            className="w-14 h-14 rounded-2xl bg-[#F3EFE9] dark:bg-[#0F172A]/70 border border-[#E5E1D8] dark:border-[#334155] flex items-center justify-center mx-auto shadow-2xs"
          >
            <Compass className="w-7 h-7 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
          </div>

          <div className="space-y-3">
            <span className="inline-block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F] bg-[#F3EFE9] dark:bg-[#0F172A]/70 border border-[#E5E1D8] dark:border-[#334155] px-3 py-1 rounded-full">
              404 // ROUTE NOT FOUND
            </span>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
              This page does not exist.
            </h1>
            <p className="text-sm sm:text-base text-[#5C5751] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
              The route you requested may have moved or is unavailable — choose a destination below to continue.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Return Home</span>
            </Link>

            <Link
              to="/studio"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#F3EFE9] dark:bg-[#0F172A]/70 hover:bg-[#EDE8DF] dark:hover:bg-[#334155]/60 hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-2xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <UploadCloud className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
              <span>Open Ingestion Studio</span>
            </Link>

            {hasActiveTwin && (
              <Link
                to="/digital-twin"
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FCFAF6] dark:bg-[#0F172A]/70 hover:bg-[#EDE8DF] dark:hover:bg-[#334155]/60 hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-2xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
              >
                <UserCheck className="w-4 h-4 text-[#047857] dark:text-[#10B981] shrink-0" aria-hidden="true" />
                <span>Go to My Digital Twin</span>
              </Link>
            )}
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}
