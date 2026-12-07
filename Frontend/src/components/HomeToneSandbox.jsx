import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, FileCheck2, MessageSquare, SlidersHorizontal } from 'lucide-react';
import BrandLogo from './BrandLogo';

const SPEAKING_TONES = [
  {
    id: 'Professional',
    label: 'Professional',
    cadence: 'STAR-method & structured'
  },
  {
    id: 'Direct & Technical',
    label: 'Direct & Technical',
    cadence: 'Architecture & execution'
  },
  {
    id: 'Confident & Executive',
    label: 'Confident & Executive',
    cadence: 'Outcomes & leadership'
  },
  {
    id: 'Friendly & Conversational',
    label: 'Friendly & Conversational',
    cadence: 'Clear & collaborative'
  }
];

const RECRUITER_QUESTIONS = [
  {
    id: 'latency',
    question: 'How did you reduce API response latency in production?',
    proofCitation: 'MySQL composite indexing & pagination refactor — 64% p95 latency reduction',
    responses: {
      Professional:
        'After profiling our slow production SQL endpoints, I introduced composite B-tree indexes aligned to our primary filter and sort predicates, then refactored offset-heavy queries into cursor-based pagination. Those targeted changes lowered p95 API response latency by 64% across core tenant endpoints without altering client payload contracts.',
      'Direct & Technical':
        'Replaced unindexed OFFSET table scans with covering composite indexes on tenant_id and created_at, and switched high-volume endpoints to deterministic keyset pagination. Query plans moved cleanly onto index range lookups, cutting production p95 latency by 64% with zero breaking schema changes.',
      'Confident & Executive':
        'By auditing database bottlenecks under live traffic, I led an indexing and pagination overhaul that slashed p95 API latency by 64%. That upgrade stabilized our busiest tenant workflows and created headroom for enterprise onboarding without scaling database compute.',
      'Friendly & Conversational':
        'I dug into EXPLAIN plans on our slowest endpoints and found that missing composite indexes and deep offset pagination were doing unnecessary heavy lifting. Once we added targeted MySQL indexes and cleaned up the list queries, p95 latency dropped by 64% right away.'
    }
  },
  {
    id: 'rbac',
    question: 'Walk me through your multi-tenant role-based access architecture.',
    proofCitation: 'JWT auth middleware & scoped RBAC guardrails — 4 isolated role portals',
    responses: {
      Professional:
        'I architected a centralized Express authentication layer pairing signed JWT access tokens with explicit tenant and role claims validated on every request. Route-level permission guards isolate access across 4 distinct portals while scoped database predicates prevent cross-tenant reads by design.',
      'Direct & Technical':
        'Auth flows verify stateless JWTs carrying userId, role, and tenantId claims inside Express middleware ahead of controllers. Each of the 4 portals enforces strict endpoint permission matrices, and SQL queries inject the verified tenant predicate so unauthorized reads fail closed.',
      'Confident & Executive':
        'To support multi-org adoption safely, I delivered unified JWT and role-based access governance spanning 4 operational portals. Strict default-deny boundaries at every API gateway gave stakeholders predictable data isolation and effortless role onboarding as teams expanded.',
      'Friendly & Conversational':
        'Since we were powering 4 separate role portals inside one backend, we kept permissions predictable: signed JWT claims establish who the user is, middleware checks portal rights, and every SQL query stays strictly scoped to their active workspace.'
    }
  },
  {
    id: 'collaboration',
    question: 'How do you collaborate with frontend and Git workflows on live teams?',
    proofCitation: 'Swagger-documented REST contracts & PR reviews — 18+ production releases',
    responses: {
      Professional:
        'I coordinate closely with frontend engineers by locking Swagger request and response schemas ahead of UI implementation, enabling parallel sprint delivery without payload surprises. Across Git, I rely on focused feature branches, peer pull-request reviews, and structured verification across 18+ production releases.',
      'Direct & Technical':
        'API contracts live in Swagger specs first—status codes, validation shapes, and pagination envelopes stay frozen so React integration never blocks on backend guesswork. Code ships through scoped Git branches with rebase hygiene and crisp PR reviews across 18+ releases.',
      'Confident & Executive':
        'Fast delivery comes down to contract discipline and clean release habits. By standardizing Swagger API schemas before sprints and holding tight pull-request reviews in Git, our cross-functional squads shipped 18+ production releases with minimal integration friction.',
      'Friendly & Conversational':
        'I like syncing early with frontend developers around clear Swagger payload examples so nobody wastes sprint time guessing field shapes. In Git, I keep pull requests small, self-contained, and well-tested—which helped us ship 18+ smooth production releases together.'
    }
  }
];

export default function HomeToneSandbox() {
  const [selectedTone, setSelectedTone] = useState('Professional');
  const [selectedQuestionId, setSelectedQuestionId] = useState('latency');
  const shouldReduceMotion = useReducedMotion();

  const activeQuestion =
    RECRUITER_QUESTIONS.find((item) => item.id === selectedQuestionId) || RECRUITER_QUESTIONS[0];
  const activeResponse =
    activeQuestion.responses[selectedTone] || activeQuestion.responses.Professional;

  return (
    <section
      aria-labelledby="tone-sandbox-heading"
      className="relative z-20 bg-[#F7F8FC] dark:bg-[#0B0E17] border-t border-[#E2E5F0] dark:border-[#23293D] py-20 lg:py-28 transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 mb-3.5">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>LIVE VOICE CALIBRATION</span>
          </div>

          <h2
            id="tone-sandbox-heading"
            className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight"
          >
            Same Verified Facts. Four Distinct Voices.
          </h2>

          <p className="font-sans text-sm sm:text-base text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-3">
            Click any speaking tone and recruiter question below to preview how your Digital Twin adapts delivery without fabricating a single metric.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mt-10 items-stretch">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] p-5 sm:p-6 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]">
            <div className="space-y-6">
              <div>
                <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] mb-3">
                  SELECT SPEAKING TONE
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="Select speaking tone">
                  {SPEAKING_TONES.map((tone) => {
                    const isActive = selectedTone === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSelectedTone(tone.id)}
                        className={`text-left rounded-xl px-3.5 py-3 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                          isActive
                            ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0] shadow-xs'
                            : 'bg-[#EEF0F8] hover:bg-[#E5E8F5] text-[#111322] border-[#E2E5F0] hover:border-[#CFD4E6] dark:bg-[#1B2032] dark:hover:bg-[#232940] dark:text-[#F4F6FB] dark:border-[#23293D] dark:hover:border-[#323A54]'
                        }`}
                      >
                        <span className="block font-sans text-xs sm:text-sm font-semibold leading-snug">
                          {tone.label}
                        </span>
                        <span
                          className={`block font-mono text-[10px] mt-1 ${
                            isActive
                              ? 'text-[#E2E5F0] dark:text-[#0B0E17]/80'
                              : 'text-[#6E748F] dark:text-[#7A819E]'
                          }`}
                        >
                          {tone.cadence}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-5 border-t border-[#E2E5F0] dark:border-[#23293D]">
                <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] mb-3">
                  ASK A RECRUITER QUESTION
                </span>

                <div className="space-y-2.5" role="group" aria-label="Ask a recruiter question">
                  {RECRUITER_QUESTIONS.map((item) => {
                    const isActive = selectedQuestionId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSelectedQuestionId(item.id)}
                        className={`w-full text-left rounded-xl px-3.5 py-3 border transition-all cursor-pointer flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                          isActive
                            ? 'bg-white dark:bg-[#131724] border-[#2D295E] dark:border-[#8DB9F0] border-l-[3px] text-[#111322] dark:text-[#F4F6FB]'
                            : 'bg-[#EEF0F8] hover:bg-[#E5E8F5] text-[#4E536B] border-[#E2E5F0] hover:border-[#CFD4E6] dark:bg-[#1B2032] dark:hover:bg-[#232940] dark:text-[#A3A9C2] dark:border-[#23293D] dark:hover:border-[#323A54]'
                        }`}
                      >
                        <MessageSquare
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            isActive
                              ? 'text-[#2D295E] dark:text-[#8DB9F0]'
                              : 'text-[#6E748F] dark:text-[#7A819E]'
                          }`}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="font-sans text-xs sm:text-sm font-medium leading-snug">
                          {item.question}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E5F0] dark:border-[#23293D]">
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 font-sans text-xs sm:text-sm font-semibold text-[#2D295E] hover:text-[#201C47] dark:text-[#8DB9F0] dark:hover:text-[#A3C7F4] transition-colors group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                <span>Calibrate with your own PDF</span>
                <ArrowRight
                  className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] overflow-hidden flex flex-col justify-between shadow-[0_14px_40px_-20px_rgba(17,19,34,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)]">
            <div>
              <div className="border-b border-[#E2E5F0] dark:border-[#23293D] px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandLogo className="w-7 h-7" />
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
                      Manav Patel &middot; Digital Twin
                    </p>
                    <p className="font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E] truncate">
                      /twin/manav-patel
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 shrink-0">
                  {selectedTone}
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-4">
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] mb-1.5">
                    VISITOR ASKED
                  </span>
                  <p className="font-sans text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] leading-relaxed">
                    &ldquo;{activeQuestion.question}&rdquo;
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#2D295E] dark:text-[#8DB9F0]">
                    STAR-GROUNDED RESPONSE
                  </span>

                  <div className="min-h-[120px] sm:min-h-[108px]" aria-live="polite">
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={`${selectedTone}-${selectedQuestionId}`}
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={
                          shouldReduceMotion
                            ? { duration: 0.08 }
                            : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                        }
                        className="font-sans text-sm sm:text-[15px] text-[#111322] dark:text-[#F4F6FB] leading-relaxed"
                      >
                        {activeResponse}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                <FileCheck2
                  className="w-4 h-4 text-[#D98263] dark:text-[#F5B69E] shrink-0 mt-0.5 sm:mt-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="font-mono text-[11px] text-[#4E536B] dark:text-[#A3A9C2] leading-snug">
                  <span className="font-bold text-[#111322] dark:text-[#F4F6FB]">SOURCE PROOF:</span>{' '}
                  {activeQuestion.proofCitation}
                </p>
              </div>

              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30 shrink-0">
                100% PDF Grounded
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
