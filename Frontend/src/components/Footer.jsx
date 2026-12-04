import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Box, FileText } from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const standards = [
    {
      icon: ShieldCheck,
      title: 'Strict PDF Grounding',
      subtitle: 'Zero-hallucination STAR responses'
    },
    {
      icon: Box,
      title: 'Interactive 3D WebGL',
      subtitle: 'Spatial skill architecture explorer'
    },
    {
      icon: FileText,
      title: 'Native A4 Print Engine',
      subtitle: 'Live customizable resume studio'
    }
  ];

  return (
    <footer className="bg-white dark:bg-[#131724] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-xs tracking-tight shadow-xs select-none shrink-0"
              >
                DT
              </div>
              <span className="font-display font-bold text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Digital Twin Studio
              </span>
            </div>

            <p className="text-sm font-sans text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed max-w-sm">
              Transform static PDF resumes into interactive 3D skill architectures and 24/7 AI recruiter personas.
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-medium bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D]">
              <span aria-hidden="true" className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669] dark:bg-[#34D399]" />
              </span>
              <span>Powered by Gemini AI &amp; WebGL</span>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="md:col-span-3">
            <span className="text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block mb-3.5">
              Navigation
            </span>
            <ul className="space-y-2.5 text-sm font-sans">
              <li>
                <Link
                  to="/"
                  className="inline-flex items-center text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/how-it-works"
                  className="inline-flex items-center text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className="inline-flex items-center text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  to="/studio"
                  className="inline-flex items-center text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                >
                  Ingestion Studio
                </Link>
              </li>
            </ul>
          </nav>

          <div className="md:col-span-4">
            <span className="text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block mb-3.5">
              Architecture &amp; Standards
            </span>
            <div className="space-y-3">
              {standards.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3">
                    <div
                      aria-hidden="true"
                      className="w-8 h-8 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] flex items-center justify-center shrink-0 mt-0.5 border border-[#E2E5F0] dark:border-[#23293D]"
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <div>
                      <span className="font-display text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] block tracking-tight">
                        {item.title}
                      </span>
                      <span className="font-sans text-[11px] text-[#6E748F] dark:text-[#7A819E] block mt-0.5">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E2E5F0] dark:border-[#23293D] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#6E748F] dark:text-[#7A819E]">
          <p>&copy; {currentYear} Digital Twin Studio. All rights reserved.</p>
          <p>Architecture Edition &middot; PDF Grounded</p>
        </div>
      </div>
    </footer>
  );
}
