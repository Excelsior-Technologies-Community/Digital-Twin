import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GitBranch,
  ArrowRight,
  UploadCloud,
  Cpu,
  Radio,
  FileText,
  UserCheck,
  Search,
  ShieldCheck,
  PanelRightOpen,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import MarketingLayout from '../components/MarketingLayout';

export default function HowItWorks() {
  const shouldReduceMotion = useReducedMotion();
  const [activePerspective, setActivePerspective] = useState('candidates');
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const candidateSteps = [
    {
      num: '01',
      icon: UploadCloud,
      title: 'Upload & Configure',
      description: 'Drop any standard PDF resume up to 5 MB. Select your speaking persona tone (Professional, Direct & Technical, Confident & Executive, or Friendly & Conversational) to calibrate dialogue posture.'
    },
    {
      num: '02',
      icon: Cpu,
      title: 'Semantic Gemini Extraction',
      description: 'The ingestion pipeline parses raw document vectors into structured technical competencies, chronological achievements, leadership highlights, and a collision-free public URL slug.'
    },
    {
      num: '03',
      icon: Radio,
      title: 'Command Center & 3D Graph',
      description: 'Explore your interactive 3D competency graph mapped across engineering domains. Monitor inbound recruiter interactions live through the synchronized Activity Feed.'
    },
    {
      num: '04',
      icon: FileText,
      title: 'Customize & Export A4',
      description: 'Switch between Modern and Classic templates, adjust executive accent palettes, live quick-edit your executive summary and key highlights, and generate vector-perfect printable A4 documents.'
    }
  ];

  const recruiterSteps = [
    {
      num: '01',
      icon: UserCheck,
      title: 'Open Direct Twin Link',
      description: 'Access any candidate’s verified persona via their public URL. No authentication, sign-ups, or recruiter platform paywalls required to begin evaluation.'
    },
    {
      num: '02',
      icon: Search,
      title: 'One-Click Guided Inquiries',
      description: 'Trigger fast inquiries using pre-curated chips or ask targeted architectural, leadership, and system design questions directly through the borderless composer.'
    },
    {
      num: '03',
      icon: ShieldCheck,
      title: 'STAR-Grounded Responses',
      description: 'Every statement is structured through Situation, Task, Action, and Result formatting, rooted deterministically in verified resume text without hallucinations.'
    },
    {
      num: '04',
      icon: PanelRightOpen,
      title: 'Inspect Verified Credentials',
      description: 'Slide open the Verified Credentials drawer at any point during dialogue to cross-reference the candidate’s executive bio and technical competencies in real time.'
    }
  ];

  const pipelineNodes = [
    {
      label: 'Input Stage',
      title: 'PDF Document Buffer',
      tech: 'Multer memory storage & pdf-parse vector stream'
    },
    {
      label: 'Reasoning Engine',
      title: 'Gemini AI Synthesis',
      tech: 'Structured JSON schema parsing & STAR prompt grounding'
    },
    {
      label: 'Data Persistence',
      title: 'MySQL Relational Store',
      tech: 'Sequelize twin records, analytics & conversation history'
    },
    {
      label: 'Interactive Surface',
      title: '3D WebGL & Chat Persona',
      tech: 'Three.js force graph clusters & live recruiter dialogue'
    }
  ];

  const faqs = [
    {
      question: 'How does the AI avoid making up skills or fake metrics?',
      answer: 'The system uses strict instruction boundary grounding. When synthesizing responses, the Gemini model is restricted strictly to the candidate’s verified resume facts. If an inquiry asks about engineering skills or experiences not documented in the dossier, the digital twin candidly clarifies that the domain is outside the candidate’s documented background.'
    },
    {
      question: 'Do recruiters need to create an account to interview my Digital Twin?',
      answer: 'No. Each activated twin generates a unique public slug (such as /twin/candidate-name-1234). Recruiters and hiring managers can open the link directly on desktop or mobile, interact with the AI representative, and inspect verified credentials without registering or logging in.'
    },
    {
      question: 'Does the 3D Skill Graph work for non-technical resumes too?',
      answer: 'Yes. While the spatial graph includes pre-calibrated clusters for technical domains (Frontend, Backend, AI/Data, Cloud, and System Design), the node generator dynamically extracts competencies and organizational leadership areas from any uploaded resume text.'
    },
    {
      question: 'Can I edit my summary or skills before downloading the A4 PDF?',
      answer: 'Yes. The Resume Builder includes a live Quick-Edit Accordion and Mobile Edit Drawer. You can refine your executive bio, add or remove competency tags, change accent themes, and see changes reflect instantly on the A4 stage before exporting.'
    },
    {
      question: 'Can I see what questions recruiters are asking my Twin?',
      answer: 'Yes. Your candidate Command Center includes a Live Recruiter Activity Feed that logs visitor questions, AI responses, and engagement timestamps, allowing you to gauge recruiter interest trends.'
    }
  ];

  const toggleFaq = (index) => {
    setOpenFaqIndex((prev) => (prev === index ? null : index));
  };

  const stepsToDisplay = activePerspective === 'candidates' ? candidateSteps : recruiterSteps;

  return (
    <MarketingLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16 sm:space-y-24">
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold tracking-wider uppercase bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 select-none">
            <GitBranch className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>SYSTEM WORKFLOW</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight leading-tight">
            From Static PDF to Interactive Digital Proxy
          </h1>

          <p className="font-sans text-base sm:text-lg text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
            One single resume upload powers three synchronized representations: an interactive 3D competency graph, a 24/7 grounded recruiter interview agent, and an executive A4 document studio.
          </p>
        </section>

        <section className="space-y-8">
          <div className="flex items-center justify-center">
            <div
              role="group"
              aria-label="Choose perspective"
              className="inline-flex flex-wrap sm:flex-nowrap justify-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs max-w-full"
            >
              <button
                type="button"
                onClick={() => setActivePerspective('candidates')}
                aria-pressed={activePerspective === 'candidates'}
                className={`min-h-[44px] px-4 py-2.5 sm:px-5 rounded-xl text-xs sm:text-sm font-sans font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                  activePerspective === 'candidates'
                    ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                    : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032]'
                }`}
              >
                For Candidates
              </button>
              <button
                type="button"
                onClick={() => setActivePerspective('recruiters')}
                aria-pressed={activePerspective === 'recruiters'}
                className={`min-h-[44px] px-4 py-2.5 sm:px-5 rounded-xl text-xs sm:text-sm font-sans font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                  activePerspective === 'recruiters'
                    ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                    : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032]'
                }`}
              >
                For Recruiters
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activePerspective}
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6"
            >
              {stepsToDisplay.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.title}
                    className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] rounded-2xl p-6 sm:p-7 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 tracking-wider uppercase">
                          Phase {step.num}
                        </span>
                        <div
                          aria-hidden="true"
                          className="w-9 h-9 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] flex items-center justify-center border border-[#E2E5F0] dark:border-[#23293D]"
                        >
                          <Icon className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                      </div>

                      <h2 className="text-base sm:text-lg font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                        {step.title}
                      </h2>

                      <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </section>

        <section className="space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block">
              ARCHITECTURE PIPELINE
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              End-to-End Data Synthesis Path
            </h2>
          </div>

          <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 sm:p-8 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
              {pipelineNodes.map((node, i) => (
                <div key={node.title} className="flex flex-col justify-between space-y-3 relative">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-[#2D295E] dark:text-[#8DB9F0] uppercase tracking-wider block mb-1">
                      {node.label}
                    </span>
                    <h3 className="text-sm sm:text-base font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                      {node.title}
                    </h3>
                    <p className="font-sans text-xs text-[#6E748F] dark:text-[#7A819E] mt-1.5 leading-relaxed">
                      {node.tech}
                    </p>
                  </div>
                  {i < pipelineNodes.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 text-[#6E748F] dark:text-[#7A819E]"
                    >
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-6 max-w-3xl mx-auto">
          <div className="text-center space-y-2">
            <span className="text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block">
              FREQUENTLY ASKED QUESTIONS
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              Questions &amp; Answers
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.question}
                  className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] rounded-2xl overflow-hidden shadow-2xs transition-colors"
                >
                  <button
                    type="button"
                    id={`faq-trigger-${index}`}
                    onClick={() => toggleFaq(index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${index}`}
                    className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span className="font-display font-bold text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] leading-snug tracking-tight">
                      {faq.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] flex items-center justify-center shrink-0 border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB]"
                    >
                      <ChevronDown
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#2D295E] dark:text-[#8DB9F0]' : ''
                        }`}
                      />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-panel-${index}`}
                        role="region"
                        aria-labelledby={`faq-trigger-${index}`}
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: 'easeInOut' }}
                      >
                        <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-3 font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed border-t border-[#E2E5F0] dark:border-[#23293D]">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] rounded-2xl p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] transition-colors">
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Ready to see your resume as a living digital proxy?
              </h3>
              <p className="font-sans text-xs text-[#6E748F] dark:text-[#7A819E] mt-0.5">
                Upload your PDF document to synthesize your 3D graph and public chat link.
              </p>
            </div>
            <Link
              to="/studio"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold rounded-xl shadow-xs transition-all active:scale-[0.98] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>Launch Studio</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </MarketingLayout>
  );
}
