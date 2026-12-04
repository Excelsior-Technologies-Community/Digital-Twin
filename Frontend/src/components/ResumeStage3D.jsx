import React, { forwardRef, useRef, useImperativeHandle, useEffect } from 'react';
import { ArrowUpRight, Layers, CheckCircle2 } from 'lucide-react';
import gsap from 'gsap';

const ResumeStage3D = forwardRef(function ResumeStage3D(props, ref) {
  const containerRef = useRef(null);
  const tiltRef = useRef(null);
  const resumeAssemblyRef = useRef(null);
  const scannerRef = useRef(null);
  const glareRef = useRef(null);
  const card1Ref = useRef(null);
  const card2Ref = useRef(null);
  const card3Ref = useRef(null);
  const card4Ref = useRef(null);

  useImperativeHandle(ref, () => ({
    container: containerRef.current,
    tilt: tiltRef.current,
    assembly: resumeAssemblyRef.current,
    scanner: scannerRef.current,
    glare: glareRef.current,
    card1: card1Ref.current,
    card2: card2Ref.current,
    card3: card3Ref.current,
    card4: card4Ref.current
  }));

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || window.innerWidth < 1024) return;

    const tiltEl = tiltRef.current;
    if (!tiltEl) return;

    const setRotateX = gsap.quickTo(tiltEl, 'rotateX', { duration: 0.6, ease: 'power2.out' });
    const setRotateY = gsap.quickTo(tiltEl, 'rotateY', { duration: 0.6, ease: 'power2.out' });

    const handlePointerMove = (e) => {
      const { innerWidth, innerHeight } = window;
      const nx = (e.clientX / innerWidth) * 2 - 1;
      const ny = (e.clientY / innerHeight) * 2 - 1;
      setRotateY(nx * 5.5);
      setRotateX(-ny * 4.5);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  const skills = [
    'React 19',
    'Node.js',
    'TypeScript',
    'MySQL',
    'Three.js',
    'Gemini AI',
    'Docker',
    'System Design'
  ];

  return (
    <div
      ref={containerRef}
      className="relative flex items-center justify-center w-full select-none"
      style={{ perspective: '1800px' }}
    >
      <div
        ref={tiltRef}
        className="relative will-change-transform"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          ref={resumeAssemblyRef}
          className="relative w-[260px] min-[400px]:w-[285px] sm:w-[325px] lg:w-[380px] xl:w-[410px] aspect-[1/1.38] will-change-transform"
          style={{
            transformStyle: 'preserve-3d',
            transform: 'rotateY(-16deg) rotateX(7deg) rotateZ(-1.5deg)'
          }}
        >
          <div
            className="absolute inset-0 rounded-2xl bg-[#E5E8F5] dark:bg-[#0B0E17] border border-[#E2E5F0] dark:border-[#23293D] shadow-md dark:shadow-black/50 pointer-events-none"
            style={{ transform: 'translateZ(-32px)' }}
          />

          <div
            className="absolute inset-0 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] shadow-lg dark:shadow-black/55 pointer-events-none"
            style={{ transform: 'translateZ(-16px)' }}
          />

          <div
            className="relative w-full h-full rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 sm:p-5 lg:p-6 shadow-xl dark:shadow-black/60 flex flex-col justify-between overflow-hidden"
            style={{ transform: 'translateZ(0px)', transformStyle: 'preserve-3d' }}
          >
            <div
              ref={glareRef}
              className="pointer-events-none absolute inset-0 rounded-2xl bg-white/[0.03] dark:bg-white/[0.02] opacity-0 z-20"
            />

            <div
              ref={scannerRef}
              className="pointer-events-none absolute inset-x-0 top-0 will-change-transform opacity-0 z-30"
              style={{ transform: 'translateY(0%)' }}
            >
              <div className="h-[2px] w-full bg-[#2D295E] dark:bg-[#8DB9F0]" />
              <div className="h-[1px] w-full bg-[#D98263]/60 dark:bg-[#F5B69E]/60" />
              <div className="h-8 w-full bg-[#2D295E]/6 dark:bg-[#8DB9F0]/8" />
            </div>

            <div className="space-y-2.5 sm:space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#E2E5F0] dark:border-[#23293D] pb-2.5 sm:pb-3">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-[10px] sm:text-xs shadow-xs shrink-0">
                    MP
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold tracking-tight text-sm sm:text-base lg:text-lg text-[#111322] dark:text-[#F4F6FB] leading-tight truncate">
                      Manav Patel
                    </h3>
                    <p className="text-[9px] sm:text-[10px] lg:text-xs font-semibold uppercase tracking-wider text-[#8C3F24] dark:text-[#F5B69E] truncate">
                      Principal Full-Stack Architect
                    </p>
                  </div>
                </div>
                <div className="text-[8px] sm:text-[9px] font-mono px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-[#34D399] animate-pulse motion-reduce:animate-none" />
                  <span>VERIFIED PDF</span>
                </div>
              </div>

              <div>
                <p className="text-[9px] font-mono tracking-widest text-[#6E748F] dark:text-[#7A819E] uppercase mb-1">
                  Executive Profile
                </p>
                <p className="text-[11px] sm:text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  High-scale systems architect with 8+ years designing low-latency graphics suites and AI infrastructure.{' '}
                  <span
                    data-scan-target="summary"
                    className="transition-colors duration-300 rounded px-1 py-0.5 text-[#111322] dark:text-[#F4F6FB] font-medium"
                  >
                    Scaled multi-tenant platforms to 2M+ requests/day
                  </span>{' '}
                  with zero-hallucination semantic grounding.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[9px] font-mono tracking-widest text-[#6E748F] dark:text-[#7A819E] uppercase">
                  Select Experience
                </p>

                <div className="border-l-2 border-[#E2E5F0] dark:border-[#23293D] pl-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] sm:text-xs font-bold text-[#111322] dark:text-[#F4F6FB]">
                      Staff Systems Architect
                    </span>
                    <span className="text-[9px] font-mono text-[#6E748F] dark:text-[#7A819E]">2023–Present</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-[#4E536B] dark:text-[#A3A9C2] mt-0.5 leading-snug">
                    FinScale Cloud &middot;{' '}
                    <span
                      data-scan-target="metric-1"
                      className="transition-colors duration-300 rounded px-1 py-0.5 font-semibold text-[#111322] dark:text-[#F4F6FB]"
                    >
                      Cut p99 API latency by 64%
                    </span>{' '}
                    across 14 high-throughput clusters.
                  </p>
                </div>

                <div className="border-l-2 border-[#E2E5F0] dark:border-[#23293D] pl-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] sm:text-xs font-bold text-[#111322] dark:text-[#F4F6FB]">
                      Senior Full-Stack Engineer
                    </span>
                    <span className="text-[9px] font-mono text-[#6E748F] dark:text-[#7A819E]">2020–2023</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-[#4E536B] dark:text-[#A3A9C2] mt-0.5 leading-snug">
                    VectorOps &middot; Maintained{' '}
                    <span
                      data-scan-target="metric-2"
                      className="transition-colors duration-300 rounded px-1 py-0.5 font-semibold text-[#111322] dark:text-[#F4F6FB]"
                    >
                      99.98% SLA across 14 microservices
                    </span>{' '}
                    with zero failover data loss.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E5F0] dark:border-[#23293D]">
              <p className="text-[9px] font-mono tracking-widest text-[#6E748F] dark:text-[#7A819E] uppercase mb-1.5">
                Core Competencies
              </p>
              <div
                data-scan-target="skills"
                className="flex flex-wrap gap-1 sm:gap-1.5 transition-colors duration-300 rounded-xl p-0.5"
              >
                {skills.map((s) => (
                  <span
                    key={s}
                    className="text-[9px] sm:text-[10px] font-medium px-2 py-0.5 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div
            ref={card1Ref}
            className="absolute -top-2 sm:-top-3 -right-2 sm:-right-6 lg:-right-8 w-36 sm:w-48 lg:w-52 bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-emerald-200 dark:border-emerald-500/30 rounded-xl shadow-lg dark:shadow-black/50 p-2 sm:p-2.5 lg:p-3 pointer-events-none will-change-transform z-40 opacity-0"
            style={{ transform: 'translateZ(0px) scale(0.92)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-[#34D399] animate-pulse motion-reduce:animate-none" />
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Verified Proxy
              </span>
            </div>
            <p className="font-mono text-[10px] sm:text-[11px] font-bold text-[#111322] dark:text-[#F4F6FB] truncate">
              /twin/manav-patel
            </p>
            <div className="flex items-center justify-between text-[9px] text-[#4E536B] dark:text-[#A3A9C2] mt-1">
              <span>24/7 Active Agent</span>
              <CheckCircle2 className="w-3 h-3 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} />
            </div>
            <div className="absolute -bottom-3 left-6 w-[1.5px] h-3 bg-emerald-500/45 dark:bg-emerald-400/45" />
          </div>

          <div
            ref={card2Ref}
            className="absolute top-[28%] -left-2 sm:-left-6 lg:-left-10 w-40 sm:w-52 lg:w-56 bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-[#F5B69E] dark:border-[#F5B69E]/35 rounded-xl shadow-lg dark:shadow-black/50 p-2 sm:p-2.5 lg:p-3 pointer-events-none will-change-transform z-40 opacity-0"
            style={{ transform: 'translateZ(0px) scale(0.92)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <Layers className="w-3 h-3 text-[#8C3F24] dark:text-[#F5B69E]" strokeWidth={1.75} />
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#8C3F24] dark:text-[#F5B69E]">
                STAR Metric Impact
              </span>
            </div>
            <p className="font-display font-bold tracking-tight text-xs sm:text-sm lg:text-base text-[#111322] dark:text-[#F4F6FB]">
              64% Latency Cut
            </p>
            <p className="text-[9px] sm:text-[10px] text-[#4E536B] dark:text-[#A3A9C2] mt-0.5">
              Deterministic PDF Vector Grounding
            </p>
            <div className="absolute -bottom-3 right-6 w-[1.5px] h-3 bg-[#D98263]/50 dark:bg-[#F5B69E]/50" />
          </div>

          <div
            ref={card3Ref}
            className="absolute top-[52%] -right-2 sm:-right-6 lg:-right-10 w-40 sm:w-52 lg:w-56 bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] rounded-xl shadow-lg dark:shadow-black/50 p-2 sm:p-2.5 lg:p-3 pointer-events-none will-change-transform z-40 opacity-0"
            style={{ transform: 'translateZ(0px) scale(0.92)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D98263] dark:bg-[#F5B69E]" />
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#8C3F24] dark:text-[#F5B69E]">
                3D Skill Topology
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#111322] dark:text-[#F4F6FB]">
              18 Skills &middot; 4 Clusters
            </p>
            <div className="flex items-center gap-1 mt-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0]" />
              <span className="w-2 h-2 rounded-full bg-[#D98263] dark:bg-[#F5B69E]" />
              <span className="w-2 h-2 rounded-full bg-[#059669] dark:bg-[#34D399]" />
              <span className="w-2 h-2 rounded-full bg-[#6E748F] dark:bg-[#7A819E]" />
              <span className="text-[9px] text-[#4E536B] dark:text-[#7A819E] ml-1">Relational WebGL</span>
            </div>
            <div className="absolute -bottom-3 left-6 w-[1.5px] h-3 bg-[#CFD4E6] dark:bg-[#323A54]" />
          </div>

          <div
            ref={card4Ref}
            className="absolute -bottom-2 sm:-bottom-4 -left-2 sm:-left-6 lg:-left-8 w-44 sm:w-56 lg:w-60 bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-emerald-200 dark:border-emerald-500/30 rounded-xl shadow-lg dark:shadow-black/50 p-2 sm:p-2.5 lg:p-3 pointer-events-none will-change-transform z-40 opacity-0"
            style={{ transform: 'translateZ(0px) scale(0.92)' }}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Recruiter Query Proxy
              </span>
              <ArrowUpRight className="w-3 h-3 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} />
            </div>
            <p className="text-[10px] italic text-[#111322] dark:text-[#A3A9C2] line-clamp-2 leading-snug">
              &ldquo;Led zero-downtime distributed failover serving 220k enterprise seats...&rdquo;
            </p>
            <div className="mt-1 flex items-center justify-between text-[9px] text-[#4E536B] dark:text-[#7A819E]">
              <span>STAR Response Engine</span>
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">ZERO HALLUCINATION</span>
            </div>
            <div className="absolute -top-3 right-6 w-[1.5px] h-3 bg-emerald-500/45 dark:bg-emerald-400/45" />
          </div>
        </div>
      </div>
    </div>
  );
});

export default ResumeStage3D;
