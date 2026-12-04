import React from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

export default function MarketingLayout({ children, transparentNav = false }) {
  return (
    <div className="min-h-[100dvh] overflow-x-clip flex flex-col bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] transition-colors duration-200 selection:bg-[#7EAFF0]/30 selection:text-[#111322] dark:selection:bg-[#7EAFF0]/30 dark:selection:text-[#F4F6FB]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#2D295E] focus:text-white dark:focus:bg-[#7EAFF0] dark:focus:text-[#0B0E17] focus:text-sm focus:font-medium focus:shadow-md"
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
