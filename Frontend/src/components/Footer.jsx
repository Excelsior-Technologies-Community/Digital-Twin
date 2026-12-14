import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { ScrollReveal, StaggerItem } from './MotionReveal';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const standards = [
    {
      title: 'Strict PDF Grounding',
      subtitle: 'Zero-hallucination STAR responses'
    },
    {
      title: 'Interactive 3D WebGL',
      subtitle: 'Spatial skill architecture explorer'
    },
    {
      title: 'Native A4 Print Engine',
      subtitle: 'Live customizable resume studio'
    }
  ];

  return (
    <footer className="bg-white dark:bg-[#131724] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          <StaggerItem index={0} distance={18} className="md:col-span-5 min-w-0" innerClassName="space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-8 h-8" />
              <span className="font-display font-bold text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Digital Twin Studio
              </span>
            </div>

            <p className="text-sm font-sans text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed max-w-sm">
              Transform static PDF resumes into interactive 3D skill architectures and 24/7 AI recruiter personas.
            </p>
          </StaggerItem>

          <StaggerItem
            as="nav"
            aria-label="Footer navigation"
            index={1}
            distance={18}
            className="md:col-span-3 min-w-0"
          >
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
          </StaggerItem>

          <StaggerItem index={2} distance={18} className="md:col-span-4 min-w-0">
            <span className="text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block mb-3.5">
              Architecture &amp; Standards
            </span>
            <div className="divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
              {standards.map((item) => (
                <div key={item.title} className="py-2.5 first:pt-0 last:pb-0">
                  <span className="font-display text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] block tracking-tight">
                    {item.title}
                  </span>
                  <span className="font-sans text-[11px] text-[#6E748F] dark:text-[#7A819E] block mt-0.5">
                    {item.subtitle}
                  </span>
                </div>
              ))}
            </div>
          </StaggerItem>
        </div>

        <ScrollReveal delay={0.12} distance={14} className="mt-10">
          <div className="pt-6 border-t border-[#E2E5F0] dark:border-[#23293D] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#6E748F] dark:text-[#7A819E]">
            <p>&copy; {currentYear} Digital Twin Studio. All rights reserved.</p>
            <p>Architecture Edition &middot; PDF Grounded</p>
          </div>
        </ScrollReveal>
      </div>
    </footer>
  );
}
