import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Cpu, FileCheck2, Layers, TrendingUp } from 'lucide-react';
import gsap from 'gsap';
import BrandLogo from './BrandLogo';

const FRONT_SKILLS = ['Node.js', 'React.js', 'MySQL', 'MongoDB', 'REST APIs', 'JWT Auth'];

const FRONT_METRICS = [
  {
    id: 'metric-1',
    fillClass: 'bg-[#2D295E] dark:bg-[#8DB9F0]',
    text: 'Reduced MySQL API p95 latency by 64% across multi-tenant REST endpoints.'
  },
  {
    id: 'metric-2',
    fillClass: 'bg-[#D98263] dark:bg-[#F5B69E]',
    text: 'Shipped role-based access control & JWT auth serving 4 distinct portals.'
  }
];

const HOLO_NODES = [
  {
    id: 'holoNode1',
    positionClass: 'top-[40%] left-1/2 -translate-x-1/2 z-30',
    title: '3D Skill Graph',
    subtitle: '36 Nodes · 9 Domains',
    accent: 'peach',
    stemHeight: 'h-7',
    isFocal: true
  },
  {
    id: 'holoNode2',
    positionClass: 'top-[8%] left-2.5 sm:left-4 z-20',
    title: 'Node.js & REST APIs',
    subtitle: 'Backend Core',
    icon: Cpu,
    accent: 'indigo',
    stemHeight: 'h-6'
  },
  {
    id: 'holoNode3',
    positionClass: 'top-[14%] right-2.5 sm:right-4 z-20',
    title: '64% Latency Cut',
    subtitle: 'STAR Proof',
    icon: TrendingUp,
    accent: 'peach',
    stemHeight: 'h-6'
  },
  {
    id: 'holoNode4',
    positionClass: 'bottom-[10%] right-2.5 sm:right-4 z-20',
    title: 'React.js & UI Systems',
    subtitle: 'Frontend',
    icon: Layers,
    accent: 'indigo',
    stemHeight: 'h-6'
  }
];

const HomeTransformStage3D = forwardRef(function HomeTransformStage3D(props, ref) {
  const tiltRef = useRef(null);
  const assemblyRef = useRef(null);
  const flipShellRef = useRef(null);
  const depthPlateRef = useRef(null);
  const frontFaceRef = useRef(null);
  const backFaceRef = useRef(null);
  const scannerRef = useRef(null);
  const hologramLayerRef = useRef(null);
  const holoGridRef = useRef(null);
  const holoNodeRefs = useRef([]);

  useImperativeHandle(ref, () => ({
    assembly: assemblyRef.current,
    flipShell: flipShellRef.current,
    depthPlate: depthPlateRef.current,
    frontFace: frontFaceRef.current,
    backFace: backFaceRef.current,
    scanner: scannerRef.current,
    hologramLayer: hologramLayerRef.current,
    holoGrid: holoGridRef.current,
    holoNodes: HOLO_NODES.map((_, idx) => holoNodeRefs.current[idx] ?? null),
    getScanTargets: () => assemblyRef.current?.querySelectorAll('[data-scan-target]') ?? [],
    getScanBars: () => frontFaceRef.current?.querySelectorAll('[data-scan-bar]') ?? [],
    getScanDots: () => frontFaceRef.current?.querySelectorAll('[data-scan-dot]') ?? []
  }));

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || window.innerWidth < 1024) return undefined;

    const tiltEl = tiltRef.current;
    if (!tiltEl) return undefined;

    const setRotateX = gsap.quickTo(tiltEl, 'rotateX', { duration: 0.85, ease: 'power3.out' });
    const setRotateY = gsap.quickTo(tiltEl, 'rotateY', { duration: 0.85, ease: 'power3.out' });

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const { innerWidth, innerHeight } = window;
      const nx = (e.clientX / innerWidth) * 2 - 1;
      const ny = (e.clientY / innerHeight) * 2 - 1;
      setRotateY(nx * 5);
      setRotateX(-ny * 4);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  return (
    <div
      className="relative flex items-center justify-center w-full select-none"
      style={{ perspective: '1800px' }}
    >
      <div
        ref={tiltRef}
        className="relative will-change-transform"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          ref={assemblyRef}
          className="relative w-[300px] sm:w-[340px] lg:w-[380px] h-[400px] sm:h-[445px] lg:h-[490px] will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div
            ref={depthPlateRef}
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#CFD4E6] dark:border-[#323A54] shadow-lg dark:shadow-black/55 pointer-events-none will-change-transform"
            style={{ transform: 'translateZ(-10px)' }}
          />

          <div
            ref={flipShellRef}
            className="absolute inset-0 will-change-transform"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <div
              ref={frontFaceRef}
              className="absolute inset-0 rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-4 sm:p-5 lg:p-6 shadow-[0_24px_60px_-20px_rgba(17,19,34,0.18)] dark:shadow-[0_28px_70px_-20px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col justify-between"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'translateZ(1px)'
              }}
            >
              <div
                ref={scannerRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-0 opacity-0 will-change-transform z-20"
              >
                <div
                  className="absolute inset-x-0 -top-10 h-10 pointer-events-none dark:hidden"
                  style={{ background: 'linear-gradient(to top, rgba(45, 41, 94, 0.12), transparent)' }}
                />
                <div
                  className="hidden dark:block absolute inset-x-0 -top-10 h-10 pointer-events-none"
                  style={{ background: 'linear-gradient(to top, rgba(141, 185, 240, 0.16), transparent)' }}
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
              </div>

              <div className="space-y-3 sm:space-y-3.5">
                <div className="pb-2.5 border-b border-[#E2E5F0] dark:border-[#23293D]">
                  <span className="block font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                    VERIFIED RESUME &middot; PDF 5 MB
                  </span>
                  <h3 className="font-display font-bold tracking-tight text-lg sm:text-xl text-[#111322] dark:text-[#F4F6FB] leading-tight mt-1">
                    Manav Patel
                  </h3>
                  <p className="text-[11px] sm:text-xs font-sans font-semibold text-[#8C3F24] dark:text-[#F5B69E] mt-0.5">
                    Backend &amp; Full-Stack Engineer
                  </p>
                  <div className="h-[1px] w-full bg-[#2D295E]/25 dark:bg-[#8DB9F0]/30 mt-2.5" />
                </div>

                <div>
                  <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-1">
                    Executive Summary
                  </span>
                  <div className="flex items-stretch gap-2">
                    <div aria-hidden="true" className="w-[7px] shrink-0 flex flex-col items-center py-0.5">
                      <span
                        data-scan-dot="summary"
                        className="w-[5px] h-[5px] rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] shrink-0 mb-0.5"
                      />
                      <div className="relative w-[2.5px] flex-1 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] overflow-hidden">
                        <div
                          data-scan-bar="summary"
                          className="absolute inset-0 bg-[#2D295E] dark:bg-[#8DB9F0] rounded-full origin-top"
                        />
                      </div>
                    </div>
                    <p
                      data-scan-target="summary"
                      className="flex-1 min-w-0 text-[11px] sm:text-xs font-sans text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed rounded-lg px-1.5 py-1 transition-colors duration-300"
                    >
                      Node.js, Express, MySQL &amp; React systems engineered for high-throughput production APIs.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                    Verified Impact
                  </span>

                  {FRONT_METRICS.map((item) => (
                    <div key={item.id} className="flex items-stretch gap-2">
                      <div aria-hidden="true" className="w-[7px] shrink-0 flex flex-col items-center py-0.5">
                        <span
                          data-scan-dot={item.id}
                          className={`w-[5px] h-[5px] rounded-full ${item.fillClass} shrink-0 mb-0.5`}
                        />
                        <div className="relative w-[2.5px] flex-1 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] overflow-hidden">
                          <div
                            data-scan-bar={item.id}
                            className={`absolute inset-0 ${item.fillClass} rounded-full origin-top`}
                          />
                        </div>
                      </div>
                      <p
                        data-scan-target={item.id}
                        className="flex-1 min-w-0 text-[11px] sm:text-xs font-sans font-medium text-[#111322] dark:text-[#F4F6FB] leading-snug rounded-lg px-1.5 py-1 transition-colors duration-300"
                      >
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#E2E5F0] dark:border-[#23293D]">
                <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-1.5">
                  Core Competencies
                </span>
                <div className="flex items-stretch gap-2">
                  <div aria-hidden="true" className="w-[7px] shrink-0 flex flex-col items-center py-0.5">
                    <span
                      data-scan-dot="skills"
                      className="w-[5px] h-[5px] rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] shrink-0 mb-0.5"
                    />
                    <div className="relative w-[2.5px] flex-1 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] overflow-hidden">
                      <div
                        data-scan-bar="skills"
                        className="absolute inset-0 bg-[#2D295E] dark:bg-[#8DB9F0] rounded-full origin-top"
                      />
                    </div>
                  </div>
                  <div
                    data-scan-target="skills"
                    className="flex-1 min-w-0 flex flex-wrap gap-1 sm:gap-1.5 rounded-xl p-1 transition-colors duration-300"
                  >
                    {FRONT_SKILLS.map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] font-mono text-[9px] sm:text-[10px] font-medium text-[#111322] dark:text-[#F4F6FB]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div
              ref={backFaceRef}
              className="absolute inset-0 rounded-2xl bg-[#2D295E] text-white border border-[#201C47] dark:bg-[#131724] dark:text-[#F4F6FB] dark:border-[#8DB9F0]/40 p-4 sm:p-5 lg:p-6 shadow-[0_24px_60px_-20px_rgba(17,19,34,0.22)] dark:shadow-[0_28px_70px_-20px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col justify-between"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(1px)'
              }}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/15 dark:border-[#23293D]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandLogo className="w-7 h-7" />
                  <div className="min-w-0">
                    <span className="block font-display font-bold text-sm sm:text-base tracking-tight leading-tight">
                      Digital Twin
                    </span>
                    <span className="block font-mono text-[9px] sm:text-[10px] text-[#8DB9F0] truncate">
                      /twin/manav-patel
                    </span>
                  </div>
                </div>

                <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 shrink-0">
                  LIVE PROXY
                </span>
              </div>

              <div className="space-y-3 my-auto py-2">
                <div className="rounded-xl bg-[#201C47] dark:bg-[#1B2032] border border-white/15 dark:border-[#23293D] p-3">
                  <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#8DB9F0] dark:text-[#7A819E] mb-1">
                    VISITOR ASKED
                  </span>
                  <p className="font-sans text-[11px] sm:text-xs text-white/95 dark:text-[#F4F6FB] leading-snug">
                    &ldquo;How did you handle API latency at scale?&rdquo;
                  </p>
                </div>

                <div className="rounded-xl bg-white text-[#111322] border border-[#CFD4E6] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#A3C7F4] p-3">
                  <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#2D295E] mb-1">
                    STAR-GROUNDED REPLY
                  </span>
                  <p className="font-sans text-[11px] sm:text-xs font-medium leading-relaxed">
                    &ldquo;Indexed composite MySQL queries and refactored endpoint pagination, cutting p95 response times by 64%.&rdquo;
                  </p>
                </div>

                <div className="rounded-xl bg-[#201C47] dark:bg-[#1B2032] border border-white/10 dark:border-[#23293D] px-3 py-2 flex items-center gap-2">
                  <FileCheck2 className="w-3.5 h-3.5 text-[#F5B69E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="font-mono text-[9px] sm:text-[10px] font-medium text-[#E2E5F0] dark:text-[#A3A9C2] truncate">
                    100% PDF Grounded &middot; Zero Fabrication
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/15 dark:border-[#23293D] flex items-center justify-between gap-2 font-mono text-[9px] sm:text-[10px]">
                <span className="text-[#E2E5F0] dark:text-[#A3A9C2] truncate">
                  Tone: Direct &amp; Technical
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#8DB9F0] font-semibold shrink-0">
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#F5B69E]" />
                  <span>24/7 Active</span>
                </span>
              </div>
            </div>
          </div>

          <div
            ref={hologramLayerRef}
            aria-hidden="true"
            className="absolute inset-0 opacity-0 invisible pointer-events-none will-change-transform z-30"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <div
              ref={holoGridRef}
              className="absolute inset-3 sm:inset-4 rounded-xl bg-white/95 dark:bg-[#131724]/95 border border-[#CFD4E6] dark:border-[#323A54] shadow-lg dark:shadow-black/50 pointer-events-none will-change-transform"
              style={{ transform: 'translateZ(18px)' }}
            >
              <svg viewBox="0 0 260 340" aria-hidden="true" className="w-full h-full">
                <rect
                  x="12"
                  y="12"
                  width="236"
                  height="316"
                  rx="8"
                  fill="none"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  className="stroke-[#E2E5F0] dark:stroke-[#23293D]"
                />
                <line x1="130" y1="12" x2="130" y2="328" strokeWidth="0.75" className="stroke-[#E2E5F0] dark:stroke-[#23293D]" />
                <line x1="12" y1="170" x2="248" y2="170" strokeWidth="0.75" className="stroke-[#E2E5F0] dark:stroke-[#23293D]" />
                <line x1="68" y1="84" x2="130" y2="170" strokeWidth="1.4" className="stroke-[#2D295E] dark:stroke-[#8DB9F0]" />
                <line x1="196" y1="106" x2="130" y2="170" strokeWidth="1.4" className="stroke-[#2D295E] dark:stroke-[#8DB9F0]" />
                <line x1="190" y1="252" x2="130" y2="170" strokeWidth="1.4" className="stroke-[#2D295E] dark:stroke-[#8DB9F0]" />
                <line x1="68" y1="84" x2="196" y2="106" strokeWidth="1" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                <line x1="196" y1="106" x2="190" y2="252" strokeWidth="1" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                <line x1="68" y1="84" x2="190" y2="252" strokeWidth="0.9" strokeDasharray="3 3" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                <circle cx="68" cy="84" r="4" className="fill-[#2D295E] dark:fill-[#8DB9F0]" />
                <circle cx="196" cy="106" r="4" className="fill-[#2D295E] dark:fill-[#8DB9F0]" />
                <circle cx="190" cy="252" r="4" className="fill-[#2D295E] dark:fill-[#8DB9F0]" />
                <circle cx="130" cy="170" r="18" fill="none" strokeWidth="1.2" className="stroke-[#D98263]/45 dark:stroke-[#F5B69E]/45" />
                <circle cx="130" cy="170" r="6" className="fill-[#D98263] dark:fill-[#F5B69E]" />
              </svg>
            </div>

            {HOLO_NODES.map((node, idx) => {
              const Icon = node.icon;
              const isPeach = node.accent === 'peach';
              const cardBorderClass = node.isFocal
                ? 'border-[#CFD4E6] dark:border-[#8DB9F0]/45 px-3 py-2'
                : isPeach
                  ? 'border-[#F5B69E] dark:border-[#F5B69E]/40 px-2.5 py-1.5'
                  : 'border-[#E2E5F0] dark:border-[#323A54] px-2.5 py-1.5';
              const subtitleClass = isPeach
                ? 'font-semibold text-[#8C3F24] dark:text-[#F5B69E]'
                : 'text-[#6E748F] dark:text-[#7A819E]';
              const stemColorClass = isPeach
                ? 'bg-[#D98263]/75 dark:bg-[#F5B69E]/75'
                : 'bg-[#2D295E]/60 dark:bg-[#8DB9F0]/60';
              const pinColorClass = isPeach
                ? 'bg-[#D98263] dark:bg-[#F5B69E]'
                : 'bg-[#2D295E] dark:bg-[#8DB9F0]';

              return (
                <div
                  key={node.id}
                  ref={(el) => {
                    holoNodeRefs.current[idx] = el;
                  }}
                  className={`absolute ${node.positionClass} will-change-transform`}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  <div
                    className="flex flex-col items-center"
                    style={{ transform: 'rotateX(-48deg)', transformOrigin: 'bottom center' }}
                  >
                    <div
                      className={`bg-white dark:bg-[#131724] border ${cardBorderClass} rounded-xl shadow-lg dark:shadow-black/50 whitespace-nowrap`}
                    >
                      <div className="flex items-center gap-1.5">
                        {Icon ? (
                          <Icon
                            className={`w-3 h-3 shrink-0 ${
                              isPeach ? 'text-[#8C3F24] dark:text-[#F5B69E]' : 'text-[#2D295E] dark:text-[#8DB9F0]'
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-[#D98263] dark:bg-[#F5B69E] shrink-0" />
                        )}
                        <span
                          className={`font-display font-bold text-[#111322] dark:text-[#F4F6FB] ${
                            node.isFocal ? 'text-xs' : 'text-[11px]'
                          }`}
                        >
                          {node.title}
                        </span>
                      </div>
                      <span className={`block font-mono text-[9px] ${subtitleClass} mt-0.5`}>
                        {node.subtitle}
                      </span>
                    </div>
                    <div className={`w-[1px] ${node.stemHeight} ${stemColorClass}`} />
                    <span className={`w-1.5 h-1.5 rounded-full ${pinColorClass}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});

export default HomeTransformStage3D;
