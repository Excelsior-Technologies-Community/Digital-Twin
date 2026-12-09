import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, ArrowLeft, UploadCloud, UserCheck } from 'lucide-react';
import MarketingLayout from '../components/MarketingLayout';
import { useSEO } from '../hooks/useSEO';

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
  const location = useLocation();
  const [hasActiveTwin] = useState(() => Boolean(readValidActiveSlug()));

  useSEO({
    title: 'Page Not Found — Digital Twin',
    description: 'The requested Digital Twin Studio route was not found.',
    path: location.pathname || '/404',
    noindex: true,
  });

  return (
    <MarketingLayout>
      <section className="w-full min-h-[calc(100dvh-12rem)] bg-[#F7F8FC] dark:bg-[#0B0E17] px-4 sm:px-6 py-12 sm:py-20 flex items-center justify-center font-sans transition-colors">
        <div className="w-full max-w-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 sm:p-10 text-center space-y-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
          <div
            aria-hidden="true"
            className="w-14 h-14 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-center mx-auto shadow-2xs"
          >
            <Compass className="w-7 h-7 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="space-y-3">
            <span className="inline-block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 px-3 py-1 rounded-full">
              404 // ROUTE NOT FOUND
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              This page does not exist.
            </h1>
            <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] max-w-md mx-auto leading-relaxed">
              The route you requested may have moved or is unavailable — choose a destination below to continue.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Return Home</span>
            </Link>

            <Link
              to="/studio"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-2xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <UploadCloud className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Open Ingestion Studio</span>
            </Link>

            {hasActiveTwin && (
              <Link
                to="/digital-twin"
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-xs sm:text-sm font-sans font-semibold rounded-xl shadow-2xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
              >
                <UserCheck className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Go to My Digital Twin</span>
              </Link>
            )}
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}
