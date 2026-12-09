import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  Database,
  FileCode2,
  FileText,
  Globe,
  MessageSquare,
  Network,
  PanelRightOpen,
  SlidersHorizontal,
  UploadCloud
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import MarketingLayout from '../components/MarketingLayout';
import { useSEO, getSiteBaseUrl } from '../hooks/useSEO';

const SCHEMATIC_NODES = [
  {
    num: '01',
    icon: UploadCloud,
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
    icon: Cpu,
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
    icon: SlidersHorizontal,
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
    icon: Globe,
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
      icon: UploadCloud,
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
      icon: FileCode2,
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
      icon: SlidersHorizontal,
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
      icon: FileText,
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
      icon: Globe,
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
      icon: PanelRightOpen,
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
      icon: Network,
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
      icon: MessageSquare,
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
          className="pt-10 lg:pt-16 pb-16 lg:pb-24"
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

            <div className="lg:col-span-6">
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
                    const Icon = node.icon;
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
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isSelected
                                  ? 'text-[#2D295E] dark:text-[#8DB9F0]'
                                  : 'text-[#4E536B] dark:text-[#A3A9C2]'
                              }`}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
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
            </div>
          </div>
        </section>

        <section
          id="pipeline-ledger"
          aria-label="Stage-by-stage specification"
          className="scroll-mt-24 border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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
          </div>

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
              {activeLedger.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 p-6 lg:p-8 items-start"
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
                      <div className="flex items-center gap-2">
                        <Icon
                          className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-lg font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                          {step.title}
                        </h3>
                      </div>
                      <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                        {step.description}
                      </p>
                    </div>

                    <div className="lg:col-span-5">{renderSpecimen(step.specimen)}</div>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </section>

        <section
          aria-label="Engineering data boundaries"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="mb-10">
            <span className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              DATA BOUNDARIES
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-2">
              Four Interfaces. Zero Black Boxes.
            </h2>
          </div>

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
                <div
                  key={item.index}
                  className={`p-6 flex flex-col justify-between gap-4 border-[#E2E5F0] dark:border-[#23293D] ${borderClasses}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                        {item.index}
                      </span>
                      <Database
                        className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>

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
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Frequently asked technical questions"
          className="border-t border-[#E2E5F0] dark:border-[#23293D] py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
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
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] divide-y divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                {FAQS.map((faq, index) => {
                  const isOpen = openFaqIndex === index;
                  const triggerId = `faq-trigger-${index}`;
                  const panelId = `faq-panel-${index}`;
                  return (
                    <div key={faq.question}>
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
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Deploy your Digital Twin" className="pb-16 lg:pb-24">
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
        </section>
      </div>
    </MarketingLayout>
  );
}
