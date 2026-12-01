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
    <footer className="bg-[#FCFAF6] dark:bg-[#1E293B] border-t border-[#E5E1D8] dark:border-[#334155] transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-xl bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] flex items-center justify-center font-serif font-bold text-xs shadow-xs select-none shrink-0"
              >
                DT
              </div>
              <span className="font-serif font-bold text-base sm:text-lg text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
                Digital Twin Studio
              </span>
            </div>

            <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed max-w-sm">
              Transform static PDF resumes into interactive 3D skill architectures and 24/7 AI recruiter personas.
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-medium bg-[#F3EFE9] dark:bg-[#0F172A]/70 text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155]">
              <span aria-hidden="true" className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#047857] dark:bg-[#10B981]" />
              </span>
              <span>Powered by Gemini AI &amp; WebGL</span>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="md:col-span-3">
            <span className="text-[11px] font-mono font-bold text-[#6E6860] dark:text-[#94A3B8] uppercase tracking-widest block mb-3.5">
              Navigation
            </span>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/"
                  className="inline-flex items-center text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#B25B3E] dark:hover:text-[#E07A5F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/how-it-works"
                  className="inline-flex items-center text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#B25B3E] dark:hover:text-[#E07A5F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className="inline-flex items-center text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#B25B3E] dark:hover:text-[#E07A5F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  to="/studio"
                  className="inline-flex items-center text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#B25B3E] dark:hover:text-[#E07A5F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
                >
                  Ingestion Studio
                </Link>
              </li>
            </ul>
          </nav>

          <div className="md:col-span-4">
            <span className="text-[11px] font-mono font-bold text-[#6E6860] dark:text-[#94A3B8] uppercase tracking-widest block mb-3.5">
              Architecture &amp; Standards
            </span>
            <div className="space-y-3">
              {standards.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3">
                    <div
                      aria-hidden="true"
                      className="w-8 h-8 rounded-xl bg-[#F3EFE9] dark:bg-[#0F172A]/70 text-[#B25B3E] dark:text-[#E07A5F] flex items-center justify-center shrink-0 mt-0.5 border border-[#E5E1D8] dark:border-[#334155]"
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] block">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-[#5C5751] dark:text-[#94A3B8] block mt-0.5">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E5E1D8] dark:border-[#334155] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6E6860] dark:text-[#94A3B8]">
          <p>&copy; {currentYear} Digital Twin Studio. All rights reserved.</p>
          <p>Organic Editorial Edition &middot; PDF Grounded</p>
        </div>
      </div>
    </footer>
  );
}
