import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import MarketingLayout from '../components/MarketingLayout';
import { ScrollReveal, StaggerItem } from '../components/MotionReveal';
import { useSEO, getSiteBaseUrl } from '../hooks/useSEO';

const SPEC_LEDGER_ROWS = [
  {
    key: 'GROUNDING GUARANTEE',
    value: '100% PDF-sourced · Zero hallucinated metrics'
  },
  {
    key: 'SUPPORTED SCHEMA',
    value: '5 MB PDF · 36 3D skill nodes · STAR dossier'
  },
  {
    key: 'DELIVERY MODEL',
    value: 'Zero-login /twin/:slug · SSE chat · A4 export'
  }
];

const PHILOSOPHY_PRINCIPLES = [
  {
    code: '01 / GROUNDED INTEGRITY',
    title: 'Verified Document Boundaries',
    summary:
      'Every response cites verified milestones, roles, and outcomes extracted strictly from the uploaded 5 MB resume PDF—declining unlisted claims rather than fabricating metrics.'
  },
  {
    code: '02 / SPATIAL SKILLS',
    title: 'Interactive Depth Beyond Bullets',
    summary:
      'Technical and leadership competencies are structured into an interactive 3D constellation so recruiters inspect real skill depth and domain clusters at a glance.'
  },
  {
    code: '03 / PRINT DISCIPLINE',
    title: 'Unified Digital & A4 Fidelity',
    summary:
      'Digital interactivity never compromises physical hiring standards—live edits sync directly to crisp Classic and Modern A4 PDF templates across four accent palettes.'
  }
];

const CONTRACT_STAGES = [
  {
    id: '01',
    title: 'PDF Ingestion',
    subtitle: 'In-memory multipart validation up to 5 MB',
    scopeLabel: 'IN-MEMORY VALIDATION',
    boundaryInput:
      'Multipart upload accepts application/pdf files up to 5 MB inside Multer memory buffers, extracting selectable text without persisting raw binaries to disk.',
    fields: [
      { key: 'max_payload_bytes', value: '5 MB PDF' },
      { key: 'storage_mode', value: 'multer.memoryStorage (in-memory only)' },
      { key: 'parser_engine', value: 'pdf-parse selectable text stream' },
      { key: 'disk_persistence', value: 'None — temporary raw files disabled' }
    ],
    blockedRule:
      'Explicitly blocked: files exceeding 5 MB, non-PDF MIME payloads, empty byte streams, and persistent raw binary file storage.'
  },
  {
    id: '02',
    title: 'Strict Schema Extraction',
    subtitle: 'Normalized bio, STAR experience, and skills',
    scopeLabel: 'STRICT JSON CONTRACT',
    boundaryInput:
      'Extracted resume prose passes into Gemini structured JSON normalization to map executive summary, chronological roles, academic credentials, and clustered capabilities.',
    fields: [
      { key: 'schema_mode', value: 'strict_json' },
      { key: 'skill_cap', value: '36_verified_nodes across domain clusters' },
      {
        key: 'tone_profiles',
        value: 'Professional, Direct & Technical, Executive, Friendly'
      },
      { key: 'slug_allocation', value: 'collision_free_public_id (/twin/:slug)' }
    ],
    blockedRule:
      'Explicitly blocked: unparsed freeform blobs, duplicate slug collisions, and invented competencies absent from the document.'
  },
  {
    id: '03',
    title: 'STAR Grounding Guard',
    subtitle: 'Context-locked inference bounded to resume text',
    scopeLabel: 'CITATION BOUNDARY',
    boundaryInput:
      'Every recruiter inquiry evaluates strictly against the candidate dossier and rawResumeText context before phrasing a Situation-Task-Action-Result answer.',
    fields: [
      { key: 'source_anchor', value: 'Verified rawResumeText & parsed dossier' },
      { key: 'answer_cadence', value: 'STAR-method structured in selected tone' },
      { key: 'fallback_policy', value: 'decline_unverified_claims candidly' },
      { key: 'metric_fabrication', value: 'Zero invented numbers or unverified skills' }
    ],
    blockedRule:
      'Explicitly blocked: extrapolating unlisted technologies, fabricating performance benchmarks, or drifting from factual candidate history.'
  },
  {
    id: '04',
    title: 'Live Proxy & Sync',
    subtitle: 'Public /twin/:slug chat, 3D constellation & A4 studio',
    scopeLabel: 'PUBLIC PROXY ROUTE',
    boundaryInput:
      'Activated personas hydrate the zero-login interview route, SkillGraph3D WebGL explorer, Command Center feed, and printable A4 builder simultaneously.',
    fields: [
      { key: 'route_pattern', value: '/twin/:slug (SSE streaming Q&A)' },
      { key: 'spatial_view', value: 'SkillGraph3D interactive WebGL nodes' },
      { key: 'print_templates', value: 'Classic & Modern A4 PDF studio' },
      { key: 'telemetry_sync', value: 'Recruiter Feed inquiry logging' }
    ],
    blockedRule:
      'Explicitly blocked: unauthenticated mutation of candidate resumes and unsynchronized divergence between chat context and A4 export.'
  }
];

const STACK_LAYERS = [
  {
    index: '01 / CLIENT INTERFACE',
    title: 'React 19 · Tailwind',
    description:
      'Solid design-system workspace, responsive Ingestion Studio, Recruiter Feed, and printable A4 Resume Builder.'
  },
  {
    index: '02 / SPATIAL ENGINE',
    title: 'Three.js · WebGL',
    description:
      'Interactive 3D Skill Constellation (SkillGraph3D) with domain clustering, category filters, and click-to-inspect proof nodes.'
  },
  {
    index: '03 / EXTRACTION MODEL',
    title: 'Gemini Strict JSON',
    description:
      'Schema-constrained resume parsing, STAR-grounded Q&A synthesis, and four calibrated speaking voice profiles.'
  },
  {
    index: '04 / PERSISTENCE API',
    title: 'Express 5 · MySQL',
    description:
      'OTP-verified session authentication, multi-twin archive management, and synchronized recruiter inquiry telemetry.'
  }
];

const WORKSPACE_DESTINATIONS = [
  { label: 'Launch Ingestion Studio', to: '/studio' },
  { label: 'Inspect Pipeline Architecture', to: '/how-it-works' },
  { label: 'Open Digital Twin Workspace', to: '/digital-twin' }
];

export default function About() {
  const [activeStage, setActiveStage] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  const ABOUT_TITLE = 'About & Engineering Manifesto | Digital Twin';
  const ABOUT_DESCRIPTION =
    'Learn the grounding architecture, zero-hallucination verification rules, and full-stack engineering behind Digital Twin.';

  const aboutJsonLd = useMemo(() => {
    const baseUrl = getSiteBaseUrl();
    const orgId = `${baseUrl}/#organization`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': orgId,
          name: 'Digital Twin',
          url: `${baseUrl}/`,
          logo: `${baseUrl}/favicon.svg`,
          description: ABOUT_DESCRIPTION,
          founder: {
            '@type': 'Person',
            name: 'Manav Patel',
            jobTitle: 'Full-Stack Systems & Interactive Product Engineer',
          },
        },
        {
          '@type': 'AboutPage',
          '@id': `${baseUrl}/about#webpage`,
          url: `${baseUrl}/about`,
          name: ABOUT_TITLE,
          description: ABOUT_DESCRIPTION,
          isPartOf: { '@id': `${baseUrl}/#website` },
          mainEntity: { '@id': orgId },
        },
      ],
    };
  }, []);

  useSEO({
    title: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
    path: '/about',
    jsonLd: aboutJsonLd,
  });

  const currentStage = CONTRACT_STAGES[activeStage];

  return (
    <MarketingLayout>
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <section
          aria-label="Engineering manifesto"
          className="pt-10 lg:pt-16 pb-16 lg:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C3F24] dark:text-[#F5B69E]">
                ABOUT DIGITAL TWIN &middot; ENGINEERING MANIFESTO
              </p>

              <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[46px] leading-[1.08] tracking-tight text-[#111322] dark:text-[#F4F6FB]">
                Built to Represent Real Work Without Fabrication.
              </h1>

              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed max-w-2xl">
                Static two-page resumes compress complex engineering decisions into silent bullet lists. Digital Twin replaces passive files with a document-grounded career identity engineered for technical depth, spatial inspection, and crisp A4 print discipline.
              </p>
            </div>

            <ScrollReveal className="lg:col-span-5 min-w-0" distance={16} duration={0.52} delay={0.06}>
              <dl className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                {SPEC_LEDGER_ROWS.map((row) => (
                  <div
                    key={row.key}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4"
                  >
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
                      {row.key}
                    </dt>
                    <dd className="font-mono text-xs font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </ScrollReveal>
          </div>
        </section>

        <section
          aria-label="Engineering manifesto editorial"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <ScrollReveal
              className="lg:col-span-5 min-w-0"
              innerClassName="space-y-5"
              distance={22}
            >
              <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                THE MANIFESTO
              </span>

              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-[1.15]">
                Software should clarify real work, not exaggerate it.
              </h2>

              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                Most career tools optimize for buzzword stuffing and synthetic cover letters. Digital Twin was engineered around the opposite premise: keep the candidate&apos;s actual PDF as the single source of truth, strip away noise, and let recruiters verify real experience directly.
              </p>

              <dl className="border-t border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    SOURCE OF TRUTH
                  </dt>
                  <dd className="font-mono text-xs font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Candidate-uploaded PDF only
                  </dd>
                </div>
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    DESIGN STANDARD
                  </dt>
                  <dd className="font-mono text-xs font-medium text-[#111322] dark:text-[#F4F6FB] sm:text-right">
                    Zero synthetic metrics, zero visual clutter
                  </dd>
                </div>
              </dl>
            </ScrollReveal>

            <ScrollReveal className="lg:col-span-7 min-w-0" delay={0.1} distance={22}>
              <figure className="rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#EEF0F8] dark:bg-[#1B2032]">
                  <img
                    src="/images/about-manifesto-desk.jpg"
                    width={1400}
                    height={788}
                    loading="lazy"
                    decoding="async"
                    alt="Minimalist software architect desk in soft morning window light with an open dot-grid notebook showing hand-drawn system diagrams beside a closed aluminum laptop and stoneware mug"
                    className="w-full h-full object-cover dark:brightness-[0.88] dark:contrast-[1.06]"
                  />
                </div>
                <figcaption className="px-4 py-3 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                  <span>FIG 05 &mdash; STUDIO NOTE</span>
                  <span>VERIFIABLE TECHNICAL DEPTH</span>
                </figcaption>
              </figure>
            </ScrollReveal>
          </div>
        </section>

        <section
          aria-label="Core engineering principles"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal distance={20}>
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              CORE PHILOSOPHY
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              Three Engineering Principles.
            </h2>
          </ScrollReveal>

          <div className="mt-10 border-y border-[#E2E5F0] dark:border-[#23293D] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E5F0] dark:divide-[#23293D]">
            {PHILOSOPHY_PRINCIPLES.map((item, idx) => (
              <StaggerItem
                key={item.code}
                index={idx}
                step={0.06}
                maxDelay={0.18}
                distance={20}
                className="h-full min-w-0 py-7 md:py-8 md:px-7 first:md:pl-0 last:md:pr-0"
                innerClassName="h-full space-y-3"
              >
                <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                  {item.code}
                </span>

                <h3 className="font-display text-lg font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  {item.title}
                </h3>

                <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  {item.summary}
                </p>
              </StaggerItem>
            ))}
          </div>
        </section>

        <section
          aria-label="Grounding architecture contract inspector"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal distance={20}>
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              GROUNDING ARCHITECTURE
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              How Verification Is Enforced at Every Stage.
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={0.08} distance={20} className="mt-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col">
              <div
                role="tablist"
                aria-label="Grounding pipeline stages"
                className="flex-1 flex flex-col rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]"
              >
                {CONTRACT_STAGES.map((stage, idx) => {
                  const isActive = activeStage === idx;
                  return (
                    <button
                      key={stage.id}
                      id={`contract-tab-${stage.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="contract-inspector-panel"
                      onClick={() => setActiveStage(idx)}
                      className={`flex-1 w-full text-left p-5 flex flex-col justify-center transition-colors border-l-0 border-r-0 border-b-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                        idx > 0 ? 'border-t border-[#E2E5F0] dark:border-[#23293D]' : 'border-t-0'
                      } ${
                        isActive
                          ? 'bg-[#EEF0F8]/70 dark:bg-[#1B2032]'
                          : 'bg-white dark:bg-[#131724] hover:bg-[#F7F8FC] dark:hover:bg-[#1B2032]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                            isActive
                              ? 'text-[#8C3F24] dark:text-[#F5B69E]'
                              : 'text-[#6E748F] dark:text-[#7A819E]'
                          }`}
                        >
                          {stage.id}
                        </span>
                        <span className="font-display font-semibold text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                          {stage.title}
                        </span>
                      </div>
                      <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] mt-1.5 leading-relaxed">
                        {stage.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0 flex flex-col">
              <div
                id="contract-inspector-panel"
                role="tabpanel"
                aria-labelledby={`contract-tab-${currentStage.id}`}
                className="flex-1 flex flex-col rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] overflow-hidden shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="px-5 py-3.5 border-b border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                    CONTRACT SPECIFICATION &middot; STAGE {currentStage.id}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase tracking-wider bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30">
                    {currentStage.scopeLabel}
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStage.id}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: shouldReduceMotion ? 0.1 : 0.18, ease: 'easeOut' }}
                    className="p-5 sm:p-6 space-y-5 flex-1 flex flex-col justify-between"
                  >
                    <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4 space-y-1.5">
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                        BOUNDARY INPUT
                      </span>
                      <p className="font-sans text-xs sm:text-sm text-[#111322] dark:text-[#F4F6FB] leading-relaxed">
                        {currentStage.boundaryInput}
                      </p>
                    </div>

                    <dl className="rounded-xl border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                      {currentStage.fields.map((field) => (
                        <div
                          key={field.key}
                          className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4"
                        >
                          <dt className="font-mono text-xs font-semibold text-[#8C3F24] dark:text-[#F5B69E] shrink-0">
                            {field.key}
                          </dt>
                          <dd className="font-mono text-xs text-[#111322] dark:text-[#F4F6FB] sm:text-right break-words">
                            {field.value}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    <div className="pt-3 border-t border-[#E2E5F0] dark:border-[#23293D] text-xs text-[#4E536B] dark:text-[#A3A9C2]">
                      <p className="leading-relaxed">{currentStage.blockedRule}</p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            </div>
          </ScrollReveal>
        </section>

        <section
          aria-label="System architecture layers"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal distance={20}>
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              SYSTEM ARCHITECTURE
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              Four-Layer Technical Stack.
            </h2>
          </ScrollReveal>

          <div className="mt-10 rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
            {STACK_LAYERS.map((layer, idx) => {
              const borderClasses = [
                idx > 0 ? 'border-t sm:border-t-0' : '',
                idx % 2 === 0 ? 'sm:border-r' : '',
                idx < 2 ? 'sm:border-b lg:border-b-0' : '',
                idx < 3 ? 'lg:border-r' : 'lg:border-r-0'
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <StaggerItem
                  key={layer.index}
                  index={idx}
                  step={0.06}
                  maxDelay={0.18}
                  distance={20}
                  className={`h-full min-w-0 border-[#E2E5F0] dark:border-[#23293D] ${borderClasses}`}
                  innerClassName="h-full p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                      {layer.index}
                    </span>
                    <h3 className="font-display text-base font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                      {layer.title}
                    </h3>
                  </div>

                  <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    {layer.description}
                  </p>
                </StaggerItem>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Creator studio note"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <ScrollReveal className="lg:col-span-5 min-w-0" distance={22}>
              <figure className="rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] max-w-md mx-auto lg:max-w-none w-full shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                <div className="aspect-[4/5] w-full overflow-hidden bg-[#EEF0F8] dark:bg-[#1B2032]">
                  <img
                    src="/images/about-maker-craft.jpg"
                    width={960}
                    height={1200}
                    loading="lazy"
                    decoding="async"
                    alt="Sunlit pale stone desk with an open deep-indigo linen grid notebook, matte black technical pen, and heavyweight off-white cotton paper sheet"
                    className="w-full h-full object-cover dark:brightness-[0.88] dark:contrast-[1.06]"
                  />
                </div>
                <figcaption className="px-4 py-3 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                  <span>FIG 06 &mdash; SYSTEMS CRAFT</span>
                  <span>PRINT &amp; WEB DISCIPLINE</span>
                </figcaption>
              </figure>
            </ScrollReveal>

            <ScrollReveal
              className="lg:col-span-7 min-w-0"
              innerClassName="space-y-6"
              delay={0.1}
              distance={22}
            >
              <span className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                ARCHITECTURAL BUILD &middot; CREATOR STUDIO
              </span>

              <div className="flex items-center gap-4">
                <div
                  aria-hidden="true"
                  className="w-12 h-12 rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] font-display font-bold text-base flex items-center justify-center shrink-0 select-none"
                >
                  MP
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    Manav Patel
                  </h2>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] mt-0.5">
                    Full-Stack Systems &amp; Interactive Product Engineering
                  </p>
                </div>
              </div>

              <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                I designed Digital Twin to bridge static technical resumes with verifiable, recruiter-ready interactive systems. From deterministic PDF extraction to real-time 3D skill exploration and print-exact A4 layout export, every layer keeps candidate evidence transparent and verifiable.
              </p>

              <blockquote className="border-l-2 border-[#2D295E] dark:border-[#8DB9F0] pl-4 py-0.5">
                <p className="font-sans text-sm text-[#111322] dark:text-[#F4F6FB] leading-relaxed font-medium">
                  Built end-to-end with strict document grounding, spatial WebGL visualization, and print-grade typography &mdash; designed to respect both the engineer&rsquo;s craft and the recruiter&rsquo;s time.
                </p>
              </blockquote>

              <div className="pt-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-3">
                  WORKSPACE DESTINATIONS
                </span>
                <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden">
                  {WORKSPACE_DESTINATIONS.map((dest) => (
                    <Link
                      key={dest.to}
                      to={dest.to}
                      className="group min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 text-sm font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] hover:bg-[#F7F8FC] dark:hover:bg-[#1B2032] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      <span>{dest.label}</span>
                      <ArrowRight
                        className="w-4 h-4 text-[#4E536B] dark:text-[#A3A9C2] group-hover:text-[#2D295E] dark:group-hover:text-[#8DB9F0] group-hover:translate-x-0.5 transition-all shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        <section aria-label="Start building your Digital Twin" className="pb-16 lg:pb-24">
          <ScrollReveal distance={22}>
            <div className="rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#201C47] dark:border-[#23293D] p-8 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-[0_20px_44px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]">
              <div className="max-w-xl">
                <span className="font-mono text-xs font-bold tracking-widest text-[#F5B69E] uppercase mb-2.5 block">
                  START BUILDING
                </span>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl text-white dark:text-[#F4F6FB] font-bold tracking-tight leading-tight">
                  Turn Your Resume Into a Verifiable Digital Twin.
                </h2>
                <p className="font-sans text-xs sm:text-sm text-[#E2E5F0] dark:text-[#A3A9C2] leading-relaxed mt-3">
                  Upload a 5 MB resume PDF to generate your 3D skill architecture, grounded chat proxy, and A4 Studio.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto shrink-0">
                <Link
                  to="/studio"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-[#EEF0F8] text-[#111322] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm rounded-xl transition-all active:scale-[0.98] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0] focus-visible:ring-offset-[#2D295E] dark:focus-visible:ring-offset-[#131724]"
                >
                  <span>Launch Ingestion Studio</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link
                  to="/how-it-works"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-3 rounded-xl border border-white/25 dark:border-[#323A54] text-sm font-sans font-semibold text-white hover:bg-white/10 dark:text-[#F4F6FB] dark:hover:bg-[#1B2032] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0]"
                >
                  <span>View How It Works</span>
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </div>
    </MarketingLayout>
  );
}
