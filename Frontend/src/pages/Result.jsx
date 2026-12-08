import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import HeroScene3D from '../components/HeroScene3D';
import StudioPersonaCard3D, { StudioScannerBeam } from '../components/StudioPersonaCard3D';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import {
  FileUp,
  UploadCloud,
  FileText,
  User,
  Sliders,
  ArrowRight,
  ArrowUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  FileCheck,
  Loader2,
  Cpu,
  Layers,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024;

const INGESTION_STAGES = [
  'Reading PDF document structure',
  'Extracting career history & core skills',
  'Calibrating AI recruiter voice & grounding',
  'Building 3D Skill Graph & Digital Twin'
];

const PARSING_PREVIEW_SECTIONS = [
  {
    key: 'summary',
    label: 'Summary',
    detail: 'Role context & core trajectory',
    barClass: 'bg-[#2D295E] dark:bg-[#8DB9F0]',
    times: [0, 0.14, 0.34, 0.72, 0.88, 1],
    scaleFrames: [0.25, 1, 0.85, 0.85, 1, 0.25],
    opacityFrames: [0.35, 1, 0.8, 0.8, 1, 0.35]
  },
  {
    key: 'metrics',
    label: 'Impact Metrics',
    detail: 'STAR outcomes & benchmarks',
    barClass: 'bg-[#D98263] dark:bg-[#F5B69E]',
    times: [0, 0.22, 0.42, 0.62, 0.78, 1],
    scaleFrames: [0.25, 1, 0.9, 0.9, 1, 0.25],
    opacityFrames: [0.35, 1, 0.85, 0.85, 1, 0.35]
  },
  {
    key: 'skills',
    label: 'Core Skills',
    detail: 'Verified domains & tooling',
    barClass: 'bg-[#2D295E] dark:bg-[#8DB9F0]',
    times: [0, 0.32, 0.5, 0.58, 0.7, 1],
    scaleFrames: [0.25, 1, 1, 1, 0.9, 0.25],
    opacityFrames: [0.35, 1, 1, 1, 0.85, 0.35]
  }
];

function IngestionProgressCard({ activeStage, shouldReduceMotion, className = '' }) {
  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.25 }}
      className={`overflow-hidden ${className}`}
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
            Ingestion Progress
          </span>
          <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E] tabular-nums">
            Step {activeStage + 1} of {INGESTION_STAGES.length}
          </span>
        </div>

        <div className="h-1.5 w-full bg-[#E2E5F0] dark:bg-[#23293D] rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#2D295E] dark:bg-[#8DB9F0] rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: `${((activeStage + 1) / INGESTION_STAGES.length) * 100}%` }}
            transition={shouldReduceMotion ? { duration: 0.1 } : { duration: 0.4, ease: 'easeOut' }}
          />
        </div>

        <div className="space-y-2 pt-0.5">
          {INGESTION_STAGES.map((stageText, idx) => {
            const isCompleted = idx < activeStage;
            const isActive = idx === activeStage;

            return (
              <div key={stageText} className="flex items-center gap-2.5 text-xs transition-colors">
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : isActive ? (
                  <span aria-hidden="true" className="relative flex items-center justify-center w-4 h-4 shrink-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] animate-pulse motion-reduce:animate-none"
                    />
                  </span>
                ) : (
                  <span aria-hidden="true" className="w-4 h-4 rounded-full border border-[#CFD4E6] dark:border-[#323A54] flex items-center justify-center shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6E748F]/50 dark:bg-[#7A819E]/50" />
                  </span>
                )}
                <span
                  className={
                    isActive
                      ? 'font-semibold text-[#111322] dark:text-[#F4F6FB]'
                      : isCompleted
                        ? 'font-medium text-[#059669] dark:text-[#34D399]'
                        : 'text-[#6E748F] dark:text-[#7A819E]'
                  }
                >
                  {stageText}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

const TONE_CALIBRATION_PREVIEWS = {
  Professional:
    'When our API gateway encountered tail-latency spikes under concurrent load, I profiled database read paths and introduced Redis caching alongside composite MySQL indexing. This reduced p99 API latency by 64% across 14 production services while preserving strict transactional consistency.',
  'Direct & Technical':
    'The bottleneck traced to unindexed N+1 joins and redundant serialization on hot endpoints. I added composite B-tree indexes, query batching, and write-through Redis invalidation, cutting p99 API latency by 64% and halving database CPU utilization at peak load.',
  'Confident & Executive':
    'I led the architectural turnaround of our core backend pipeline when latency threatened enterprise SLA renewals. By aligning engineering around targeted caching and index optimization, we reduced p99 API latency by 64% and unlocked reliable scale across 14 clusters.',
  'Friendly & Conversational':
    'That was a great cross-team challenge to solve together. Working closely with our infrastructure engineers, we dug into slow query logs, streamlined our data lookups, and layered in smart caching, bringing p99 API latency down by 64% and keeping everything responsive.'
};

const INGESTION_SPECS = [
  {
    icon: FileText,
    title: 'Format & Payload Limits',
    description:
      'Accepts application/pdf documents up to 5MB. Standard text-selectable vector PDFs exported from Docs, Word, LaTeX, or Figma deliver maximum extraction accuracy over flat scanned image PDFs.',
    pill: 'PDF · MAX 5MB'
  },
  {
    icon: Cpu,
    title: 'Structured Schema Extraction',
    description:
      'Gemini AI automatically normalizes unstructured resume text into structured bio, title, skills[], experience[], education[], and a collision-free /twin/:slug route.',
    pill: 'JSON SCHEMA NORMALIZED'
  },
  {
    icon: Layers,
    title: 'Unified 3-Surface Handoff',
    description:
      'One upload immediately hydrates your interactive 3D WebGL Skill Graph, 24/7 Recruiter Interview Chat, and print-ready A4 Resume Builder without re-entering data.',
    pill: 'GRAPH · CHAT · A4 STUDIO'
  }
];

const formatCreateTwinError = (error) => {
  const status = error?.response?.status;
  const backendMessage = error?.response?.data?.message || error?.response?.data?.error;
  const rawMessage = typeof backendMessage === 'string' ? backendMessage.trim() : '';

  if (
    status === 504 ||
    error?.code === 'ECONNABORTED' ||
    String(error?.message || '').toLowerCase().includes('timeout')
  ) {
    return 'Resume synthesis timed out. Please try again.';
  }

  if (error?.isAppError && error?.message) {
    return error.message;
  }

  if (!error?.response) {
    return 'Cannot reach the server. Check your internet connection or ensure the backend is running.';
  }

  if (status === 413) {
    return 'This PDF exceeds the maximum allowed file size. Please upload a smaller resume PDF.';
  }

  if (status === 429) {
    return rawMessage || 'Too many resume uploads right now. Please wait a few minutes and try again.';
  }

  if (status === 502) {
    return 'We could not extract structured career details from this PDF right now. Please try again shortly.';
  }

  if (status === 503) {
    return 'The AI synthesis engine is temporarily busy. Please wait a moment and retry.';
  }

  if (status === 400) {
    if (rawMessage) {
      const lower = rawMessage.toLowerCase();
      if (lower.includes('no selectable text') || lower.includes('scanned')) {
        return rawMessage;
      }
      if (lower.includes('text') || lower.includes('parse') || lower.includes('empty')) {
        return "We couldn't extract text from this PDF. Please ensure it's a digital text PDF, not a scanned image.";
      }
      return rawMessage;
    }
    return 'Invalid PDF or candidate details. Please verify your inputs and try again.';
  }

  return rawMessage || 'An error occurred during upload. Please try again.';
};

export default function Result() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const vaultScanCardRef = useRef(null);
  const staticScrollRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);
  const stageTimersRef = useRef([]);
  const uploadAbortRef = useRef(null);
  const { selectActiveTwin } = useAuth();
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const [formData, setFormData] = useState({
    name: '',
    tone: 'Professional'
  });

  const [previewTone, setPreviewTone] = useState('Professional');

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [activeStage, setActiveStage] = useState(0);

  const clearStageTimers = () => {
    stageTimersRef.current.forEach((id) => clearTimeout(id));
    stageTimersRef.current = [];
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearStageTimers();
      if (uploadAbortRef.current) {
        uploadAbortRef.current.abort();
        uploadAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    clearStageTimers();

    if (!isSubmitting) {
      setActiveStage(0);
      return;
    }

    setActiveStage(0);
    const t1 = setTimeout(() => {
      if (isMountedRef.current) setActiveStage(1);
    }, 2500);
    const t2 = setTimeout(() => {
      if (isMountedRef.current) setActiveStage(2);
    }, 7000);
    const t3 = setTimeout(() => {
      if (isMountedRef.current) setActiveStage(3);
    }, 13000);
    stageTimersRef.current = [t1, t2, t3];

    return () => {
      clearStageTimers();
    };
  }, [isSubmitting]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    validateAndSetFile(selectedFile);
  };

  const validateAndSetFile = (selectedFile) => {
    if (!selectedFile) return;

    const isPdf =
      selectedFile.type === 'application/pdf' ||
      selectedFile.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      const err = 'Unsupported file type. Please choose a valid PDF document (.pdf).';
      setFileError(err);
      setErrorMsg(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.error(err);
      return;
    }

    if (selectedFile.size <= 0) {
      const err = 'This PDF file is empty (0 bytes). Please choose a populated resume PDF.';
      setFileError(err);
      setErrorMsg(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.error(err);
      return;
    }

    if (selectedFile.size > MAX_PDF_SIZE_BYTES) {
      const err = `PDF exceeds the 5 MB limit (${formatFileSize(selectedFile.size)} selected). Please upload a smaller file.`;
      setFileError(err);
      setErrorMsg(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.error(err);
      return;
    }

    setFile(selectedFile);
    setFileError(null);
    setErrorMsg(null);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    validateAndSetFile(droppedFile);
  };

  const handleRemoveFile = (e) => {
    e.stopPropagation();
    setFile(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 KB';
    if (bytes >= 1048576) {
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    setErrorMsg(null);

    const candidateName = formData.name.trim();
    if (!candidateName) {
      const err = 'Please enter your full name.';
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    if (!file) {
      const err = 'Please upload your PDF resume to initialize your Digital Twin.';
      setFileError(err);
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    if (file.size <= 0 || file.size > MAX_PDF_SIZE_BYTES) {
      const err =
        file.size <= 0
          ? 'This PDF file is empty (0 bytes). Please choose a populated resume PDF.'
          : `PDF exceeds the 5 MB limit (${formatFileSize(file.size)} selected). Please upload a smaller file.`;
      setFileError(err);
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
    }
    const controller = new AbortController();
    uploadAbortRef.current = controller;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const submitData = new FormData();
      submitData.append('name', candidateName);
      submitData.append('tone', formData.tone);
      submitData.append('resumePdf', file);

      const response = await api.post('/twins/create', submitData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        signal: controller.signal
      });

      if (!isMountedRef.current || controller.signal.aborted) return;

      if (response.data?.success && response.data?.twin) {
        const twinData = response.data.twin;
        try {
          localStorage.setItem('activeTwinSlug', String(twinData.publicSlug || twinData.id || ''));
        } catch {}
        selectActiveTwin(twinData.publicSlug);
        if (response.data?.editToken && twinData.publicSlug) {
          try {
            localStorage.setItem(`twinEditToken:${twinData.publicSlug}`, response.data.editToken);
          } catch {}
        }
        toast.success('Digital Twin activated successfully');
        navigate('/digital-twin', { state: { resumeData: twinData } });
      } else {
        const appErr = new Error(response.data?.message || 'Failed to activate twin');
        appErr.isAppError = true;
        throw appErr;
      }
    } catch (error) {
      if (
        error?.code === 'ERR_CANCELED' ||
        error?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      console.error('Upload Error:', error);
      if (isMountedRef.current) {
        const errorMessage = formatCreateTwinError(error);
        setErrorMsg(errorMessage);
        toast.error(errorMessage);
      }
    } finally {
      clearStageTimers();
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
      }
      isSubmittingRef.current = false;
      if (isMountedRef.current && !controller.signal.aborted) {
        setIsSubmitting(false);
      }
    }
  };

  const toneOptions = [
    { label: 'Professional', desc: 'STAR-method, formal & structured' },
    { label: 'Direct & Technical', desc: 'Architecture & code-focused' },
    { label: 'Confident & Executive', desc: 'Strategic outcomes & leadership' },
    { label: 'Friendly & Conversational', desc: 'Collaborative & approachable' }
  ];

  return (
    <MarketingLayout>
      <HeroScene3D scrollProgressRef={staticScrollRef} />

      <section className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 font-sans">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto lg:max-w-none grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start lg:items-stretch">
          <div className="lg:col-span-7 bg-white/92 dark:bg-[#131724]/92 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] p-5 sm:p-6 lg:p-7 xl:p-8 rounded-2xl relative overflow-hidden flex flex-col h-full min-w-0">
            <div className="shrink-0">
              <div className="inline-flex items-center gap-2 bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 px-3.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest mb-3 self-start">
                <FileUp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Resume-to-AI Parser</span>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-display text-[#111322] dark:text-[#F4F6FB] font-bold tracking-tight mb-2">
                Initialize Your Digital Proxy
              </h1>
              <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mb-6">
                Upload your PDF resume. Our ingestion engine will automatically extract your achievements, project metrics, and technical expertise to ground your 24/7 AI persona.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" strokeWidth={1.75} aria-hidden="true" />
                  <p className="font-medium leading-relaxed">{errorMsg}</p>
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col justify-center">
              <label
                htmlFor="resume-pdf-upload"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5 flex items-center gap-1.5 shrink-0"
              >
                <FileText className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Upload PDF Resume <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                </span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
                disabled={isSubmitting}
                id="resume-pdf-upload"
              />

              <div className="relative flex-1 flex flex-col justify-center min-h-[240px] py-2" style={{ perspective: '1200px' }}>
                <div className="relative flex-1 flex flex-col justify-center" style={{ transformStyle: 'preserve-3d' }}>
                  <div
                    aria-hidden="true"
                    className="absolute inset-1 rounded-2xl bg-[#E5E8F5] dark:bg-[#0B0E17] border border-[#E2E5F0] dark:border-[#23293D] shadow-sm pointer-events-none transition-transform duration-300 ease-out"
                    style={{
                      transform: shouldReduceMotion
                        ? 'translateZ(-24px) translateY(6px)'
                        : isDragging
                          ? 'translateZ(-24px) translateY(10px) rotate(-1.8deg) scale(0.985)'
                          : file
                            ? 'translateZ(-24px) translateY(8px) rotate(-1deg) scale(0.985)'
                            : 'translateZ(-24px) translateY(5px) rotate(-0.5deg) scale(0.99)'
                    }}
                  />

                  <div
                    aria-hidden="true"
                    className="absolute inset-0.5 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] shadow-sm pointer-events-none transition-transform duration-300 ease-out"
                    style={{
                      transform: shouldReduceMotion
                        ? 'translateZ(-12px) translateY(3px)'
                        : isDragging
                          ? 'translateZ(-12px) translateY(6px) rotate(1.4deg) scale(0.99)'
                          : file
                            ? 'translateZ(-12px) translateY(4px) rotate(0.8deg) scale(0.99)'
                            : 'translateZ(-12px) translateY(3px) rotate(0.4deg) scale(0.995)'
                    }}
                  />

                  <AnimatePresence mode="wait">
                    {!file ? (
                      <motion.div
                        key="vault-dropzone"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        role="button"
                        tabIndex={isSubmitting ? -1 : 0}
                        aria-disabled={isSubmitting}
                        onClick={() => {
                          if (!isSubmitting) fileInputRef.current?.click();
                        }}
                        onKeyDown={(e) => {
                          if (e.target.closest('button')) return;
                          if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting) {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        aria-label="Upload PDF resume"
                        onDragEnter={handleDragEnter}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`relative flex-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] min-h-[220px] ${
                          fileError || (errorMsg && !file)
                            ? 'border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40'
                            : isDragging
                              ? 'border-[#2D295E] dark:border-[#8DB9F0] bg-[#EEF0F8] dark:bg-[#1B2032] shadow-md -translate-y-1 ring-2 ring-[#2D295E]/20 dark:ring-[#8DB9F0]/25'
                              : 'border-[#CFD4E6] dark:border-[#323A54] bg-white dark:bg-[#131724] hover:border-[#2D295E]/70 dark:hover:border-[#8DB9F0]/70 hover:bg-[#F7F8FC] dark:hover:bg-[#1B2032] shadow-xs'
                        }`}
                        style={{ transform: 'translateZ(0px)' }}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute top-3 left-3 w-3 h-3 border-t-2 border-l-2 transition-colors ${
                            isDragging ? 'border-[#2D295E] dark:border-[#8DB9F0]' : 'border-[#CFD4E6] dark:border-[#323A54]'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute top-3 right-3 w-3 h-3 border-t-2 border-r-2 transition-colors ${
                            isDragging ? 'border-[#2D295E] dark:border-[#8DB9F0]' : 'border-[#CFD4E6] dark:border-[#323A54]'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute bottom-3 left-3 w-3 h-3 border-b-2 border-l-2 transition-colors ${
                            isDragging ? 'border-[#2D295E] dark:border-[#8DB9F0]' : 'border-[#CFD4E6] dark:border-[#323A54]'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute bottom-3 right-3 w-3 h-3 border-b-2 border-r-2 transition-colors ${
                            isDragging ? 'border-[#2D295E] dark:border-[#8DB9F0]' : 'border-[#CFD4E6] dark:border-[#323A54]'
                          }`}
                        />

                        <div
                          aria-hidden="true"
                          className={`relative w-14 h-14 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border flex items-center justify-center mx-auto mb-3.5 shadow-sm transition-all duration-200 shrink-0 ${
                            isDragging
                              ? 'border-[#2D295E] dark:border-[#8DB9F0] -translate-y-1 scale-105'
                              : 'border-[#E2E5F0] dark:border-[#23293D]'
                          }`}
                        >
                          <UploadCloud className="w-6 h-6 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center shadow-xs">
                            <FileText className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                          </div>
                        </div>

                        <h3 className="text-sm sm:text-base font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mb-1">
                          {isDragging ? 'Release to Lock PDF Buffer' : 'Click to upload your PDF Resume'}
                        </h3>
                        <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] max-w-sm mx-auto mb-4">
                          {isDragging
                            ? 'Drop document into the ingestion buffer'
                            : 'Drag and drop your document here, or browse from your device'}
                        </p>
                        <span className="inline-block text-[10px] font-mono font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] bg-[#EEF0F8] dark:bg-[#1B2032] px-3 py-1 rounded-full border border-[#E2E5F0] dark:border-[#23293D]">
                          PDF ONLY &middot; MAX 5MB
                        </span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="vault-locked"
                        ref={vaultScanCardRef}
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.985 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="relative flex-1 flex flex-col justify-center bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.1)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.55)] overflow-hidden min-h-[220px]"
                        style={{ transform: 'translateZ(0px)' }}
                      >
                        <StudioScannerBeam
                          isActive={isSubmitting}
                          containerRef={vaultScanCardRef}
                          shouldReduceMotion={shouldReduceMotion}
                        />

                        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <div aria-hidden="true" className="w-11 h-11 rounded-xl bg-[#2D295E] dark:bg-[#8DB9F0] flex items-center justify-center text-white dark:text-[#0B0E17] shrink-0 shadow-xs">
                              <FileCheck className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>PDF BUFFER VERIFIED</span>
                              </span>
                              <h4
                                title={file.name}
                                className="text-sm sm:text-base font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate"
                              >
                                {file.name}
                              </h4>
                              <p className="text-xs font-mono text-[#6E748F] dark:text-[#7A819E]">
                                {formatFileSize(file.size)} &middot; Ready for semantic synthesis
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isSubmitting}
                              aria-label="Change uploaded resume"
                              className="text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] hover:text-[#2D295E] dark:hover:text-[#8DB9F0] hover:border-[#CFD4E6] dark:hover:border-[#323A54] px-3.5 py-2 min-h-[44px] bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] rounded-xl transition-colors shadow-2xs flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                            >
                              Change
                            </button>
                            <button
                              type="button"
                              onClick={handleRemoveFile}
                              disabled={isSubmitting}
                              aria-label="Remove uploaded file"
                              className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] border border-[#E2E5F0] dark:border-[#23293D] transition-colors flex items-center justify-center shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                              title="Remove file"
                            >
                              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <AnimatePresence>
                          {isSubmitting && (
                            <motion.div
                              key="parsing-preview-tracks"
                              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              transition={{ duration: shouldReduceMotion ? 0.1 : 0.25, ease: 'easeOut' }}
                              className="relative z-10 overflow-hidden"
                            >
                              <div className="mt-4 pt-3.5 border-t border-[#E2E5F0] dark:border-[#23293D] space-y-2">
                                {PARSING_PREVIEW_SECTIONS.map((section) => (
                                  <div
                                    key={section.key}
                                    className="flex items-stretch gap-2.5 rounded-lg bg-[#EEF0F8]/75 dark:bg-[#1B2032]/75 px-2.5 py-1.5"
                                  >
                                    <div
                                      aria-hidden="true"
                                      className="relative w-[2.5px] shrink-0 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] overflow-hidden my-0.5"
                                    >
                                      <motion.div
                                        initial={{ scaleY: shouldReduceMotion ? 1 : 0.25, opacity: shouldReduceMotion ? 0.95 : 0.35 }}
                                        animate={
                                          shouldReduceMotion
                                            ? { scaleY: 1, opacity: 0.95 }
                                            : {
                                                scaleY: section.scaleFrames,
                                                opacity: section.opacityFrames
                                              }
                                        }
                                        transition={
                                          shouldReduceMotion
                                            ? { duration: 0.1 }
                                            : {
                                                duration: 3.1,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                                times: section.times
                                              }
                                        }
                                        className={`w-full h-full rounded-full origin-top ${section.barClass}`}
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#111322] dark:text-[#F4F6FB]">
                                        {section.label}
                                      </span>
                                      <span className="font-sans text-[11px] text-[#4E536B] dark:text-[#A3A9C2] max-w-full truncate">
                                        {section.detail}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {fileError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mt-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" strokeWidth={1.75} aria-hidden="true" />
                  <p className="font-medium leading-relaxed">{fileError}</p>
                </div>
              )}

              <div className="hidden lg:block">
                <AnimatePresence>
                  {isSubmitting && (
                    <IngestionProgressCard
                      activeStage={activeStage}
                      shouldReduceMotion={shouldReduceMotion}
                      className="mt-4"
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-[#E2E5F0] dark:border-[#23293D] flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#4E536B] dark:text-[#A3A9C2] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>AI-Grounded Executive Synthesis</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono font-medium text-[11px] text-[#059669] dark:text-[#34D399] shrink-0">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#059669] dark:bg-[#34D399] animate-pulse motion-reduce:animate-none shrink-0" />
                <span>Semantic Extraction Ready</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white/92 dark:bg-[#131724]/92 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] p-5 sm:p-6 lg:p-7 rounded-2xl relative overflow-hidden flex flex-col h-full min-w-0">
            <StudioPersonaCard3D
              name={formData.name}
              tone={formData.tone}
              file={file}
              isSubmitting={isSubmitting}
            />

            <div className="space-y-5 shrink-0">
              <div>
                <label
                  htmlFor="name"
                  className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2 flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    Full Candidate Name <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                  </span>
                </label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Manav Patel"
                  disabled={isSubmitting}
                  required
                  aria-invalid={!!(errorMsg && !formData.name.trim())}
                  className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none ${
                    errorMsg && !formData.name.trim()
                      ? 'border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 dark:placeholder:text-rose-300/70 focus:ring-2 focus:ring-rose-500/25'
                      : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus:ring-2 focus:ring-[#2D295E]/20 dark:focus:ring-[#8DB9F0]/25'
                  }`}
                />
              </div>

              <div>
                <span
                  id="tone-selector-label"
                  className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5 flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Speaking Persona Tone</span>
                </span>
                <div
                  role="group"
                  aria-labelledby="tone-selector-label"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5"
                >
                  {toneOptions.map((tone) => {
                    const isSelected = formData.tone === tone.label;
                    return (
                      <button
                        key={tone.label}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setFormData((prev) => ({ ...prev, tone: tone.label }));
                          setPreviewTone(tone.label);
                        }}
                        aria-pressed={isSelected}
                        className={`min-w-0 text-left p-3 rounded-xl border transition-all duration-200 text-xs h-full flex flex-col justify-between min-h-[72px] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                          isSelected
                            ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0] shadow-sm'
                            : 'bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] hover:-translate-y-0.5'
                        }`}
                      >
                        <span className="font-display font-bold text-xs sm:text-sm mb-1 flex items-center justify-between gap-2 w-full min-w-0 tracking-tight">
                          <span className="min-w-0 break-words">{tone.label}</span>
                          {isSelected ? (
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-[#F5B69E] dark:bg-[#0B0E17] shrink-0"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full bg-[#CFD4E6] dark:bg-[#323A54] shrink-0"
                            />
                          )}
                        </span>
                        <span
                          className={
                            isSelected
                              ? 'text-[#E2E5F0] dark:text-[#111322] text-[11px] leading-snug'
                              : 'text-[#4E536B] dark:text-[#A3A9C2] text-[11px] leading-snug'
                          }
                        >
                          {tone.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-5 shrink-0">
              <button
                id="activate-twin-btn"
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-semibold font-sans py-3.5 sm:py-4 min-h-[48px] rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 shadow-sm hover:shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Stage {activeStage + 1}/{INGESTION_STAGES.length} &middot; Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <span>Activate Digital Twin</span>
                    <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </>
                )}
              </button>

              <div className="lg:hidden">
                <AnimatePresence>
                  {isSubmitting && (
                    <IngestionProgressCard
                      activeStage={activeStage}
                      shouldReduceMotion={shouldReduceMotion}
                      className="mt-3.5"
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </form>

        <div className="mt-16 sm:mt-20 pt-12 sm:pt-16 border-t border-[#E2E5F0] dark:border-[#23293D] space-y-14 sm:space-y-16 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block">
                TONE CALIBRATION PREVIEW
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Hear How Your Digital Twin Answers
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                Preview how each speaking posture shapes the delivery of the same verified resume metric without altering factual accuracy.
              </p>
            </div>

            <div
              role="group"
              aria-label="Tone calibration preview"
              className="flex flex-nowrap sm:flex-wrap items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0"
            >
              {toneOptions.map((tone) => {
                const isPreviewActive = previewTone === tone.label;
                return (
                  <button
                    key={tone.label}
                    type="button"
                    onClick={() => setPreviewTone(tone.label)}
                    aria-pressed={isPreviewActive}
                    className={`shrink-0 min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-full text-xs font-sans font-semibold border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                      isPreviewActive
                        ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0] shadow-xs'
                        : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:border-[#CFD4E6] dark:hover:border-[#323A54]'
                    }`}
                  >
                    {tone.label}
                  </button>
                );
              })}
            </div>

            <div className="bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 lg:p-8 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E5F0] dark:border-[#23293D]">
                <div className="flex items-start gap-3 min-w-0">
                  <div aria-hidden="true" className="w-8 h-8 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                      RECRUITER INQUIRY
                    </span>
                    <p className="text-sm sm:text-base font-display font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-0.5">
                      &ldquo;Tell me about a time you solved a major backend bottleneck.&rdquo;
                    </p>
                  </div>
                </div>

                {previewTone === formData.tone ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 shrink-0 self-start sm:self-center">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Active in Workbench</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, tone: previewTone }));
                      toast.success(`Speaking tone set to ${previewTone}`);
                    }}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] shadow-xs transition-all active:scale-[0.98] shrink-0 self-start sm:self-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span>Apply to Workbench</span>
                    <ArrowRight className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="min-h-[88px] flex items-center">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={previewTone}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="font-sans text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] leading-relaxed"
                  >
                    {TONE_CALIBRATION_PREVIEWS[previewTone]}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="pt-4 border-t border-[#E2E5F0] dark:border-[#23293D] flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] text-[#4E536B] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D]">
                  STAR-METHOD FRAMING
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                  SAME VERIFIED METRIC
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                  TONE: {previewTone.toUpperCase()}
                </span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            <div className="text-center max-w-xl mx-auto space-y-2">
              <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest block">
                INGESTION SPECIFICATIONS
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Built for Clean Semantic Parsing
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {INGESTION_SPECS.map((spec, idx) => {
                const Icon = spec.icon;
                return (
                  <div
                    key={spec.title}
                    className={`bg-white/95 dark:bg-[#131724]/95 backdrop-blur-md border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${
                      idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''
                    }`}
                  >
                    <div>
                      <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] flex items-center justify-center border border-[#E2E5F0] dark:border-[#23293D] mb-4">
                        <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <h3 className="font-display font-bold text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                        {spec.title}
                      </h3>
                      <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                        {spec.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="inline-block font-mono text-[10px] font-bold uppercase tracking-widest text-[#2D295E] dark:text-[#8DB9F0]">
                        {spec.pill}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#2D295E] dark:border-[#23293D] p-5 sm:p-6 lg:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-[0_20px_44px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#34D399]">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse motion-reduce:animate-none shrink-0" />
                <span>PRIVACY &amp; GROUNDING GUARANTEE</span>
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-white dark:text-[#F4F6FB] tracking-tight">
                In-Memory PDF Buffers. Strictly Fact-Bound AI.
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#E2E5F0] dark:text-[#A3A9C2] leading-relaxed">
                Uploaded resumes are streamed strictly through in-memory buffers (multer.memoryStorage) for text extraction. Raw binary PDF files are never persisted on disk, and all conversational answers stay anchored to your verified resume content.
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#EEF0F8] text-[#111322] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs sm:text-sm font-sans font-semibold transition-all active:scale-[0.98] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white dark:focus-visible:ring-[#8DB9F0] focus-visible:ring-offset-[#2D295E] dark:focus-visible:ring-offset-[#131724]"
            >
              <ArrowUp className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Back to Upload Workbench</span>
            </button>
          </motion.div>
        </div>
      </section>
    </MarketingLayout>
  );
}