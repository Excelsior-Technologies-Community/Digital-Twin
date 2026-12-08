import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import gsap from 'gsap';

const TONE_POSTURES = {
  Professional: 'Structured STAR narratives with formal architectural precision.',
  'Direct & Technical': 'Code-level systems thinking, benchmarks, and concrete tradeoffs.',
  'Confident & Executive': 'Strategic leadership outcomes, velocity, and business impact.',
  'Friendly & Conversational': 'Approachable, collaborative walkthroughs of team contributions.'
};

const getInitials = (rawName) => {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return 'DT';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatChipSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes >= 1048576) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
};

const getSlugPreview = (rawName) => {
  const trimmed = (rawName || '').trim().toLowerCase();
  const slug = trimmed.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `/twin/${slug || 'your-name'}-xxxx`;
};

export function StudioScannerBeam({ isActive, containerRef, shouldReduceMotion }) {
  const [travelBounds, setTravelBounds] = useState({ top: 14, bottom: 200 });

  useEffect(() => {
    if (!isActive) return undefined;
    const el = containerRef?.current;
    if (!el) return undefined;

    const updateBounds = () => {
      const height = el.clientHeight;
      if (!height) return;
      const top = Math.max(12, Math.round(height * 0.06));
      const bottom = Math.max(top + 24, Math.round(height * 0.92));
      setTravelBounds((prev) =>
        prev.top === top && prev.bottom === bottom ? prev : { top, bottom }
      );
    };

    updateBounds();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(updateBounds);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateBounds);
    return () => window.removeEventListener('resize', updateBounds);
  }, [isActive, containerRef]);

  const restY = Math.round((travelBounds.top + travelBounds.bottom) * 0.42);

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          key="studio-optical-scanner"
          aria-hidden="true"
          initial={{
            y: shouldReduceMotion ? restY : travelBounds.top,
            opacity: 0
          }}
          animate={
            shouldReduceMotion
              ? { y: restY, opacity: 0.9 }
              : {
                  y: [travelBounds.top, travelBounds.bottom, travelBounds.top],
                  opacity: 1
                }
          }
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={
            shouldReduceMotion
              ? { duration: 0.15 }
              : {
                  y: {
                    duration: 3.1,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  },
                  opacity: { duration: 0.25 }
                }
          }
          className="pointer-events-none absolute left-0 right-0 top-0 z-30 will-change-transform"
        >
          <div
            className="absolute inset-x-0 -top-7 h-14 pointer-events-none dark:hidden"
            style={{
              background:
                'linear-gradient(to bottom, transparent, rgba(45, 41, 94, 0.12), transparent)'
            }}
          />
          <div
            className="hidden dark:block absolute inset-x-0 -top-7 h-14 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, transparent, rgba(141, 185, 240, 0.16), transparent)'
            }}
          />
          <div className="relative h-[2px] w-full bg-[#2D295E] dark:bg-[#8DB9F0] flex items-center justify-center">
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-[#2D295E] dark:bg-[#8DB9F0] flex items-center">
              <span className="w-[5px] h-[2px] shrink-0 bg-[#2D295E] dark:bg-[#8DB9F0] translate-x-[2px]" />
            </span>
            <span className="w-[6px] h-[6px] shrink-0 bg-[#D98263] dark:bg-[#F5B69E]" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-[#2D295E] dark:bg-[#8DB9F0] flex items-center justify-end">
              <span className="w-[5px] h-[2px] shrink-0 bg-[#2D295E] dark:bg-[#8DB9F0] -translate-x-[2px]" />
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function StudioPersonaCard3D({ name = '', tone = 'Professional', file = null, isSubmitting = false }) {
  const tiltRef = useRef(null);
  const cardSurfaceRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || window.innerWidth < 1024) return;

    const tiltEl = tiltRef.current;
    if (!tiltEl) return;

    const setRotateX = gsap.quickTo(tiltEl, 'rotateX', { duration: 0.55, ease: 'power2.out' });
    const setRotateY = gsap.quickTo(tiltEl, 'rotateY', { duration: 0.55, ease: 'power2.out' });

    const handlePointerMove = (e) => {
      if (window.innerWidth < 1024) return;
      const { innerWidth, innerHeight } = window;
      const nx = (e.clientX / innerWidth) * 2 - 1;
      const ny = (e.clientY / innerHeight) * 2 - 1;
      setRotateY(nx * 6);
      setRotateX(-ny * 5);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  const trimmedName = (name || '').trim();
  const initials = getInitials(trimmedName);
  const slugPreview = getSlugPreview(trimmedName);
  const toneTagline = TONE_POSTURES[tone] || TONE_POSTURES.Professional;

  const isIdentityReady = trimmedName.length > 0;
  const isPdfReady = Boolean(file);

  const chipConfig = [
    {
      key: 'pdf',
      label: 'PDF',
      ready: isPdfReady,
      text: isPdfReady ? `ATTACHED · ${formatChipSize(file.size)}` : 'AWAITING PDF'
    },
    {
      key: 'identity',
      label: 'IDENTITY',
      ready: isIdentityReady,
      text: isIdentityReady ? 'READY' : 'ENTER NAME'
    }
  ];

  return (
    <div className="relative w-full select-none mb-5" style={{ perspective: '1400px' }}>
      <div
        ref={tiltRef}
        className="relative will-change-transform"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="absolute inset-0 rounded-2xl bg-[#E5E8F5] dark:bg-[#0B0E17] border border-[#E2E5F0] dark:border-[#23293D] shadow-sm dark:shadow-black/40 pointer-events-none"
          style={{ transform: 'translateZ(-14px) translateY(6px)' }}
          aria-hidden="true"
        />

        <div
          ref={cardSurfaceRef}
          className="relative rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-lg dark:shadow-black/50 p-4 sm:p-5 overflow-hidden"
          style={{ transformStyle: 'preserve-3d', transform: 'translateZ(0px)' }}
        >
          <StudioScannerBeam
            isActive={isSubmitting}
            containerRef={cardSurfaceRef}
            shouldReduceMotion={shouldReduceMotion}
          />

          <div className="relative z-20 space-y-3.5 min-w-0" style={{ transformStyle: 'preserve-3d' }}>
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center gap-3 min-w-0 flex-1" style={{ transformStyle: 'preserve-3d' }}>
                <div
                  className="w-10 h-10 rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-sm shadow-sm shrink-0"
                  style={{ transform: 'translateZ(20px)' }}
                >
                  {initials}
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`font-display font-bold tracking-tight text-base leading-tight break-words ${
                      isIdentityReady
                        ? 'text-[#111322] dark:text-[#F4F6FB]'
                        : 'text-[#6E748F] dark:text-[#7A819E]'
                    }`}
                  >
                    {isIdentityReady ? trimmedName : 'Candidate Name'}
                  </p>
                  <p className="font-mono text-[11px] text-[#2D295E] dark:text-[#8DB9F0] break-all mt-0.5">
                    {slugPreview}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase tracking-widest bg-[#EEF0F8] dark:bg-[#1B2032] text-[#4E536B] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isSubmitting
                      ? 'bg-[#D98263] dark:bg-[#F5B69E] animate-pulse motion-reduce:animate-none'
                      : isPdfReady && isIdentityReady
                        ? 'bg-[#059669] dark:bg-[#34D399]'
                        : 'bg-[#6E748F] dark:bg-[#7A819E]'
                  }`}
                />
                <span>{isSubmitting ? 'SYNCING' : '3D PROXY'}</span>
              </span>
            </div>

            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-2.5 sm:p-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
                  <SlidersHorizontal className="w-2.5 h-2.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} />
                  <span>Voice Calibration</span>
                </span>
                <span className="font-mono text-[10px] font-semibold bg-[#FFF1EB] text-[#8C3F24] border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 px-2 py-0.5 rounded-xl border break-words max-w-full">
                  {tone}
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.p
                  key={tone}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="text-[11px] text-[#4E536B] dark:text-[#A3A9C2] leading-snug break-words"
                >
                  {toneTagline}
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {chipConfig.map((chip) => (
                <div
                  key={chip.key}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-mono text-[10px] uppercase tracking-widest border transition-colors max-w-full min-w-0 ${
                    chip.ready
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                      : 'bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border-[#E2E5F0] dark:border-[#23293D]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      chip.ready
                        ? 'bg-[#059669] dark:bg-[#34D399]'
                        : 'bg-[#6E748F] dark:bg-[#7A819E]'
                    }`}
                  />
                  <span className="font-bold shrink-0">{chip.label}</span>
                  <span className="opacity-50 shrink-0">&middot;</span>
                  <span className="min-w-0 break-words">{chip.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
