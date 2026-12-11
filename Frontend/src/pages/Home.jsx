import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  QrCode,
  SlidersHorizontal,
  UploadCloud,
  X
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import MarketingLayout from '../components/MarketingLayout';
import HomeTransformStage3D from '../components/HomeTransformStage3D';
import { useSEO, getSiteBaseUrl } from '../hooks/useSEO';

const HeroScene3D = lazy(() => import('../components/HeroScene3D'));

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const MONOLITH_BEATS = [
  {
    id: '01',
    isHero: true,
    badge: 'NEXT-GEN CANDIDATE REPRESENTATION',
    badgeVariant: 'peach',
    title: 'Your Resume, Engineered to Speak.',
    body: 'Static PDFs sit silent in recruiter inboxes. Upload your resume once to build a verified 3D career identity and a 24/7 digital twin grounded in your real work.',
    hasHeroCtas: true
  },
  {
    id: '02',
    badge: '02 · SEMANTIC EXTRACTION',
    badgeVariant: 'indigo',
    title: 'Every Metric Read. Zero Fabrication.',
    body: 'Upload any PDF up to 5 MB. Structured ingestion reads your experience, education, and measurable impact into a STAR-grounded knowledge base.',
    calloutLabel: '100% PDF Grounded ·',
    calloutText: 'Answers cite verified lines from your document.'
  },
  {
    id: '03',
    badge: '03 · LIVE DIGITAL TWIN',
    badgeVariant: 'peach',
    title: 'Static Paper Flips Into a 24/7 Proxy.',
    body: 'Your resume turns into an interactive conversational twin that explains technical architecture, project tradeoffs, and career outcomes in your chosen voice.',
    calloutIcon: SlidersHorizontal,
    calloutLabel: '4 Speaking Tones ·',
    calloutText: 'Professional, Technical, Executive, or Friendly.'
  },
  {
    id: '04',
    isTabletopTop: true,
    badge: '04 · 3D SKILL CONSTELLATION',
    badgeVariant: 'indigo',
    title: 'Skills Projected in Interactive Depth.',
    body: 'Up to 36 verified competencies cluster across 9 technical and leadership domains — filterable and clickable in WebGL 3D.'
  }
];

const GALLERY_TONES = [
  { label: 'Professional', active: false },
  { label: 'Direct & Technical', active: true },
  { label: 'Confident & Executive', active: false },
  { label: 'Friendly & Conversational', active: false }
];

const INGESTION_PIPELINE = ['Buffer', 'Extract', 'Calibrate', 'Deploy'];

const A4_ACCENT_SWATCHES = ['#1D2B3A', '#B25B3E', '#047857', '#334155'];

const COMPARISON_LEFT_FRICTION = [
  'Passive two-page document that cannot answer follow-up questions',
  'Flat bullet lists that bury cross-domain engineering depth',
  'Zero visibility into what recruiters read or care about',
  'Manual layout edits every time you tailor a summary or skill list'
];

const COMPARISON_RIGHT_ADVANTAGE = [
  '24/7 STAR-grounded AI persona answering recruiter questions on demand',
  'Interactive 3D WebGL skill constellation with domain filtering',
  'Real-time Recruiter Activity Feed tracking every inquiry',
  'Live A4 Resume Studio with 4 executive palettes and instant print export'
];

export default function Home() {
  const scrollProgressRef = useRef(0);
  const monolithTrackRef = useRef(null);
  const monolithStageRef = useRef(null);
  const carrierRef = useRef(null);
  const stage3DRef = useRef(null);
  const beatRefs = useRef([]);
  const beatInnerRefs = useRef([]);

  const row1Ref = useRef(null);
  const row2Ref = useRef(null);
  const card01Ref = useRef(null);
  const card02Ref = useRef(null);
  const card03Ref = useRef(null);
  const card04Ref = useRef(null);

  const shouldReduceMotion = useReducedMotion();
  const [mountHeroScene, setMountHeroScene] = useState(false);

  const HOME_TITLE = 'Digital Twin — AI Resume Analyzer & Interactive Career Proxy';
  const HOME_DESCRIPTION =
    'Turn your 5 MB PDF resume into an interactive 3D skill constellation, a 24/7 resume-grounded recruiter chat proxy, and a live printable A4 Resume Builder.';

  const homeJsonLd = useMemo(() => {
    const baseUrl = getSiteBaseUrl();
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${baseUrl}/#website`,
          name: 'Digital Twin',
          url: `${baseUrl}/`,
          description: HOME_DESCRIPTION,
          inLanguage: 'en',
        },
        {
          '@type': 'WebApplication',
          '@id': `${baseUrl}/#webapp`,
          name: 'Digital Twin',
          url: `${baseUrl}/`,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          browserRequirements: 'Requires JavaScript and WebGL',
          description: HOME_DESCRIPTION,
          image: `${baseUrl}/og-preview.png`,
          featureList: [
            '5 MB PDF Resume Ingestion & Structured Extraction',
            'Interactive 3D WebGL Skill Constellation (Up to 36 Skills)',
            '24/7 Resume-Grounded Public Recruiter Chat (/twin/:slug)',
            '4 Calibrated Speaking Voice Tones',
            'Scannable QR Access Pass PNG Export',
            'Live Printable A4 Resume Builder (Classic & Modern Templates)',
          ],
        },
      ],
    };
  }, []);

  useSEO({
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    path: '/',
    jsonLd: homeJsonLd,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let cancelled = false;
    let idleId = null;

    const activateHeroScene = () => {
      if (!cancelled) {
        setMountHeroScene(true);
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(activateHeroScene, { timeout: 150 });
    }
    const timerId = window.setTimeout(activateHeroScene, 150);

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    const stage3D = stage3DRef.current;
    const monolithTrack = monolithTrackRef.current;
    const monolithStage = monolithStageRef.current;
    const row1El = row1Ref.current;
    const row2El = row2Ref.current;
    const card01El = card01Ref.current;
    const card02El = card02Ref.current;
    const card03El = card03Ref.current;
    const card04El = card04Ref.current;
    const surfaceCards = [card01El, card02El, card03El, card04El].filter(Boolean);
    const carrier = carrierRef.current;
    const beats = MONOLITH_BEATS.map((_, idx) => beatRefs.current[idx]).filter(Boolean);
    const beatInners = MONOLITH_BEATS.map((_, idx) => beatInnerRefs.current[idx]).filter(Boolean);

    if (
      !stage3D ||
      !monolithTrack ||
      !carrier ||
      beats.length !== MONOLITH_BEATS.length ||
      beatInners.length !== MONOLITH_BEATS.length
    ) {
      return undefined;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lenis = null;
    let tickerCallback = null;

    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.55,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.62,
        touchMultiplier: 1.05
      });

      lenis.on('scroll', ScrollTrigger.update);

      tickerCallback = (time) => {
        lenis.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);
    }

    const mm = gsap.matchMedia();

    const {
      assembly,
      flipShell,
      frontFace,
      scanner,
      hologramLayer,
      holoGrid,
      holoNodes,
      getScanTargets,
      getScanBars,
      getScanDots
    } = stage3D;

    const scanTargets = Array.from(typeof getScanTargets === 'function' ? getScanTargets() : []);
    const scanBars = Array.from(typeof getScanBars === 'function' ? getScanBars() : []);
    const scanDots = Array.from(typeof getScanDots === 'function' ? getScanDots() : []);

    const findByDataset = (elements, attrKey, value) =>
      elements.find((el) => el.dataset[attrKey] === value);

    const scanSections = [
      { key: 'summary', at: 0.233, tint: 'rgba(141, 185, 240, 0.22)' },
      { key: 'metric-1', at: 0.281, tint: 'rgba(141, 185, 240, 0.22)' },
      { key: 'metric-2', at: 0.321, tint: 'rgba(217, 130, 99, 0.22)' },
      { key: 'skills', at: 0.36, tint: 'rgba(141, 185, 240, 0.16)' }
    ].map((section) => ({
      ...section,
      target: findByDataset(scanTargets, 'scanTarget', section.key),
      bar: findByDataset(scanBars, 'scanBar', section.key),
      dot: findByDataset(scanDots, 'scanDot', section.key)
    }));

    const validHoloNodes = Array.isArray(holoNodes) ? holoNodes.filter(Boolean) : [];

    const getDesktopOffsetX = () => {
      const stageWidth = monolithStageRef.current?.clientWidth || window.innerWidth || 1200;
      return Math.min(stageWidth * 0.23, 280);
    };

    const getDesktopMetrics = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isCompact = vw < 1200 || vh < 780;
      const desktopBaseScale = isCompact
        ? Math.min(vw < 1200 ? 0.88 : 0.94, Math.max(0.72, (vh - 150) / 510))
        : 1;
      const desktopY = isCompact ? 24 : 32;
      const stageHeight = monolithStageRef.current?.clientHeight || vh || 800;
      const tabletopY = Math.min(stageHeight * 0.19, 155);
      return { desktopBaseScale, desktopY, tabletopY };
    };

    const getMobileMetrics = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const baseWidth = vw < 640 ? 300 : 340;
      const baseHeight = vw < 640 ? 400 : 445;
      const maxWidthScale = (vw - 28) / (baseWidth * 1.06);
      const heroHeightLimit = Math.max(210, vh - 310);
      const heroScale = Math.min(
        vw < 640 ? 0.8 : 0.92,
        maxWidthScale,
        Math.max(0.56, heroHeightLimit / baseHeight)
      );
      const activeHeightLimit = Math.max(280, vh - 112);
      const activeScale = Math.min(
        vw < 640 ? 0.96 : 1.06,
        maxWidthScale,
        Math.max(0.66, activeHeightLimit / baseHeight)
      );
      const heroY = vw < 640 ? -(vh * 0.13) : -(vh * 0.11);
      const activeY = vh < 640 ? 22 : 28;
      const tabletopY = vh < 640 ? 26 : 32;
      return { heroScale, activeScale, heroY, activeY, tabletopY };
    };

    const buildMonolithTimeline = (isDesktop) => {
      const { desktopBaseScale, desktopY, tabletopY } = getDesktopMetrics();
      const {
        heroScale,
        activeScale,
        heroY,
        activeY,
        tabletopY: mobileTabletopY
      } = getMobileMetrics();
      const initialScale = isDesktop ? desktopBaseScale : heroScale;
      const midScale = isDesktop ? desktopBaseScale : activeScale;

      if (isDesktop) {
        gsap.set(carrier, { x: getDesktopOffsetX(), y: desktopY });
      } else {
        gsap.set(carrier, { x: 0, y: heroY });
      }

      beats.forEach((beatEl, idx) => {
        gsap.set(beatEl, {
          autoAlpha: idx === 0 ? 1 : 0,
          pointerEvents: idx === 0 ? 'auto' : 'none'
        });
      });

      beatInners.forEach((beatInnerEl, idx) => {
        gsap.set(beatInnerEl, {
          y: idx === 0 ? 0 : 16
        });
      });

      gsap.set(assembly, {
        rotateY: isDesktop ? -14 : -10,
        rotateX: isDesktop ? 6 : 5,
        rotateZ: isDesktop ? -1 : 0,
        scale: initialScale,
        transformOrigin: 'center center'
      });

      gsap.set(flipShell, { rotateY: 0, transformOrigin: 'center center' });
      gsap.set(scanner, { autoAlpha: 0, y: 12 });
      if (scanTargets.length > 0) {
        gsap.set(scanTargets, { backgroundColor: 'transparent' });
      }
      if (scanBars.length > 0) {
        gsap.set(scanBars, { scaleY: 0, transformOrigin: 'top center' });
      }
      if (scanDots.length > 0) {
        gsap.set(scanDots, { scale: 0, autoAlpha: 0, transformOrigin: 'center center' });
      }
      gsap.set(hologramLayer, { autoAlpha: 0 });
      if (holoGrid) {
        gsap.set(holoGrid, { autoAlpha: 0, scale: 0.96 });
      }
      if (validHoloNodes.length > 0) {
        gsap.set(validHoloNodes, { autoAlpha: 0, z: 0, scale: 0.88 });
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: monolithTrack,
          start: 'top top',
          end: 'bottom bottom',
          scrub: isDesktop ? 1.45 : 1.15,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          }
        }
      });

      tl.to(beats[0], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.14)
        .to(beatInners[0], { y: -16, ease: 'sine.inOut', duration: 0.06 }, 0.14)
        .to(beats[1], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.075 }, 0.175)
        .to(beatInners[1], { y: 0, ease: 'power2.out', duration: 0.075 }, 0.175);

      if (!isDesktop) {
        tl.to(
          carrier,
          {
            y: activeY,
            ease: 'power2.inOut',
            duration: 0.13
          },
          0.14
        );
      }

      tl.to(
        assembly,
        {
          rotateY: isDesktop ? -4 : -2,
          rotateX: 2,
          rotateZ: 0,
          scale: isDesktop ? desktopBaseScale * 1.07 : midScale * 1.04,
          ease: 'power2.inOut',
          duration: 0.13
        },
        0.14
      )
        .to(scanner, { autoAlpha: 1, duration: 0.025 }, 0.18)
        .fromTo(
          scanner,
          { y: 12 },
          {
            y: () => Math.max(340, (frontFace?.clientHeight || 460) - 22),
            ease: 'none',
            duration: 0.22
          },
          0.18
        )
        .to(scanner, { autoAlpha: 0, duration: 0.025 }, 0.39);

      scanSections.forEach(({ dot, bar, target, at, tint }) => {
        if (dot) {
          tl.to(dot, { scale: 1, autoAlpha: 1, ease: 'back.out(2)', duration: 0.035 }, at);
        }
        if (bar) {
          tl.to(bar, { scaleY: 1, ease: 'power2.out', duration: 0.065 }, at);
        }
        if (target) {
          tl.to(target, { backgroundColor: tint, ease: 'sine.out', duration: 0.05 }, at + 0.005);
        }
      });

      tl.to(beats[1], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.46)
        .to(beatInners[1], { y: -16, ease: 'sine.inOut', duration: 0.06 }, 0.46)
        .to(beats[2], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.08 }, 0.51)
        .to(beatInners[2], { y: 0, ease: 'power2.out', duration: 0.08 }, 0.51)
        .to(
          assembly,
          {
            rotateY: isDesktop ? 12 : 6,
            rotateX: 6,
            rotateZ: 0,
            scale: midScale,
            ease: 'sine.inOut',
            duration: 0.19
          },
          0.46
        )
        .to(
          flipShell,
          {
            rotateY: 180,
            ease: 'power2.inOut',
            duration: 0.21
          },
          0.46
        );

      tl.to(beats[2], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.74)
        .to(beatInners[2], { y: -16, ease: 'sine.inOut', duration: 0.06 }, 0.74)
        .to(beats[3], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.08 }, 0.79)
        .to(beatInners[3], { y: 0, ease: 'power2.out', duration: 0.08 }, 0.79)
        .to(
          carrier,
          {
            x: 0,
            y: isDesktop ? tabletopY : mobileTabletopY,
            ease: 'sine.inOut',
            duration: 0.16
          },
          0.74
        )
        .to(
          assembly,
          {
            rotateX: isDesktop ? 56 : 44,
            rotateY: 0,
            rotateZ: isDesktop ? -6 : -4,
            scale: midScale * (isDesktop ? 0.85 : 0.92),
            ease: 'power2.inOut',
            duration: 0.16
          },
          0.74
        )
        .to(hologramLayer, { autoAlpha: 1, duration: 0.09 }, 0.79);

      if (holoGrid) {
        tl.to(holoGrid, { autoAlpha: 1, scale: 1, ease: 'power2.out', duration: 0.09 }, 0.79);
      }

      const targetZ = isDesktop ? [48, 76, 70, 62] : [28, 46, 40, 34];
      validHoloNodes.forEach((nodeEl, idx) => {
        tl.to(
          nodeEl,
          {
            autoAlpha: 1,
            z: targetZ[idx] ?? 75,
            scale: 1,
            ease: 'power3.out',
            duration: 0.09
          },
          0.81 + idx * 0.025
        );
      });

      tl.to(assembly, { duration: 0.04 }, 0.96);
    };

    const buildConvergingGridDesktop = () => {
      const rows = [
        { triggerEl: row1El, leftEl: card01El, rightEl: card02El },
        { triggerEl: row2El, leftEl: card03El, rightEl: card04El }
      ];

      rows.forEach(({ triggerEl, leftEl, rightEl }) => {
        if (!triggerEl || !leftEl || !rightEl) return;

        const rowTl = gsap.timeline({
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top 90%',
            end: 'center 56%',
            scrub: 1.15,
            invalidateOnRefresh: true
          }
        });

        rowTl
          .fromTo(
            leftEl,
            { x: -120, opacity: 0.12, scale: 0.97 },
            { x: 0, opacity: 1, scale: 1, ease: 'power2.out', duration: 1 },
            0
          )
          .fromTo(
            rightEl,
            { x: 120, opacity: 0.12, scale: 0.97 },
            { x: 0, opacity: 1, scale: 1, ease: 'power2.out', duration: 1 },
            0
          );
      });
    };

    const buildConvergingGridMobile = () => {
      const mobileCards = [
        { el: card01El, offsetX: -36 },
        { el: card02El, offsetX: 36 },
        { el: card03El, offsetX: -36 },
        { el: card04El, offsetX: 36 }
      ];

      mobileCards.forEach(({ el, offsetX }) => {
        if (!el) return;

        gsap.fromTo(
          el,
          { x: offsetX, opacity: 0.15, scale: 1 },
          {
            x: 0,
            opacity: 1,
            scale: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'top 62%',
              scrub: 0.9,
              invalidateOnRefresh: true
            }
          }
        );
      });
    };

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      buildMonolithTimeline(true);
      buildConvergingGridDesktop();
    });

    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      buildMonolithTimeline(false);
      buildConvergingGridMobile();
    });

    mm.add('(prefers-reduced-motion: reduce)', () => {
      const isDesktop = window.innerWidth >= 1024;
      const { desktopBaseScale, desktopY } = getDesktopMetrics();
      const { heroScale, activeScale, heroY, activeY } = getMobileMetrics();

      if (isDesktop) {
        gsap.set(carrier, { x: getDesktopOffsetX(), y: desktopY });
      } else {
        gsap.set(carrier, { x: 0, y: heroY });
      }

      if (surfaceCards.length > 0) {
        gsap.set(surfaceCards, { x: 0, opacity: 1, scale: 1 });
      }

      beats.forEach((beatEl, idx) => {
        gsap.set(beatEl, {
          autoAlpha: idx === 0 ? 1 : 0,
          pointerEvents: idx === 0 ? 'auto' : 'none'
        });
      });

      beatInners.forEach((beatInnerEl) => {
        gsap.set(beatInnerEl, { y: 0 });
      });

      gsap.set(assembly, {
        rotateY: 0,
        rotateX: 0,
        rotateZ: 0,
        scale: isDesktop ? desktopBaseScale : heroScale,
        transformOrigin: 'center center'
      });

      gsap.set(flipShell, { rotateY: 0 });
      gsap.set(scanner, { autoAlpha: 0, y: 12 });
      if (scanTargets.length > 0) {
        gsap.set(scanTargets, { backgroundColor: 'transparent' });
      }
      if (scanBars.length > 0) {
        gsap.set(scanBars, { scaleY: 1, transformOrigin: 'top center' });
      }
      if (scanDots.length > 0) {
        gsap.set(scanDots, { scale: 1, autoAlpha: 1 });
      }
      gsap.set(hologramLayer, { autoAlpha: 0 });

      const reducedTl = gsap.timeline({
        scrollTrigger: {
          trigger: monolithTrack,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          }
        }
      });

      reducedTl.to(beats[0], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.16);

      if (!isDesktop) {
        reducedTl
          .to(carrier, { y: activeY, duration: 0.06 }, 0.16)
          .to(assembly, { scale: activeScale, duration: 0.06 }, 0.16);
      }

      reducedTl
        .to(beats[1], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.06 }, 0.22)
        .to(beats[1], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.44)
        .to(beats[2], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.06 }, 0.5)
        .to(beats[2], { autoAlpha: 0, pointerEvents: 'none', duration: 0.06 }, 0.72)
        .to(beats[3], { autoAlpha: 1, pointerEvents: 'auto', duration: 0.06 }, 0.78)
        .to(assembly, { duration: 0.16 }, 0.84);
    });

    let isCleanedUp = false;
    let refreshFrameId = null;

    ScrollTrigger.refresh();
    refreshFrameId = requestAnimationFrame(() => {
      if (!isCleanedUp) {
        ScrollTrigger.refresh();
      }
    });

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready
        .then(() => {
          if (!isCleanedUp) {
            ScrollTrigger.refresh();
          }
        })
        .catch(() => {});
    }

    return () => {
      isCleanedUp = true;
      if (refreshFrameId !== null) {
        cancelAnimationFrame(refreshFrameId);
      }
      mm.revert();
      const ownTriggers = new Set(
        [monolithTrack, monolithStage, row1El, row2El, ...surfaceCards].filter(Boolean)
      );
      ScrollTrigger.getAll().forEach((t) => {
        if (ownTriggers.has(t.trigger)) {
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

  return (
    <MarketingLayout>
      {mountHeroScene && (
        <Suspense fallback={null}>
          <HeroScene3D scrollProgressRef={scrollProgressRef} />
        </Suspense>
      )}

      <section ref={monolithTrackRef} aria-label="Digital Twin 3D transformation showcase" className="relative z-10 h-[370vh] lg:h-[450vh]">
        <div
          ref={monolithStageRef}
          className="sticky top-0 h-[100dvh] w-full overflow-hidden flex items-center justify-center"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full h-full relative flex items-center justify-center">
            <div
              ref={carrierRef}
              className="will-change-transform z-10 flex justify-center items-center pointer-events-auto"
            >
              <HomeTransformStage3D ref={stage3DRef} />
            </div>

            {MONOLITH_BEATS.map((beat, idx) => {
              const CalloutIcon = beat.calloutIcon;
              const badgeClasses =
                beat.badgeVariant === 'peach'
                  ? 'bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30'
                  : 'bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30';

              const isTabletopTop = Boolean(beat.isTabletopTop && !shouldReduceMotion);
              const desktopPositionClass = isTabletopTop
                ? 'lg:top-[92px] lg:bottom-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-full lg:max-w-[680px] z-30'
                : 'lg:inset-y-0 lg:h-full lg:left-10 xl:left-16 lg:translate-x-0 lg:w-[42%] lg:max-w-[460px] lg:flex lg:flex-row lg:items-center lg:pt-16 z-20';
              const mobileVisibilityClass = beat.isHero
                ? ''
                : isTabletopTop
                  ? 'hidden lg:block'
                  : 'hidden lg:flex';

              const badgeAlignClass = isTabletopTop ? 'mx-auto' : 'mx-auto lg:mx-0';
              const copyAlignClass = isTabletopTop ? 'mx-auto max-w-xl' : 'mx-auto lg:mx-0 max-w-md';
              const innerAlignClass = isTabletopTop ? 'lg:text-center' : 'lg:text-left';

              return (
                <div
                  key={beat.id}
                  ref={(el) => {
                    beatRefs.current[idx] = el;
                  }}
                  className={`${mobileVisibilityClass} absolute w-[92%] sm:w-[86%] bottom-4 sm:bottom-8 left-1/2 -translate-x-1/2 ${desktopPositionClass} ${
                    idx === 0 ? 'pointer-events-auto' : 'pointer-events-none opacity-0'
                  }`}
                >
                  <div
                    ref={(el) => {
                      beatInnerRefs.current[idx] = el;
                    }}
                    className={`w-full flex flex-col justify-center text-center ${innerAlignClass} rounded-2xl p-3.5 sm:p-5 lg:p-0 bg-white dark:bg-[#131724] lg:bg-transparent dark:lg:bg-transparent border border-[#E2E5F0] dark:border-[#23293D] lg:border-0 will-change-transform`}
                  >
                    <div
                      className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-bold tracking-wider uppercase ${badgeClasses} mb-2 sm:mb-4 w-fit ${badgeAlignClass}`}
                    >
                      <span>{beat.badge}</span>
                    </div>

                    {beat.isHero ? (
                      <h1 className="text-[22px] min-[390px]:text-2xl sm:text-4xl lg:text-5xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-[1.12]">
                        {beat.title}
                      </h1>
                    ) : (
                      <h2 className="text-lg min-[390px]:text-xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                        {beat.title}
                      </h2>
                    )}

                    <p className={`font-sans text-xs min-[390px]:text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-1.5 sm:mt-4 ${copyAlignClass}`}>
                      {beat.body}
                    </p>

                    {beat.hasHeroCtas && (
                      <>
                        <div className="grid grid-cols-2 sm:flex sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4 mt-3.5 sm:mt-6 lg:mt-7 w-full sm:w-auto justify-center lg:justify-start">
                          <Link
                            to="/studio"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2.5 sm:py-3.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-[11px] sm:text-sm rounded-xl transition-all active:scale-[0.98] shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                          >
                            <span className="sm:hidden truncate">Launch Studio</span>
                            <span className="hidden sm:inline">Launch Ingestion Studio</span>
                            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                          <Link
                            to="/how-it-works"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2.5 sm:py-3.5 bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] font-sans font-semibold text-[11px] sm:text-sm rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            <span className="sm:hidden truncate">Architecture</span>
                            <span className="hidden sm:inline">Explore Architecture</span>
                          </Link>
                        </div>

                        <div className="mt-2.5 sm:mt-6 lg:mt-8 flex items-center justify-center lg:justify-start gap-2 text-[10px] sm:text-xs text-[#6E748F] dark:text-[#7A819E] font-mono tracking-wider uppercase select-none">
                          <ChevronDown
                            className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Scroll to watch the transformation</span>
                        </div>
                      </>
                    )}

                    {beat.calloutText && (
                      <div className="mt-3 sm:mt-5 flex items-start gap-2.5 sm:gap-3 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-2.5 sm:p-3 max-w-md mx-auto lg:mx-0 text-left shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                        {CalloutIcon && (
                          <CalloutIcon
                            className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0 mt-0.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <p className="font-sans text-[11px] sm:text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-snug sm:leading-relaxed">
                          <strong className="text-[#111322] dark:text-[#F4F6FB] font-semibold">
                            {beat.calloutLabel}
                          </strong>{' '}
                          {beat.calloutText}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-label="Platform architecture"
        className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] py-20 lg:py-28 overflow-x-clip transition-colors duration-200"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 mb-3">
              <span>THE PLATFORM ARCHITECTURE</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              Four Surfaces. One Grounded Identity.
            </h2>
          </div>

          <div className="space-y-6 lg:space-y-8 mt-10 lg:mt-12">
            <div ref={row1Ref} className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
              <article
                ref={card01Ref}
                className="w-full h-full will-change-transform rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                      01 &middot; INGESTION STUDIO
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#6E748F] dark:text-[#7A819E]">
                      PDF &middot; 5 MB LIMIT
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    Upload PDF. Calibrate Your Voice.
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Strict 5 MB PDF upload, structured schema extraction, and 4 selectable speaking tones &mdash; Professional, Direct &amp; Technical, Confident &amp; Executive, or Friendly &amp; Conversational.
                  </p>
                </div>

                <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] font-mono text-[11px] font-medium text-[#111322] dark:text-[#F4F6FB]">
                      <UploadCloud className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                      <span>resume_2026.pdf &middot; 1.4 MB</span>
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[#8C3F24] dark:text-[#F5B69E]">
                      VOICE CALIBRATION
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {GALLERY_TONES.map((tone) => (
                      <span
                        key={tone.label}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-sans font-medium border ${
                          tone.active
                            ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                            : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D]'
                        }`}
                      >
                        {tone.label}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D]">
                    {INGESTION_PIPELINE.map((stageLabel, stageIdx) => (
                      <div key={stageLabel} className="space-y-1">
                        <div className="h-1 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0]" />
                        <span className="block font-mono text-[10px] font-medium text-[#4E536B] dark:text-[#A3A9C2] truncate">
                          0{stageIdx + 1} {stageLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>

              <article
                ref={card02Ref}
                className="w-full h-full will-change-transform rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30">
                      02 &middot; PUBLIC RECRUITER CHAT
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#6E748F] dark:text-[#7A819E]">
                      NO LOGIN REQUIRED
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    24/7 Interviews on <span className="font-mono text-lg sm:text-xl text-[#2D295E] dark:text-[#8DB9F0]">/twin/:slug</span>.
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Zero-login public recruiter Q&amp;A, dynamic suggested inquiries tailored directly to the resume, and a focus-trapped Verified Credentials slide-over drawer.
                  </p>
                </div>

                <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4 space-y-3">
                  <div className="space-y-2">
                    <div className="rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] px-3 py-2 text-xs font-sans text-[#4E536B] dark:text-[#A3A9C2]">
                      &ldquo;How did you handle multi-tenant API scaling?&rdquo;
                    </div>
                    <div className="rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] px-3 py-2 text-xs font-sans font-medium">
                      &ldquo;Indexed MySQL hot paths and isolated worker queues, cutting p95 latency by 64%.&rdquo;
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D]">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[10px] font-sans text-[#4E536B] dark:text-[#A3A9C2]">
                        System Design Depth
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[10px] font-sans text-[#4E536B] dark:text-[#A3A9C2]">
                        Leadership Scope
                      </span>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30 font-mono text-[10px] font-semibold">
                      Verified Credentials
                    </span>
                  </div>
                </div>
              </article>
            </div>

            <div ref={row2Ref} className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
              <article
                ref={card03Ref}
                className="w-full h-full will-change-transform rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                      03 &middot; RECRUITER ACCESS PASS
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#6E748F] dark:text-[#7A819E]">
                      PRINT &amp; DIGITAL PASS
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    One Link. One Scannable QR Pass.
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    One-click <span className="font-mono text-[#111322] dark:text-[#F4F6FB]">/twin/your-name</span> URL copy paired with a downloadable high-contrast QR PNG pass for portfolios, resumes, and interview decks.
                  </p>
                </div>

                <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="px-3 py-2 rounded-lg bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] font-mono text-xs font-medium text-[#111322] dark:text-[#F4F6FB] truncate">
                      /twin/manav-patel
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] font-sans text-[11px] font-semibold">
                        <QrCode className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Download QR PNG</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E]">
                        High-Contrast 184px Canvas
                      </span>
                    </div>
                  </div>

                  <div className="w-20 h-20 rounded-xl bg-white border border-[#E2E5F0] p-2 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 36 36" shapeRendering="crispEdges" aria-hidden="true" className="w-full h-full">
                      <rect x="2" y="2" width="10" height="10" fill="none" stroke="#111322" strokeWidth="2" />
                      <rect x="5" y="5" width="4" height="4" fill="#111322" />
                      <rect x="24" y="2" width="10" height="10" fill="none" stroke="#111322" strokeWidth="2" />
                      <rect x="27" y="5" width="4" height="4" fill="#111322" />
                      <rect x="2" y="24" width="10" height="10" fill="none" stroke="#111322" strokeWidth="2" />
                      <rect x="5" y="27" width="4" height="4" fill="#111322" />
                      <rect x="16" y="3" width="3" height="3" fill="#111322" />
                      <rect x="16" y="9" width="3" height="3" fill="#111322" />
                      <rect x="4" y="16" width="3" height="3" fill="#111322" />
                      <rect x="10" y="16" width="4" height="3" fill="#111322" />
                      <rect x="16" y="15" width="4" height="4" fill="#111322" />
                      <rect x="22" y="16" width="3" height="3" fill="#111322" />
                      <rect x="28" y="16" width="5" height="3" fill="#111322" />
                      <rect x="16" y="22" width="3" height="4" fill="#111322" />
                      <rect x="22" y="22" width="4" height="4" fill="#111322" />
                      <rect x="29" y="23" width="4" height="4" fill="#111322" />
                      <rect x="16" y="29" width="4" height="4" fill="#111322" />
                      <rect x="24" y="29" width="3" height="4" fill="#111322" />
                      <rect x="30" y="30" width="3" height="3" fill="#111322" />
                    </svg>
                  </div>
                </div>
              </article>

              <article
                ref={card04Ref}
                className="w-full h-full will-change-transform rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30">
                      04 &middot; COMMAND CENTER &amp; A4 STUDIO
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#6E748F] dark:text-[#7A819E]">
                      SYNCED ARCHIVE
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    Track Inquiries. Export Clean A4 PDF.
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Synchronized Recruiter Feed inside an OTP-verified workspace, multi-resume archive with one-click Active Twin switching, and Live A4 Resume Builder with Classic &amp; Modern templates.
                  </p>
                </div>

                <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30">
                      ACTIVE TWIN
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] tabular-nums">
                      24 Inquiries &middot; 3 Stored Twins
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D]">
                    <div className="inline-flex items-center p-1 rounded-lg bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[11px] font-sans font-semibold">
                      <span className="px-2.5 py-1 rounded-md text-[#6E748F] dark:text-[#7A819E]">Classic</span>
                      <span className="px-2.5 py-1 rounded-md bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17]">Modern</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {A4_ACCENT_SWATCHES.map((swatchHex, swatchIdx) => (
                        <span
                          key={swatchHex}
                          aria-hidden="true"
                          style={{ backgroundColor: swatchHex }}
                          className={`w-5 h-5 rounded-full ${
                            swatchIdx === 0
                              ? 'ring-2 ring-offset-2 ring-[#2D295E] dark:ring-[#8DB9F0] ring-offset-[#EEF0F8] dark:ring-offset-[#1B2032]'
                              : 'border border-black/15 dark:border-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="Real-world hiring context"
        className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors duration-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C3F24] dark:text-[#F5B69E]">
                01 / REAL-WORLD HIRING CONTEXT
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                Built for the 90 seconds a hiring manager actually has.
              </h2>
              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                Recruiters rarely have time to decode dense bullet lists across dozens of tabs. Share a single verified link or scannable QR pass so hiring teams can inspect your real architecture decisions, project impact, and technical depth on their own schedule.
              </p>

              <dl className="pt-1 border-t border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    ACCESS MODEL
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Zero-login public link (/twin/:slug) &amp; QR pass
                  </dd>
                </div>
                <div className="py-3.5 pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    RESPONSE DISCIPLINE
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Strictly cited from your uploaded 5 MB PDF
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7">
              <figure className="rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#131724] shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]">
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#EEF0F8] dark:bg-[#131724]">
                  <img
                    src="/images/home-hiring-context.png"
                    width={1600}
                    height={900}
                    loading="lazy"
                    decoding="async"
                    alt="Minimalist sunlit desk with a laptop showing a clean recruiter review interface beside a printed resume and access card"
                    className="w-full h-full object-cover dark:brightness-[0.88] dark:contrast-[1.06]"
                  />
                </div>
                <figcaption className="px-4 py-3 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                  <span>FIG 01 &mdash; ZERO-LOGIN RECRUITER REVIEW</span>
                  <span>/TWIN/:SLUG</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      <div className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
          <section className="overflow-x-clip">
            <motion.div
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="text-center max-w-2xl mx-auto"
            >
              <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold tracking-wider bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] border border-[#E2E5F0] dark:border-[#23293D] mb-4">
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
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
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
                    {COMPARISON_LEFT_FRICTION.map((text, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <X className="w-4 h-4 shrink-0 mt-0.5 text-[#6E748F] dark:text-[#7A819E]" strokeWidth={1.75} aria-hidden="true" />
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
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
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
                    <span className="text-[10px] font-mono font-bold tracking-wider px-2.5 py-1 rounded-full bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30 shrink-0">
                      RECOMMENDED
                    </span>
                  </div>

                  <ul className="mt-6 space-y-4">
                    {COMPARISON_RIGHT_ADVANTAGE.map((text, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={2} aria-hidden="true" />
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
        </div>
      </div>

      <section
        aria-label="Print and digital parity"
        className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors duration-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <figure className="rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#131724] shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F8] dark:bg-[#131724]">
                  <img
                    src="/images/home-print-craft.png"
                    width={1200}
                    height={900}
                    loading="lazy"
                    decoding="async"
                    alt="Overhead studio view of layered heavyweight cotton A4 sheets with subtle grid margins beside a deep indigo folder and matte black technical pen"
                    className="w-full h-full object-cover dark:brightness-[0.88] dark:contrast-[1.06]"
                  />
                </div>
                <figcaption className="px-4 py-3 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                  <span>FIG 02 &mdash; LIVE A4 PRINT DISCIPLINE</span>
                  <span>CLASSIC &amp; MODERN TEMPLATES</span>
                </figcaption>
              </figure>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C3F24] dark:text-[#F5B69E]">
                02 / PRINT &amp; DIGITAL PARITY
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
                Interactive online. Uncompromising on A4 paper.
              </h2>
              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                Traditional ATS pipelines still demand a clean PDF. Edit your executive summary, highlights, and accent palette once, and export print-calibrated A4 sheets that stay in complete sync with your live Digital Twin.
              </p>

              <dl className="pt-1 border-t border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    TYPOGRAPHIC TEMPLATES
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Classic executive &amp; Modern split A4 layouts
                  </dd>
                </div>
                <div className="py-3.5 pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    LIVE SYNC
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Edits update both printable PDF and live twin
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <div className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <motion.section
            aria-label="Get started with Digital Twin"
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#2D295E] dark:border-[#23293D] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-[0_20px_44px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]"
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
          </motion.section>
        </div>
      </div>
    </MarketingLayout>
  );
}
