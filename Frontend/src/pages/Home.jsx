import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  Box,
  MessageSquare,
  ShieldCheck,
  ChevronDown,
  FileText,
  Network,
  Layers,
  CheckCircle2,
  X
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import MarketingLayout from '../components/MarketingLayout';
import HeroScene3D from '../components/HeroScene3D';
import ResumeStage3D from '../components/ResumeStage3D';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export default function Home() {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const scrollProgressRef = useRef(0);
  const resumeCarrierRef = useRef(null);
  const resumeStageRef = useRef(null);

  const beat1Ref = useRef(null);
  const beat2Ref = useRef(null);
  const beat3Ref = useRef(null);
  const beat4Ref = useRef(null);

  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const stage = resumeStageRef.current;
    const trackEl = trackRef.current;
    const stageEl = stageRef.current;
    if (!stage || !trackEl) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lenis = null;
    let tickerCallback = null;

    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.9
      });

      lenis.on('scroll', ScrollTrigger.update);

      tickerCallback = (time) => {
        lenis.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);
    }

    const mm = gsap.matchMedia();

    const assembly = stage.assembly;
    const scanner = stage.scanner;
    const card1 = stage.card1;
    const card2 = stage.card2;
    const card3 = stage.card3;
    const card4 = stage.card4;

    const summaryTarget = stage.container?.querySelector('[data-scan-target="summary"]');
    const metric1Target = stage.container?.querySelector('[data-scan-target="metric-1"]');
    const metric2Target = stage.container?.querySelector('[data-scan-target="metric-2"]');
    const skillsTarget = stage.container?.querySelector('[data-scan-target="skills"]');

    const b1 = beat1Ref.current;
    const b2 = beat2Ref.current;
    const b3 = beat3Ref.current;
    const b4 = beat4Ref.current;
    const carrier = resumeCarrierRef.current;

    mm.add('(min-width: 1024px)', () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isCompactDesktop = vw < 1200 || vh < 820;
      const desktopBaseScale = isCompactDesktop
        ? Math.min(vw < 1200 ? 0.86 : 0.92, Math.max(0.76, (vh - 150) / 620))
        : 1;
      const desktopY = isCompactDesktop ? 18 : 0;

      const getOffsetX = () => {
        const stageWidth = stageRef.current?.clientWidth || vw || 1200;
        if (vw < 1200) {
          return Math.min(stageWidth * 0.21, 215);
        }
        return Math.min(stageWidth * 0.24, 295);
      };

      gsap.set(carrier, { x: () => getOffsetX(), y: desktopY, invalidateOnRefresh: true });
      gsap.set(b1, { autoAlpha: 1, x: 0, y: 0, pointerEvents: 'auto' });
      gsap.set(b2, { autoAlpha: 0, x: 44, y: 24, pointerEvents: 'none' });
      gsap.set(b3, { autoAlpha: 0, x: -44, y: 24, pointerEvents: 'none' });
      gsap.set(b4, { autoAlpha: 0, x: 44, y: 24, pointerEvents: 'none' });

      gsap.set(assembly, {
        rotateY: -16,
        rotateX: 7,
        rotateZ: -1.5,
        scale: desktopBaseScale,
        transformOrigin: 'center center'
      });

      gsap.set(scanner, { autoAlpha: 0, yPercent: 0 });
      gsap.set([card1, card2, card3, card4], {
        autoAlpha: 0,
        z: 0,
        scale: 0.92
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: trackRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.9,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          }
        }
      });

      tl.to(carrier, { x: () => -getOffsetX(), ease: 'power2.inOut', duration: 0.28 }, 0.08)
        .to(
          assembly,
          { rotateY: 10, rotateX: 2, rotateZ: 0, scale: desktopBaseScale * 1.04, ease: 'power2.out', duration: 0.24 },
          0.08
        )
        .to(b1, { y: -36, x: -28, autoAlpha: 0, pointerEvents: 'none', duration: 0.14 }, 0.08)
        .to(b2, { x: 0, y: 0, autoAlpha: 1, pointerEvents: 'auto', duration: 0.16 }, 0.16)
        .to(scanner, { autoAlpha: 1, duration: 0.04 }, 0.10)
        .to(scanner, { yPercent: 480, ease: 'none', duration: 0.22 }, 0.10);

      if (summaryTarget) {
        tl.to(summaryTarget, { backgroundColor: 'rgba(141, 185, 240, 0.24)', duration: 0.05 }, 0.14);
      }
      if (metric1Target) {
        tl.to(metric1Target, { backgroundColor: 'rgba(141, 185, 240, 0.24)', duration: 0.05 }, 0.18);
      }
      if (metric2Target) {
        tl.to(metric2Target, { backgroundColor: 'rgba(5, 150, 105, 0.22)', duration: 0.05 }, 0.23);
      }
      if (skillsTarget) {
        tl.to(skillsTarget, { backgroundColor: 'rgba(45, 41, 94, 0.14)', duration: 0.06 }, 0.26);
      }

      tl.to(scanner, { autoAlpha: 0, duration: 0.04 }, 0.28)
        .to(carrier, { x: () => getOffsetX(), ease: 'power2.inOut', duration: 0.30 }, 0.38)
        .to(b2, { y: -36, x: 28, autoAlpha: 0, pointerEvents: 'none', duration: 0.14 }, 0.38)
        .to(b3, { x: 0, y: 0, autoAlpha: 1, pointerEvents: 'auto', duration: 0.16 }, 0.46)
        .to(
          assembly,
          { rotateX: 28, rotateY: -24, rotateZ: 7, scale: desktopBaseScale * 0.94, ease: 'power2.inOut', duration: 0.28 },
          0.38
        )
        .to(card1, { autoAlpha: 1, z: 95, scale: 1, ease: 'back.out(1.4)', duration: 0.18 }, 0.44)
        .to(card2, { autoAlpha: 1, z: 135, scale: 1, ease: 'back.out(1.4)', duration: 0.18 }, 0.48)
        .to(card3, { autoAlpha: 1, z: 115, scale: 1, ease: 'back.out(1.4)', duration: 0.18 }, 0.52)
        .to(card4, { autoAlpha: 1, z: 150, scale: 1, ease: 'back.out(1.4)', duration: 0.18 }, 0.56)
        .to(carrier, { x: () => -getOffsetX(), ease: 'power2.inOut', duration: 0.26 }, 0.72)
        .to(b3, { y: -36, x: -28, autoAlpha: 0, pointerEvents: 'none', duration: 0.14 }, 0.72)
        .to(b4, { x: 0, y: 0, autoAlpha: 1, pointerEvents: 'auto', duration: 0.16 }, 0.80)
        .to(
          assembly,
          { rotateX: 10, rotateY: 8, rotateZ: 0, scale: desktopBaseScale * 0.98, ease: 'power2.out', duration: 0.24 },
          0.74
        )
        .to([card1, card2, card3, card4], { z: 45, autoAlpha: 0.75, scale: 0.95, duration: 0.20 }, 0.78);
    });

    mm.add('(max-width: 1023px)', () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const baseCardHeight = vw < 400 ? 359 : vw < 640 ? 393 : 448;
      const mobileScale = Math.min(
        vw < 640 ? 0.68 : 0.78,
        Math.max(0.46, (vh * 0.39) / baseCardHeight)
      );
      const carrierY = vw < 640 ? -(vh * 0.21) : -(vh * 0.19);

      gsap.set(carrier, { x: 0, y: carrierY });
      gsap.set(b1, { autoAlpha: 1, y: 0, pointerEvents: 'auto' });
      gsap.set([b2, b3, b4], { autoAlpha: 0, y: 24, pointerEvents: 'none' });

      gsap.set(assembly, {
        rotateY: -14,
        rotateX: 6,
        rotateZ: -1.5,
        scale: mobileScale,
        transformOrigin: 'center center'
      });

      gsap.set(scanner, { autoAlpha: 0, yPercent: 0 });
      gsap.set([card1, card2, card3, card4], {
        autoAlpha: 0,
        z: 0,
        scale: 0.9
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: trackRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.9,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          }
        }
      });

      tl.to(b1, { autoAlpha: 0, y: -24, pointerEvents: 'none', duration: 0.12 }, 0.08)
        .to(b2, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.14 }, 0.16)
        .to(
          assembly,
          { rotateY: -4, rotateX: 2, rotateZ: 0, scale: mobileScale * 1.03, ease: 'power2.out', duration: 0.22 },
          0.08
        )
        .to(scanner, { autoAlpha: 1, duration: 0.04 }, 0.10)
        .to(scanner, { yPercent: 480, ease: 'none', duration: 0.22 }, 0.10);

      if (summaryTarget) {
        tl.to(summaryTarget, { backgroundColor: 'rgba(141, 185, 240, 0.24)', duration: 0.05 }, 0.14);
      }
      if (metric1Target) {
        tl.to(metric1Target, { backgroundColor: 'rgba(141, 185, 240, 0.24)', duration: 0.05 }, 0.18);
      }
      if (metric2Target) {
        tl.to(metric2Target, { backgroundColor: 'rgba(5, 150, 105, 0.22)', duration: 0.05 }, 0.23);
      }
      if (skillsTarget) {
        tl.to(skillsTarget, { backgroundColor: 'rgba(45, 41, 94, 0.14)', duration: 0.06 }, 0.26);
      }

      tl.to(scanner, { autoAlpha: 0, duration: 0.04 }, 0.28)
        .to(b2, { autoAlpha: 0, y: -24, pointerEvents: 'none', duration: 0.12 }, 0.38)
        .to(b3, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.14 }, 0.46)
        .to(
          assembly,
          { rotateX: 14, rotateY: -14, rotateZ: 4, scale: mobileScale * 0.96, ease: 'power2.inOut', duration: 0.28 },
          0.38
        )
        .to(card1, { autoAlpha: 1, z: 36, scale: 0.92, ease: 'back.out(1.4)', duration: 0.18 }, 0.44)
        .to(card2, { autoAlpha: 1, z: 48, scale: 0.92, ease: 'back.out(1.4)', duration: 0.18 }, 0.48)
        .to(card3, { autoAlpha: 1, z: 42, scale: 0.92, ease: 'back.out(1.4)', duration: 0.18 }, 0.52)
        .to(card4, { autoAlpha: 1, z: 54, scale: 0.92, ease: 'back.out(1.4)', duration: 0.18 }, 0.56)
        .to(b3, { autoAlpha: 0, y: -24, pointerEvents: 'none', duration: 0.12 }, 0.72)
        .to(b4, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.14 }, 0.80)
        .to(
          assembly,
          { rotateX: 6, rotateY: 0, rotateZ: 0, scale: mobileScale, ease: 'power2.out', duration: 0.24 },
          0.74
        )
        .to([card1, card2, card3, card4], { z: 24, autoAlpha: 0.75, scale: 0.88, duration: 0.20 }, 0.78);
    });

    ScrollTrigger.refresh();

    return () => {
      mm.revert();
      ScrollTrigger.getAll().forEach((t) => {
        if (t.trigger === trackEl || t.trigger === stageEl) {
          t.kill(true);
        } else {
          t.kill();
        }
      });
      if (tickerCallback) {
        gsap.ticker.remove(tickerCallback);
      }
      if (lenis) {
        lenis.off('scroll', ScrollTrigger.update);
        lenis.destroy();
      }
    };
  }, []);

  const bentoPillars = [
    {
      icon: FileText,
      eyebrow: 'INGESTION ENGINE',
      title: 'Semantic Vector Ingestion',
      description:
        'Zero-hallucination semantic extraction parsing achievements, skills, and STAR metrics directly from your PDF with 4 customizable speaking personas.'
    },
    {
      icon: Network,
      eyebrow: 'SPATIAL GRAPH',
      title: 'Interactive 3D Skill Constellation',
      description:
        'Navigate dynamic competency clusters in a 3D WebGL career galaxy featuring click-to-focus camera interpolation and contextual resume citations.'
    },
    {
      icon: Layers,
      eyebrow: 'AUTONOMOUS PROXY',
      title: '24/7 Recruiter Twin & A4 Studio',
      description:
        'Deploy your public candidate twin with conversational recruiter analytics, paired with live customizable Modern and Classic A4 document export.'
    }
  ];

  const comparisonLeftFriction = [
    'Passive two-page document that cannot answer follow-up questions',
    'Flat bullet lists that bury cross-domain engineering depth',
    'Zero visibility into what recruiters read or care about',
    'Manual layout edits every time you tailor a summary or skill list'
  ];

  const comparisonRightAdvantage = [
    '24/7 STAR-grounded AI persona answering recruiter questions on demand',
    'Interactive 3D WebGL skill constellation with domain filtering',
    'Real-time Recruiter Activity Feed tracking every inquiry',
    'Live A4 Resume Studio with 4 executive palettes and instant print export'
  ];

  return (
    <MarketingLayout>
      <HeroScene3D scrollProgressRef={scrollProgressRef} />

      <div ref={trackRef} className="relative z-10 h-[340vh] lg:h-[440vh]">
        <div ref={stageRef} className="sticky top-0 h-[100dvh] w-full overflow-hidden flex items-center justify-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full h-full relative flex items-center justify-center">
            <div
              ref={resumeCarrierRef}
              className="will-change-transform z-10 flex justify-center items-center pointer-events-auto"
            >
              <ResumeStage3D ref={resumeStageRef} />
            </div>

            <div
              ref={beat1Ref}
              className="absolute z-20 w-[92%] sm:w-[86%] lg:w-[42%] max-w-xl bottom-3 sm:bottom-8 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 left-1/2 -translate-x-1/2 lg:translate-x-0 lg:left-8 flex flex-col justify-center text-center lg:text-left pointer-events-auto rounded-2xl p-3.5 sm:p-5 lg:p-0 bg-white/92 dark:bg-[#131724]/92 lg:bg-transparent dark:lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border border-[#E2E5F0] dark:border-[#23293D] lg:border-0"
            >
              <div className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 mb-2.5 sm:mb-4 lg:mb-5 w-fit mx-auto lg:mx-0">
                <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Next-Gen Candidate Representation</span>
              </div>

              <h1 className="text-2xl min-[390px]:text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-[1.12]">
                Your Resume, Engineered to Speak.
              </h1>

              <p className="font-sans text-xs min-[390px]:text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2 sm:mt-4 max-w-md mx-auto lg:mx-0">
                Transform your static PDF into an interactive 3D skill architecture and an executive digital twin that interviews recruiters 24/7.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-4 mt-4 sm:mt-6 lg:mt-7 w-full sm:w-auto justify-center lg:justify-start">
                <Link
                  to="/studio"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 sm:py-3.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-xs sm:text-sm rounded-xl transition-all active:scale-[0.98] shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <span>Launch Ingestion Studio</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link
                  to="/how-it-works"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 sm:py-3.5 bg-white/92 dark:bg-[#131724]/92 backdrop-blur-md hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] font-sans font-semibold text-xs sm:text-sm rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <span>Explore Architecture</span>
                </Link>
              </div>

              <div className="mt-3 sm:mt-6 lg:mt-8 flex items-center justify-center lg:justify-start gap-2 text-[11px] sm:text-xs text-[#6E748F] dark:text-[#7A819E] font-mono tracking-wider uppercase select-none">
                <ChevronDown className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] animate-bounce motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Scroll to inspect semantic extraction</span>
              </div>
            </div>

            <div
              ref={beat2Ref}
              className="absolute z-20 w-[92%] sm:w-[86%] lg:w-[42%] max-w-xl bottom-3 sm:bottom-8 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 left-1/2 -translate-x-1/2 lg:translate-x-0 lg:left-auto lg:right-8 flex flex-col justify-center text-center lg:text-left pointer-events-none opacity-0 rounded-2xl p-3.5 sm:p-5 lg:p-0 bg-white/92 dark:bg-[#131724]/92 lg:bg-transparent dark:lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border border-[#E2E5F0] dark:border-[#23293D] lg:border-0"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 mb-2.5 sm:mb-4 w-fit mx-auto lg:mx-0">
                <Cpu className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>02 &middot; Semantic Extraction</span>
              </div>

              <h2 className="text-xl min-[390px]:text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                Every Metric Read. Zero Hallucination.
              </h2>

              <p className="font-sans text-xs min-[390px]:text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2 sm:mt-4 max-w-md mx-auto lg:mx-0">
                As the semantic laser sweeps across your document, achievements, metrics, and technical competencies are parsed directly into high-dimensional vector embeddings.
              </p>

              <div className="mt-3.5 sm:mt-6 flex items-start gap-3 bg-white/92 dark:bg-[#131724]/92 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 max-w-md mx-auto lg:mx-0 text-left shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  <strong className="text-[#111322] dark:text-[#F4F6FB] font-semibold">100% PDF Grounded:</strong> Answers cite specific lines and metrics from your original resume.
                </p>
              </div>
            </div>

            <div
              ref={beat3Ref}
              className="absolute z-20 w-[92%] sm:w-[86%] lg:w-[42%] max-w-xl bottom-3 sm:bottom-8 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 left-1/2 -translate-x-1/2 lg:translate-x-0 lg:left-8 flex flex-col justify-center text-center lg:text-left pointer-events-none opacity-0 rounded-2xl p-3.5 sm:p-5 lg:p-0 bg-white/92 dark:bg-[#131724]/92 lg:bg-transparent dark:lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border border-[#E2E5F0] dark:border-[#23293D] lg:border-0"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 mb-2.5 sm:mb-4 w-fit mx-auto lg:mx-0">
                <Box className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>03 &middot; Layered Intelligence</span>
              </div>

              <h2 className="text-xl min-[390px]:text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                Highlights That Lift Off the Page.
              </h2>

              <p className="font-sans text-xs min-[390px]:text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2 sm:mt-4 max-w-md mx-auto lg:mx-0">
                Volumetric 3D decomposition pulls key proof points forward along the Z-axis, connecting verified achievements directly to recruiter interview answers.
              </p>

              <div className="mt-3.5 sm:mt-6 flex items-start gap-3 bg-white/92 dark:bg-[#131724]/92 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 max-w-md mx-auto lg:mx-0 text-left shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                <Layers className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  <strong className="text-[#111322] dark:text-[#F4F6FB] font-semibold">Multi-Layer Depth:</strong> Proxy identities, STAR metrics, and skill matrices float in true perspective.
                </p>
              </div>
            </div>

            <div
              ref={beat4Ref}
              className="absolute z-20 w-[92%] sm:w-[86%] lg:w-[42%] max-w-xl bottom-3 sm:bottom-8 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 left-1/2 -translate-x-1/2 lg:translate-x-0 lg:left-auto lg:right-8 flex flex-col justify-center text-center lg:text-left pointer-events-none opacity-0 rounded-2xl p-3.5 sm:p-5 lg:p-0 bg-white/92 dark:bg-[#131724]/92 lg:bg-transparent dark:lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border border-[#E2E5F0] dark:border-[#23293D] lg:border-0"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] border border-[#E2E5F0] dark:border-[#23293D] mb-2.5 sm:mb-4 w-fit mx-auto lg:mx-0">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>04 &middot; Ready for Recruiters</span>
              </div>

              <h2 className="text-xl min-[390px]:text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                3D Skill Graph, Live Chat &amp; A4 Studio.
              </h2>

              <p className="font-sans text-xs min-[390px]:text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2 sm:mt-4 max-w-md mx-auto lg:mx-0">
                Your twin is synthesized and ready to represent your technical philosophy and leadership impact 24/7.
              </p>

              <div className="mt-4 sm:mt-7 w-full sm:w-auto">
                <Link
                  to="/studio"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 sm:py-3.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-xs sm:text-sm rounded-xl transition-all active:scale-[0.98] shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <span>Ingest Resume &amp; Synthesize Twin</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-center max-w-2xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 mb-4">
              <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>UNIFIED WORKSPACE</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              One Upload. Three Executive Surfaces.
            </h2>
            <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-3.5">
              A single verified PDF document powers interactive 3D exploration, 24/7 AI recruiter interviews, and customizable print-ready executive resumes.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-12 sm:mt-16">
            {bentoPillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.5, delay: idx * 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className={`bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] rounded-2xl p-6 sm:p-7 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] flex flex-col justify-between transition-colors ${
                    idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''
                  }`}
                >
                  <div>
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] flex items-center justify-center border border-[#E2E5F0] dark:border-[#23293D] mb-5"
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <span className="text-[10px] font-mono font-bold tracking-widest text-[#6E748F] dark:text-[#7A819E] uppercase block mb-1.5">
                      {pillar.eyebrow}
                    </span>
                    <h3 className="font-display font-bold text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                      {pillar.title}
                    </h3>
                    <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                      {pillar.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <section className="mt-24 sm:mt-32 overflow-x-clip">
            <motion.div
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="text-center max-w-2xl mx-auto"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 mb-4">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>THE PARADIGM SHIFT</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Why Static Resumes Fall Short
              </h2>
              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-3.5">
                Modern engineering impact is too complex for two flat pages. See how a conversational 3D proxy replaces static document friction.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12 sm:mt-16 items-stretch">
              <motion.div
                initial={{ opacity: 0, x: shouldReduceMotion ? 0 : -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D]">
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                        Static PDF Resume
                      </h3>
                      <p className="font-sans text-xs text-[#6E748F] dark:text-[#7A819E] mt-0.5">
                        Traditional flat paper artifact
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                      PASSIVE
                    </span>
                  </div>

                  <ul className="mt-6 space-y-4">
                    {comparisonLeftFriction.map((text, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <div
                          aria-hidden="true"
                          className="w-5 h-5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60 flex items-center justify-center shrink-0 mt-0.5"
                        >
                          <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-snug">
                          {text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: shouldReduceMotion ? 0 : 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="bg-white dark:bg-[#131724] border-2 border-[#2D295E]/40 dark:border-[#8DB9F0]/45 rounded-2xl p-6 sm:p-8 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] flex flex-col justify-between relative overflow-hidden"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D]">
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                        Digital Twin Proxy
                      </h3>
                      <p className="font-sans text-xs text-[#6E748F] dark:text-[#7A819E] mt-0.5">
                        Autonomous interactive representation
                      </p>
                    </div>
                    <span className="text-[10px] font-mono font-bold tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 shrink-0">
                      RECOMMENDED
                    </span>
                  </div>

                  <ul className="mt-6 space-y-4">
                    {comparisonRightAdvantage.map((text, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <div
                          aria-hidden="true"
                          className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span className="font-sans text-xs sm:text-sm text-[#111322] dark:text-[#F4F6FB] leading-snug font-medium">
                          {text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </div>
          </section>

          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="mt-20 sm:mt-28 mb-4 rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#2D295E] dark:border-[#23293D] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-[0_20px_44px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]"
          >
            <div className="max-w-xl">
              <span className="text-xs font-mono font-bold tracking-widest text-[#F5B69E] uppercase mb-2.5 block">
                READY TO DEPLOY
              </span>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl text-white dark:text-[#F4F6FB] font-bold tracking-tight leading-tight">
                Turn Your Next Application Into a Conversation.
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#E2E5F0] dark:text-[#A3A9C2] leading-relaxed mt-3">
                Upload your resume to synthesize your interactive 3D skill architecture and public interview twin in under 60 seconds.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto shrink-0">
              <Link
                to="/studio"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-[#EEF0F8] text-[#111322] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm rounded-xl transition-all active:scale-[0.98] shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0] focus-visible:ring-offset-[#2D295E] dark:focus-visible:ring-offset-[#131724]"
              >
                <span>Open Ingestion Studio</span>
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                to="/how-it-works"
                className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-3.5 text-sm font-sans font-semibold text-[#E2E5F0] hover:text-white dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] transition-colors underline-offset-4 hover:underline rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0]"
              >
                <span>Explore How It Works</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </MarketingLayout>
  );
}
