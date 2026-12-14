import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import MarketingLayout from '../components/MarketingLayout';
import { ScrollReveal, StaggerItem } from '../components/MotionReveal';
import { useSEO, getSiteBaseUrl } from '../hooks/useSEO';

const SCHEMATIC_NODES = [
  {
    num: '01',
    title: 'PDF Buffer',
    meta: 'multipart/form-data · <= 5 MB',
    contracts: {
      candidates:
        'IN: application/pdf up to 5 MB -> OUT: Verified text buffer via multer.memoryStorage with zero raw binary stored on disk.',
      recruiters:
        'IN: Public /twin/:slug route -> OUT: Instant candidate context hydrated with zero recruiter account or sign-up wall.'
    }
  },
  {
    num: '02',
    title: 'Schema JSON',
    meta: 'STAR metrics · up to 36 skills',
    contracts: {
      candidates:
        'IN: Normalized resume prose -> OUT: Strict JSON extraction across experience[], education[], and up to 36 domain-clustered skills.',
      recruiters:
        'IN: Verified Credentials trigger -> OUT: Slide-over dossier exposing normalized career history, degrees, and extracted competency tags.'
    }
  },
  {
    num: '03',
    title: 'Tone Router',
    meta: '4 calibrated voice profiles',
    contracts: {
      candidates:
        'IN: Candidate voice selection -> OUT: Deterministic prompt framing in Professional, Technical, Executive, or Friendly tone.',
      recruiters:
        'IN: Domain filter or node click -> OUT: Interactive 3D WebGL constellation highlighting clustered skills and resume context.'
    }
  },
  {
    num: '04',
    title: '/twin/:slug',
    meta: 'SSE Q&A · WebGL 3D · QR Pass',
    contracts: {
      candidates:
        'IN: Activated persona record -> OUT: Public chat URL, high-contrast QR PNG pass, and Live A4 Builder (Classic & Modern templates).',
      recruiters:
        'IN: Natural-language inquiry -> OUT: Fact-bound STAR answer streamed over SSE and anchored directly to documented achievements.'
    }
  }
];

const LEDGER_SPECS = {
  candidates: [
    {
      num: '01',
      phase: 'INGESTION',
      title: 'Upload PDF Buffer & Select Voice Posture',
      description:
        'Upload any standard text-selectable resume PDF up to 5 MB inside Ingestion Studio. Files stream purely through an in-memory buffer for immediate vector parsing while letting you choose one of four calibrated speaking tones.',
      specimen: {
        type: 'kv',
        header: 'INGESTION BUFFER SPEC',
        rows: [
          { key: 'Max File', value: '5 MB PDF' },
          { key: 'Parsing', value: 'In-Memory Buffer' },
          { key: 'Retention', value: 'Zero Raw Storage' }
        ]
      }
    },
    {
      num: '02',
      phase: 'EXTRACTION',
      title: 'Strict JSON Schema Extraction Without Fabrication',
      description:
        'Gemini synthesis maps raw document lines into structured bio, role timeline, academic credentials, and up to 36 technical competencies without inventing metrics outside your uploaded PDF.',
      specimen: {
        type: 'kv',
        header: 'NORMALIZED SCHEMA OUTPUT',
        rows: [
          { key: 'skills[]', value: 'up to 36 nodes' },
          { key: 'experience[]', value: 'STAR-verified' },
          { key: 'hallucination_guard', value: 'strict' }
        ]
      }
    },
    {
      num: '03',
      phase: 'CALIBRATION',
      title: 'Calibrate Speaking Voice & Inspect 3D Graph',
      description:
        'Preview how delivery adapts across Professional, Direct & Technical, Confident & Executive, or Friendly & Conversational profiles while every extracted competency populates your 3D WebGL skill constellation.',
      specimen: {
        type: 'chips',
        header: 'CALIBRATED VOICE MATRIX',
        activeValue: 'Direct & Technical',
        items: [
          'Professional',
          'Direct & Technical',
          'Confident & Executive',
          'Friendly & Conversational'
        ]
      }
    },
    {
      num: '04',
      phase: 'DEPLOYMENT',
      title: 'Publish /twin/:slug, QR Pass & A4 Resume Studio',
      description:
        'Deploy a shareable zero-login interview route and downloadable QR Access Pass PNG alongside a synchronized A4 Resume Builder supporting Classic and Modern layouts with 4 accent palettes.',
      specimen: {
        type: 'chips',
        header: 'DEPLOYED SURFACES',
        activeValue: '/twin/your-name',
        items: ['/twin/your-name', '3D Skill Graph', 'QR PNG Pass', 'A4 PDF Export']
      }
    }
  ],
  recruiters: [
    {
      num: '01',
      phase: 'DISCOVERY',
      title: 'Enter Direct /twin/:slug Link Without Sign-Up',
      description:
        'Open any candidate’s shared public link or scan their resume QR pass on desktop or mobile. Recruiter evaluation starts immediately with zero account registration or platform gatekeeping.',
      specimen: {
        type: 'kv',
        header: 'PUBLIC ENTRY SPEC',
        rows: [
          { key: 'Entry Route', value: '/twin/:slug' },
          { key: 'Authentication', value: 'Zero-Login' },
          { key: 'Viewport', value: 'Desktop & Mobile' }
        ]
      }
    },
    {
      num: '02',
      phase: 'VERIFICATION',
      title: 'Cross-Reference the Verified Credentials Drawer',
      description:
        'Slide open the Verified Credentials ledger at any turn to review the candidate’s executive summary, competency tags, work timeline, and academic history side by side.',
      specimen: {
        type: 'kv',
        header: 'CREDENTIAL DOSSIER CHECK',
        rows: [
          { key: 'Drawer', value: 'Verified Credentials' },
          { key: 'Cross-Check', value: 'Roles, Degrees & Bio' },
          { key: 'Source', value: 'Parsed Document' }
        ]
      }
    },
    {
      num: '03',
      phase: 'EXPLORATION',
      title: 'Inspect Technical Depth in the 3D Skill Architecture',
      description:
        'Candidates sharing their Command Center or spatial explorer expose up to 36 verified competencies clustered across engineering and leadership domains, with per-node resume context.',
      specimen: {
        type: 'kv',
        header: 'WEBGL TOPOLOGY VIEW',
        rows: [
          { key: 'Renderer', value: 'WebGL 3D Force Graph' },
          { key: 'Capacity', value: 'Up to 36 Skills' },
          { key: 'Controls', value: 'Filter & Node Details' }
        ]
      }
    },
    {
      num: '04',
      phase: 'INTERVIEW',
      title: 'Run Guided or Freeform STAR-Grounded Q&A',
      description:
        'Use curated prompt suggestions derived from the resume or ask custom architecture and tradeoff questions. Answers stream over SSE grounded solely in verified document facts.',
      specimen: {
        type: 'chips',
        header: 'GROUNDED DIALOGUE MODE',
        activeValue: 'Fact-Bound STAR',
        items: [
          'Suggested Prompts',
          'Live SSE Stream',
          'Fact-Bound STAR',
          'Session Grounding'
        ]
      }
    }
  ]
};

const BOUNDARY_CONTRACTS = [
  {
    index: '01 / INGESTION',
    contract: 'multipart/form-data',
    title: 'PDF Buffer',
    description:
      'Strict 5 MB PDF MIME and size validation inside an in-memory buffer before text extraction.'
  },
  {
    index: '02 / SYNTHESIS',
    contract: 'Gemini Strict JSON',
    title: 'Schema Normalization',
    description:
      'Schema-constrained extraction of career milestones, clustered skills, and STAR interview context.'
  },
  {
    index: '03 / PERSISTENCE',
    contract: 'MySQL Twin Schema',
    title: 'Relational Store',
    description:
      'Structured persona records, calibrated tone configuration, and recruiter inquiry telemetry.'
  },
  {
    index: '04 / PRESENTATION',
    contract: 'WebGL + SSE Chat',
    title: 'Interactive Surface',
    description:
      'Interactive 3D Skill Graph, live streaming recruiter chat, and printable Classic & Modern A4 studio.'
  }
];

const FAQS = [
  {
    question: 'How does the AI avoid making up skills or fake metrics?',
    answer:
      'Responses follow strict boundary grounding against the structured resume dossier extracted from your uploaded 5 MB PDF. If a recruiter asks about tooling, roles, or metrics absent from the source document, the twin states clearly that it is not documented rather than fabricating an answer.'
  },
  {
    question: 'Do recruiters need an account to interview my Digital Twin?',
    answer:
      'No. Every activated twin receives a unique public slug under /twin/:slug and a scannable QR Access Pass PNG. Hiring managers can launch questions on desktop or mobile and open the Verified Credentials drawer with zero sign-up required.'
  },
  {
    question: 'How is speaking tone changed without distorting resume facts?',
    answer:
      'Your verified metrics, company names, and technical skills stay locked inside the grounded knowledge layer. Selecting Professional, Direct & Technical, Confident & Executive, or Friendly & Conversational changes phrasing cadence and emphasis only.'
  },
  {
    question: 'Can I edit summary text, skills, or templates before exporting my A4 PDF?',
    answer:
      'Yes. Inside the live A4 Resume Builder, you can switch between Classic and Modern templates, choose among 4 executive accent palettes, refine your summary or skill tags in real time, and print or export crisp A4 pages directly.'
  },
  {
    question: 'How does the 3D Skill Graph organize extracted competencies?',
    answer:
      'Up to 36 verified skills extracted from your PDF are grouped across structured domain clusters in WebGL 3D. Selecting any category filter or clicking a node highlights sibling capabilities and its resume context.'
  }
];

function renderSpecimen(specimen) {
  return (
    <div className="rounded-xl bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#E2E5F0] dark:border-[#23293D] p-4 space-y-3">
      <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
        {specimen.header}
      </span>

      {specimen.type === 'kv' ? (
        <dl className="divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
          {specimen.rows.map((row) => (
            <div
              key={row.key}
              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 font-mono text-xs"
            >
              <dt className="text-[#6E748F] dark:text-[#7A819E] truncate">{row.key}</dt>
              <dd className="text-[#111322] dark:text-[#F4F6FB] font-semibold text-right">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {specimen.items.map((item) => {
            const isActive = item === specimen.activeValue;
            return (
              <span
                key={item}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-medium border ${
                  isActive
                    ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                    : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D]'
                }`}
              >
                {item}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function HowItWorks() {
  const shouldReduceMotion = useReducedMotion();
  const [activePerspective, setActivePerspective] = useState('candidates');
  const [selectedNodeIndex, setSelectedNodeIndex] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const HOW_IT_WORKS_TITLE = 'How It Works — Pipeline & Architecture | Digital Twin';
  const HOW_IT_WORKS_DESCRIPTION =
    'Explore how Digital Twin parses a 5 MB PDF resume into strict JSON, maps up to 36 skills in 3D WebGL, calibrates 4 speaking tones, and deploys /twin/:slug.';

  const howItWorksJsonLd = useMemo(() => {
    const baseUrl = getSiteBaseUrl();
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'HowTo',
          '@id': `${baseUrl}/how-it-works#howto`,
          name: 'How to Build a Resume-Grounded Digital Twin',
          description: HOW_IT_WORKS_DESCRIPTION,
          step: LEDGER_SPECS.candidates.map((step, idx) => ({
            '@type': 'HowToStep',
            position: idx + 1,
            name: step.title,
            text: step.description,
          })),
        },
        {
          '@type': 'FAQPage',
          '@id': `${baseUrl}/how-it-works#faq`,
          mainEntity: FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        },
      ],
    };
  }, []);

  useSEO({
    title: HOW_IT_WORKS_TITLE,
    description: HOW_IT_WORKS_DESCRIPTION,
    path: '/how-it-works',
    jsonLd: howItWorksJsonLd,
  });

  const activeLedger = LEDGER_SPECS[activePerspective];
  const selectedNode = SCHEMATIC_NODES[selectedNodeIndex];

  const handleToggleFaq = (index) => {
    setOpenFaqIndex((prev) => (prev === index ? null : index));
  };

  const handleScrollToLedger = (e) => {
    e.preventDefault();
    const target = document.getElementById('pipeline-ledger');
    if (target) {
      target.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <MarketingLayout>
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <section
          aria-label="Workflow architecture overview"
          className="pt-10 lg:pt-16 pb-10 lg:pb-14"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C3F24] dark:text-[#F5B69E]">
                  SYSTEM ARCHITECTURE &middot; PIPELINE SPECIFICATION
                </p>

                <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[46px] leading-[1.08] tracking-tight text-[#111322] dark:text-[#F4F6FB]">
                  From Static PDF to Grounded Digital Proxy.
                </h1>

                <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed max-w-xl">
                  A single 5 MB resume upload parses in memory into structured career records, calibrates to your chosen speaking voice, and deploys as a 24/7 /twin/:slug interface with zero fabricated metrics.
                </p>
              </div>

              <div>
                <div
                  role="tablist"
                  aria-label="Choose workflow perspective"
                  className="inline-flex flex-wrap sm:flex-nowrap gap-1 p-1 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] max-w-full"
                >
                  <button
                    id="tab-candidates"
                    type="button"
                    role="tab"
                    aria-selected={activePerspective === 'candidates'}
                    aria-controls="pipeline-ledger-panel"
                    onClick={() => setActivePerspective('candidates')}
                    className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-sans font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                      activePerspective === 'candidates'
                        ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                        : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
                    }`}
                  >
                    Candidate Workflow
                  </button>
                  <button
                    id="tab-recruiters"
                    type="button"
                    role="tab"
                    aria-selected={activePerspective === 'recruiters'}
                    aria-controls="pipeline-ledger-panel"
                    onClick={() => setActivePerspective('recruiters')}
                    className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-sans font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                      activePerspective === 'recruiters'
                        ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                        : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
                    }`}
                  >
                    Recruiter Experience
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to="/studio"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm shadow-sm transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <span>Launch Ingestion Studio</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>

                <a
                  href="#pipeline-ledger"
                  onClick={handleScrollToLedger}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-2 font-sans text-sm font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline underline-offset-4 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <span>Read System Specs</span>
                  <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </a>
              </div>
            </div>

            <ScrollReveal className="lg:col-span-6 min-w-0" distance={16} duration={0.52} delay={0.08}>
              <div className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)] overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                    EXECUTION SCHEMATIC
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                    {activePerspective === 'candidates' ? 'CANDIDATE INGESTION' : 'RECRUITER QUERY'}
                  </span>
                </div>

                <div className="p-5">
                  {SCHEMATIC_NODES.map((node, idx) => {
                    const isSelected = selectedNodeIndex === idx;
                    return (
                      <React.Fragment key={node.num}>
                        <button
                          type="button"
                          onClick={() => setSelectedNodeIndex(idx)}
                          aria-pressed={isSelected}
                          className={`w-full text-left rounded-xl border px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                            isSelected
                              ? 'border-[#2D295E] dark:border-[#8DB9F0] bg-[#EEF0F8]/70 dark:bg-[#1B2032]'
                              : 'border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:border-[#CFD4E6] dark:hover:border-[#323A54] hover:bg-[#F7F8FC] dark:hover:bg-[#1B2032]/50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                isSelected
                                  ? 'text-[#8C3F24] dark:text-[#F5B69E]'
                                  : 'text-[#6E748F] dark:text-[#7A819E]'
                              }`}
                            >
                              {node.num}
                            </span>
                            <span className="font-display text-sm font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                              {node.title}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#4E536B] dark:text-[#A3A9C2] sm:text-right">
                            {node.meta}
                          </span>
                        </button>
                        {idx < SCHEMATIC_NODES.length - 1 && (
                          <div
                            aria-hidden="true"
                            className="h-3 w-px bg-[#CFD4E6] dark:bg-[#323A54] ml-6"
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 px-5 py-3.5 space-y-1">
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                    CONTRACT READOUT &middot; STAGE {selectedNode.num}
                  </span>
                  <p className="font-mono text-xs text-[#111322] dark:text-[#F4F6FB] leading-relaxed">
                    {selectedNode.contracts[activePerspective]}
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        <section
          aria-label="Workspace ingestion overview"
          className="pb-14 lg:pb-20"
        >
          <ScrollReveal distance={18} duration={0.54}>
            <figure className="rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
            <div className="aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden bg-[#EEF0F8] dark:bg-[#1B2032]">
              <img
                src="/images/howitworks-hero-plate.png"
                width={1680}
                height={720}
                loading="eager"
                decoding="async"
                alt="Minimalist sunlit workspace tabletop with neatly aligned printed resume sheets beside a closed deep-indigo linen folder"
                className="w-full h-full object-cover dark:brightness-[0.88] dark:contrast-[1.06]"
              />
            </div>

            <figcaption className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E5F0] dark:divide-[#23293D] border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724]">
              <div className="px-5 py-4">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E]">
                  SOURCE INPUT
                </span>
                <span className="mt-1 block font-sans text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB]">
                  Strict 5 MB PDF buffer
                </span>
              </div>

              <div className="px-5 py-4">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E]">
                  EXTRACTION
                </span>
                <span className="mt-1 block font-sans text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB]">
                  Verified JSON schema
                </span>
              </div>

              <div className="px-5 py-4">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E]">
                  LIVE OUTPUT
                </span>
                <span className="mt-1 block font-sans text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB]">
                  36-node 3D graph &amp; /twin/:slug
                </span>
              </div>
            </figcaption>
            </figure>
          </ScrollReveal>
        </section>

        <section
          id="pipeline-ledger"
          aria-label="Stage-by-stage specification"
          className="scroll-mt-24 border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal
            distance={20}
            className="mb-10"
            innerClassName="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          >
            <div>
              <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                STAGE-BY-STAGE SPECIFICATION
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
                How Every Layer Grounds the Output.
              </h2>
            </div>

            <span className="inline-flex items-center px-3 py-1.5 rounded-lg border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4E536B] dark:text-[#A3A9C2] shrink-0 self-start sm:self-auto">
              VIEWING: {activePerspective === 'candidates' ? 'CANDIDATE WORKFLOW' : 'RECRUITER EXPERIENCE'}
            </span>
          </ScrollReveal>

          <AnimatePresence mode="wait">
            <motion.div
              key={activePerspective}
              id="pipeline-ledger-panel"
              role="tabpanel"
              aria-labelledby={activePerspective === 'candidates' ? 'tab-candidates' : 'tab-recruiters'}
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: shouldReduceMotion ? 0.1 : 0.2, ease: 'easeOut' }}
              className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]"
            >
              {activeLedger.map((step, idx) => (
                <StaggerItem
                  key={step.num}
                  index={idx}
                  step={0.05}
                  maxDelay={0.2}
                  distance={18}
                  innerClassName="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 p-6 lg:p-8 items-start"
                >
                  <div className="lg:col-span-2">
                    <span className="block font-mono text-2xl lg:text-3xl font-semibold text-[#2D295E] dark:text-[#8DB9F0] tabular-nums leading-none">
                      {step.num}
                    </span>
                    <span className="mt-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                      {step.phase}
                    </span>
                  </div>

                  <div className="lg:col-span-5">
                    <h3 className="font-display text-lg font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                      {step.title}
                    </h3>
                    <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                      {step.description}
                    </p>
                  </div>

                  <div className="lg:col-span-5">{renderSpecimen(step.specimen)}</div>
                </StaggerItem>
              ))}
            </motion.div>
          </AnimatePresence>
        </section>

        <section
          aria-label="Live product output inspection"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal distance={20}>
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              LIVE OUTPUT INSPECTION
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              What the pipeline actually renders.
            </h2>
            <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-3 max-w-2xl">
              Every stage terminates in inspectable interfaces built for technical reviewers rather than static summaries.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 mt-10 items-stretch">
            <StaggerItem
              index={0}
              className="h-full min-w-0"
              innerClassName="h-full flex flex-col"
              distance={22}
            >
              <figure className="h-full rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-col shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
              <div className="p-4 sm:p-5 bg-[#EEF0F8] dark:bg-[#1B2032] border-b border-[#E2E5F0] dark:border-[#23293D]">
                <div className="rounded-xl border border-[#CFD4E6] dark:border-[#323A54] bg-[#FFFFFF] dark:bg-[#0B0E17] p-3.5 sm:p-4 min-h-[220px] sm:min-h-0 sm:aspect-[16/10] flex flex-col justify-between overflow-hidden">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E5F0] dark:border-[#23293D] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                    <span>SKILL TOPOLOGY GRAPH</span>
                    <span className="text-[#2D295E] dark:text-[#8DB9F0] font-semibold">WEBGL 3D</span>
                  </div>

                  <div className="flex-1 flex items-center justify-center py-1 min-h-0">
                    <svg
                      viewBox="0 0 400 185"
                      aria-hidden="true"
                      className="w-full h-full max-h-[185px]"
                    >
                      <rect
                        x="8"
                        y="8"
                        width="384"
                        height="169"
                        rx="10"
                        fill="none"
                        strokeWidth="0.9"
                        strokeDasharray="4 4"
                        className="stroke-[#E2E5F0] dark:stroke-[#23293D]"
                      />
                      <line x1="200" y1="92" x2="72" y2="42" strokeWidth="1.2" className="stroke-[#2D295E]/40 dark:stroke-[#8DB9F0]/45" />
                      <line x1="200" y1="92" x2="68" y2="92" strokeWidth="1.2" className="stroke-[#D98263]/55 dark:stroke-[#F5B69E]/55" />
                      <line x1="200" y1="92" x2="116" y2="142" strokeWidth="1.2" className="stroke-[#2D295E]/40 dark:stroke-[#8DB9F0]/45" />
                      <line x1="200" y1="92" x2="314" y2="38" strokeWidth="1.2" className="stroke-[#D98263]/55 dark:stroke-[#F5B69E]/55" />
                      <line x1="200" y1="92" x2="334" y2="92" strokeWidth="1.2" className="stroke-[#2D295E]/40 dark:stroke-[#8DB9F0]/45" />
                      <line x1="200" y1="92" x2="304" y2="146" strokeWidth="1.2" className="stroke-[#2D295E]/40 dark:stroke-[#8DB9F0]/45" />
                      <line x1="72" y1="42" x2="68" y2="92" strokeWidth="0.9" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                      <line x1="68" y1="92" x2="116" y2="142" strokeWidth="0.9" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                      <line x1="314" y1="38" x2="334" y2="92" strokeWidth="0.9" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />
                      <line x1="334" y1="92" x2="304" y2="146" strokeWidth="0.9" className="stroke-[#CFD4E6] dark:stroke-[#323A54]" />

                      <rect x="26" y="29" width="92" height="26" rx="6" strokeWidth="1.2" className="fill-[#EEF0F8] stroke-[#CFD4E6] dark:fill-[#1B2032] dark:stroke-[#323A54]" />
                      <text x="72" y="46" textAnchor="middle" className="fill-[#111322] dark:fill-[#F4F6FB] font-mono text-[10px] font-semibold">
                        React.js
                      </text>

                      <rect x="20" y="79" width="96" height="26" rx="6" strokeWidth="1.2" className="fill-[#FFF1EB] stroke-[#F5B69E] dark:fill-[#1B2032] dark:stroke-[#F5B69E]/55" />
                      <text x="68" y="96" textAnchor="middle" className="fill-[#8C3F24] dark:fill-[#F5B69E] font-mono text-[10px] font-semibold">
                        JWT RBAC
                      </text>

                      <rect x="74" y="129" width="84" height="26" rx="6" strokeWidth="1.2" className="fill-[#EEF0F8] stroke-[#CFD4E6] dark:fill-[#1B2032] dark:stroke-[#323A54]" />
                      <text x="116" y="146" textAnchor="middle" className="fill-[#111322] dark:fill-[#F4F6FB] font-mono text-[10px] font-semibold">
                        Docker
                      </text>

                      <rect x="272" y="25" width="84" height="26" rx="6" strokeWidth="1.2" className="fill-[#FFF1EB] stroke-[#F5B69E] dark:fill-[#1B2032] dark:stroke-[#F5B69E]/55" />
                      <text x="314" y="42" textAnchor="middle" className="fill-[#8C3F24] dark:fill-[#F5B69E] font-mono text-[10px] font-semibold">
                        Node.js
                      </text>

                      <rect x="288" y="79" width="92" height="26" rx="6" strokeWidth="1.2" className="fill-[#EEF0F8] stroke-[#CFD4E6] dark:fill-[#1B2032] dark:stroke-[#323A54]" />
                      <text x="334" y="96" textAnchor="middle" className="fill-[#111322] dark:fill-[#F4F6FB] font-mono text-[10px] font-semibold">
                        REST APIs
                      </text>

                      <rect x="264" y="133" width="80" height="26" rx="6" strokeWidth="1.2" className="fill-[#EEF0F8] stroke-[#CFD4E6] dark:fill-[#1B2032] dark:stroke-[#323A54]" />
                      <text x="304" y="150" textAnchor="middle" className="fill-[#111322] dark:fill-[#F4F6FB] font-mono text-[10px] font-semibold">
                        MySQL
                      </text>

                      <rect x="150" y="78" width="100" height="28" rx="8" strokeWidth="1.4" className="fill-[#2D295E] stroke-[#2D295E] dark:fill-[#8DB9F0] dark:stroke-[#8DB9F0]" />
                      <text x="200" y="96" textAnchor="middle" className="fill-[#FFFFFF] dark:fill-[#0B0E17] font-mono text-[10px] font-bold">
                        CORE STACK
                      </text>
                    </svg>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                    <span>DOMAIN CLUSTERS: 4</span>
                    <span>VERIFIED NODES: 36 MAX</span>
                  </div>
                </div>
              </div>

              <figcaption className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                    <span>FIG 03 &mdash; SPATIAL VERIFICATION</span>
                    <span>UP TO 36 NODES</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    3D Skill Constellation
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Up to 36 verified skills mapped by domain and relationship instead of buried inside a comma-separated list, allowing reviewers to inspect core stack depth at a glance.
                  </p>
                </div>
              </figcaption>
              </figure>
            </StaggerItem>

            <StaggerItem
              index={1}
              className="h-full min-w-0"
              innerClassName="h-full flex flex-col"
              distance={22}
            >
              <figure className="h-full rounded-2xl overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#FFFFFF] dark:bg-[#131724] flex flex-col shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
              <div className="p-4 sm:p-5 bg-[#EEF0F8] dark:bg-[#1B2032] border-b border-[#E2E5F0] dark:border-[#23293D]">
                <div className="rounded-xl border border-[#CFD4E6] dark:border-[#323A54] bg-[#FFFFFF] dark:bg-[#0B0E17] p-3.5 sm:p-4 min-h-[220px] sm:min-h-0 sm:aspect-[16/10] flex flex-col justify-between gap-2.5 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E5F0] dark:border-[#23293D]">
                    <span className="font-mono text-[11px] font-semibold text-[#111322] dark:text-[#F4F6FB]">
                      /twin/alex-chen
                    </span>
                    <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                      DIRECT &amp; TECHNICAL
                    </span>
                  </div>

                  <div className="space-y-2 my-auto">
                    <div className="rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] px-3 py-2">
                      <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#6E748F] dark:text-[#7A819E]">
                        RECRUITER
                      </span>
                      <p className="font-sans text-[11px] sm:text-xs font-medium text-[#111322] dark:text-[#F4F6FB] leading-snug mt-0.5">
                        &ldquo;How did you structure tenant isolation in your MySQL backend?&rdquo;
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#2D295E] dark:bg-[#131724] border border-[#201C47] dark:border-[#323A54] px-3 py-2">
                      <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#F5B69E]">
                        VERIFIED REPLY &mdash; CITED FROM RESUME
                      </span>
                      <p className="font-sans text-[11px] sm:text-xs text-[#FFFFFF] dark:text-[#F4F6FB] leading-snug mt-0.5">
                        &ldquo;Scoped every query and stored procedure by tenant_id with JWT role middleware and composite indexes, cutting cross-tenant leakage risk to zero.&rdquo;
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D] font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                    <span>GROUNDED IN PDF</span>
                    <span>ZERO FABRICATED METRICS</span>
                  </div>
                </div>
              </div>

              <figcaption className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E]">
                    <span>FIG 04 &mdash; CALIBRATED VOICE, ZERO DRIFT</span>
                    <span>4 TONES</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    Zero-Login Recruiter Proxy
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Every answer cites your uploaded resume across four calibrated speaking tones without fabricating a single metric, giving hiring teams verifiable depth around the clock.
                  </p>
                </div>
              </figcaption>
              </figure>
            </StaggerItem>
          </div>
        </section>

        <section
          aria-label="Engineering data boundaries"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <ScrollReveal distance={20} className="mb-10">
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              DATA BOUNDARIES
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              Four Interfaces. Zero Black Boxes.
            </h2>
          </ScrollReveal>

          <div className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
            {BOUNDARY_CONTRACTS.map((item, idx) => {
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
                  key={item.index}
                  index={idx}
                  step={0.06}
                  maxDelay={0.18}
                  distance={20}
                  className={`h-full min-w-0 border-[#E2E5F0] dark:border-[#23293D] ${borderClasses}`}
                  innerClassName="h-full p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                      {item.index}
                    </span>

                    <div>
                      <h3 className="font-display text-base font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                        {item.title}
                      </h3>
                      <span className="mt-2 inline-block px-2.5 py-0.5 rounded-md font-mono text-xs font-medium bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] border border-[#E2E5F0] dark:border-[#23293D]">
                        {item.contract}
                      </span>
                    </div>
                  </div>

                  <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    {item.description}
                  </p>
                </StaggerItem>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Frequently asked technical questions"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28">
              <ScrollReveal distance={18} innerClassName="space-y-4">
                <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                  TECHNICAL FAQ
                </span>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  Common Architecture Questions.
                </h2>
                <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  Key invariants covering upload limits, strict PDF grounding, live recruiter access, and print-ready A4 editing.
                </p>

                <div className="pt-2 flex flex-col items-start gap-2">
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1.5 font-sans text-xs sm:text-sm font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span>Read Engineering Philosophy</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/studio"
                    className="inline-flex items-center gap-1.5 font-sans text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span>Open Ingestion Studio</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                {FAQS.map((faq, index) => {
                  const isOpen = openFaqIndex === index;
                  const triggerId = `faq-trigger-${index}`;
                  const panelId = `faq-panel-${index}`;
                  return (
                    <StaggerItem
                      key={faq.question}
                      index={index}
                      step={0.05}
                      maxDelay={0.2}
                      distance={18}
                    >
                      <button
                        type="button"
                        id={triggerId}
                        onClick={() => handleToggleFaq(index)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 hover:bg-[#F7F8FC] dark:hover:bg-[#1B2032]/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                      >
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] leading-snug tracking-tight">
                          {faq.question}
                        </h3>
                        <ChevronDown
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-180 text-[#2D295E] dark:text-[#8DB9F0]'
                              : 'text-[#4E536B] dark:text-[#A3A9C2]'
                          }`}
                        />
                      </button>

                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        aria-hidden={!isOpen}
                        className={
                          isOpen
                            ? 'grid grid-rows-[1fr] opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none'
                            : 'grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none'
                        }
                      >
                        <div className="overflow-hidden">
                          <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-3 font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed border-t border-[#E2E5F0] dark:border-[#23293D]">
                            {faq.answer}
                          </div>
                        </div>
                      </div>
                    </StaggerItem>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Deploy your Digital Twin" className="pb-16 lg:pb-24">
          <ScrollReveal distance={22}>
            <div className="rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#201C47] dark:border-[#23293D] p-8 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-[0_20px_44px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]">
              <div className="max-w-xl">
                <span className="font-mono text-xs font-bold tracking-widest text-[#F5B69E] uppercase mb-2.5 block">
                  READY TO BUILD
                </span>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl text-white dark:text-[#F4F6FB] font-bold tracking-tight leading-tight">
                  Deploy Your Grounded Twin in Under a Minute.
                </h2>
                <p className="font-sans text-xs sm:text-sm text-[#E2E5F0] dark:text-[#A3A9C2] leading-relaxed mt-3">
                  Upload one 5 MB resume PDF to generate your interactive 3D skill graph, public recruiter chat, and printable A4 studio.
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
                  to="/about"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-3 rounded-xl border border-white/25 dark:border-[#323A54] text-sm font-sans font-semibold text-white hover:bg-white/10 dark:text-[#F4F6FB] dark:hover:bg-[#1B2032] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0]"
                >
                  <span>Explore About &amp; Architecture</span>
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </div>
    </MarketingLayout>
  );
}
