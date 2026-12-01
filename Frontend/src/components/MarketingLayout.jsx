import React from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

export default function MarketingLayout({ children, transparentNav = false }) {
  return (
    <div className="min-h-[100dvh] overflow-x-clip flex flex-col bg-[#F3EFE9] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-slate-100 transition-colors duration-200 selection:bg-[#B25B3E] selection:text-[#FCFAF6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#B25B3E] focus:text-white focus:text-sm focus:font-medium focus:shadow-md"
      >
        Skip to main content
      </a>
      <Navbar transparent={transparentNav} />
      <main id="main-content" tabIndex={-1} className="flex-1 relative z-10 outline-none">
        {children}
      </main>
      <div className="relative z-20">
        <Footer />
      </div>
    </div>
  );
}
