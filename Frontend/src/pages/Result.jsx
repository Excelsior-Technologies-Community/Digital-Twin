import React, { Suspense, lazy, useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import AuthRequiredModal from '../components/AuthRequiredModal';
import { ScrollReveal, StaggerItem } from '../components/MotionReveal';
import StudioPersonaCard3D, { StudioScannerBeam } from '../components/StudioPersonaCard3D';

const HeroScene3D = lazy(() => import('../components/HeroScene3D'));
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useSEO } from '../hooks/useSEO';
import {
  extractRetryAfterSeconds,
  formatCooldownTime,
  getRateLimitMessage,
  isRateLimitError,
} from '../utils/rateLimit';
import {
  UploadCloud,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  X,
  FileCheck,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;
const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const BLOCKED_LEGACY_EXTENSIONS = new Set(['.docm', '.dotm', '.dot', '.rtf']);

const getResumeExtension = (selectedFile) => {
  const fileName = typeof selectedFile?.name === 'string' ? selectedFile.name.trim() : '';
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1) return '';
  return fileName.slice(lastDot).toLowerCase();
};

const getResumeFormatLabel = (selectedFile) => {
  const ext = getResumeExtension(selectedFile);
  if (ext === '.pdf') return 'PDF';
  if (ext === '.docx') return 'DOCX';
  const mime = typeof selectedFile?.type === 'string' ? selectedFile.type.toLowerCase() : '';
  if (mime === 'application/pdf') return 'PDF';
  if (mime === DOCX_MIME_TYPE) return 'DOCX';
  return 'FILE';
};

const INGESTION_STAGES = [
  'Verifying file security & resume structure',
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
                  <Loader2 className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] animate-spin motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
                        ? 'font-medium text-[#4E536B] dark:text-[#A3A9C2]'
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

const STUDIO_GROUNDING_SPECS = [
  {
    code: '01 / 5 MB IN-MEMORY BUFFER',
    title: 'PDF & DOCX Verification',
    description:
      'Accepts .pdf and .docx resumes up to 5 MB routed strictly through memory buffers with malware, macro, and resume-structure checks.'
  },
  {
    code: '02 / STRICT STAR GROUNDING',
    title: 'Deterministic Schema Synthesis',
    description:
      'Extracts career roles, up to 36 skills[], and calibrated dialogue posture without inventing metrics absent from your resume.'
  },
  {
    code: '03 / ZERO RAW FILE STORAGE',
    title: 'Unified Multi-Surface Sync',
    description:
      'Raw resume files are never saved to disk while immediately hydrating your 3D Skill Graph, public /twin/:slug chat, and A4 Resume Builder.'
  }
];

const formatCreateTwinError = (error) => {
  const data = error?.response?.data || {};
  const code = typeof data.code === 'string' ? data.code : '';
  const status = error?.response?.status;
  const backendMessage = data.message || data.error;
  const serverMessage = typeof backendMessage === 'string' ? backendMessage.trim() : '';

  if (error?.isAppError && error?.message) {
    return error.message;
  }

  if (!error?.response) {
    if (
      error?.code === 'ECONNABORTED' ||
      String(error?.message || '').toLowerCase().includes('timeout')
    ) {
      return 'Analysis timed out while reading your resume. Please try again in a moment.';
    }
    return 'Cannot reach the server. Check your internet connection or ensure the backend is running.';
  }

  switch (code) {
    case 'AUTH_REQUIRED':
      return serverMessage || 'Please sign in to upload and analyze your resume.';
    case 'SESSION_REVOKED':
      return serverMessage || 'Session expired. Please sign in again to upload your resume.';
    case 'UNSUPPORTED_FORMAT':
      return (
        serverMessage ||
        'Unsupported file format. Please upload a standard .pdf or .docx resume (legacy .doc and macro-enabled .docm files are blocked).'
      );
    case 'FILE_TOO_LARGE':
      return (
        serverMessage ||
        'Resume file exceeds the 5 MB limit. Please upload a smaller PDF or DOCX file.'
      );
    case 'UPLOAD_ERROR':
      return (
        serverMessage ||
        'Upload failed before verification. Please re-select your PDF or DOCX resume and try again.'
      );
    case 'SECURITY_REJECTED':
      return (
        serverMessage ||
        'Security check blocked this file because embedded scripts, macros, or active payloads are not allowed.'
      );
    case 'ARCHIVE_LIMIT_EXCEEDED':
      return (
        serverMessage ||
        'This DOCX archive exceeded safe decompression limits and was blocked for security.'
      );
    case 'ENCRYPTED_FILE':
      return (
        serverMessage ||
        'This file is password-protected. Please upload an unlocked PDF or DOCX resume.'
      );
    case 'PAGE_LIMIT_EXCEEDED':
      return (
        serverMessage ||
        'Resumes must be 10 pages or fewer. Please upload a concise PDF or DOCX resume.'
      );
    case 'NO_TEXT_CONTENT':
      return (
        serverMessage ||
        'We could not extract readable text from this file. Please upload a text-based PDF or DOCX resume, not a scanned image.'
      );
    case 'PARSE_FAILED':
      return (
        serverMessage ||
        'Could not read this file. Please upload a valid, non-corrupted PDF or DOCX resume.'
      );
    case 'PROMPT_INJECTION_DETECTED':
      return (
        serverMessage ||
        'Security check blocked suspicious instruction-override text detected inside the document.'
      );
    case 'NOT_A_RESUME':
      return (
        serverMessage ||
        'This file does not appear to be a resume. Please upload a valid PDF or DOCX resume.'
      );
    case 'AI_RATE_LIMITED':
      return getRateLimitMessage(error, 'analyze another resume');
    case 'AI_TIMEOUT':
      return 'Analysis timed out while reading your resume. Please try again in a moment.';
    case 'AI_UNAVAILABLE':
      return 'The AI analysis service is temporarily busy. Please try again shortly.';
    case 'AI_PARSE_ERROR':
      return 'We could not structure the extracted resume details this time. Please retry.';
    default:
      break;
  }

  if (status === 401) {
    return serverMessage || 'Please sign in to upload and analyze your resume.';
  }

  if (status === 413) {
    return 'Resume file exceeds the 5 MB limit. Please upload a smaller PDF or DOCX file.';
  }

  if (isRateLimitError(error)) {
    return getRateLimitMessage(error, 'analyze another resume');
  }

  if (status === 503) {
    return 'The AI analysis service is temporarily busy. Please try again shortly.';
  }

  if (status === 504) {
    return 'Analysis timed out while reading your resume. Please try again in a moment.';
  }

  if (status >= 500) {
    return 'We could not process this resume right now. Please try again shortly.';
  }

  if (status === 400 && serverMessage) {
    return serverMessage;
  }

  return serverMessage || 'An error occurred during upload. Please try again.';
};

export default function Result() {
  const location = useLocation();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const vaultScanCardRef = useRef(null);
  const staticScrollRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);
  const stageTimersRef = useRef([]);
  const uploadAbortRef = useRef(null);
  const { user, isAuthenticated, isInitializing, selectActiveTwin } = useAuth();
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  useSEO({
    title: 'Ingestion Studio — Digital Twin',
    description:
      'Upload a 5 MB PDF or DOCX resume to synthesize your 3D skill architecture, calibrated speaking persona, and shareable Digital Twin.',
    path: '/studio',
    noindex: true,
  });

  const [formData, setFormData] = useState({
    name: '',
    tone: 'Professional'
  });

  const [previewTone, setPreviewTone] = useState('Professional');

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadCooldownSeconds, setUploadCooldownSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState(null);
  const [activeStage, setActiveStage] = useState(0);
  const [mountHeroScene, setMountHeroScene] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [auth401Triggered, setAuth401Triggered] = useState(false);
  const showAuthModal =
    isAuthModalOpen && (auth401Triggered || (!isInitializing && (!isAuthenticated || !user)));

  const ensureAuthenticatedForUpload = () => {
    if (isInitializing) return false;
    if (!isAuthenticated || !user) {
      setAuth401Triggered(false);
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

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
    if (uploadCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setUploadCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [uploadCooldownSeconds]);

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
    if (!ensureAuthenticatedForUpload()) {
      e.target.value = '';
      return;
    }
    const selectedFile = e.target.files?.[0];
    validateAndSetFile(selectedFile);
  };

  const rejectSelectedFile = (message) => {
    setFileError(message);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    toast.error(message);
  };

  const validateAndSetFile = (selectedFile) => {
    if (!selectedFile) return;

    const ext = getResumeExtension(selectedFile);
    const mime = typeof selectedFile.type === 'string'
      ? selectedFile.type.split(';')[0].trim().toLowerCase()
      : '';

    if (ext === '.doc') {
      rejectSelectedFile(
        'Legacy .doc files are blocked for security. Please save your resume as .docx or .pdf.'
      );
      return;
    }

    if (BLOCKED_LEGACY_EXTENSIONS.has(ext)) {
      rejectSelectedFile(
        'Macro-enabled or legacy Word formats are not allowed. Please upload a standard .pdf or .docx resume.'
      );
      return;
    }

    const isSupported =
      ext === '.pdf' ||
      ext === '.docx' ||
      (!ext && (mime === 'application/pdf' || mime === DOCX_MIME_TYPE));

    if (!isSupported) {
      rejectSelectedFile('Only .pdf and .docx resume files are supported.');
      return;
    }

    if (selectedFile.size <= 0) {
      rejectSelectedFile(
        'This file is empty (0 bytes). Please choose a valid PDF or DOCX resume.'
      );
      return;
    }

    if (selectedFile.size > MAX_RESUME_SIZE_BYTES) {
      rejectSelectedFile(
        `File exceeds the 5 MB limit (${formatFileSize(selectedFile.size)} selected). Please upload a smaller PDF or DOCX resume.`
      );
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
    if (!ensureAuthenticatedForUpload()) return;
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
    if (!ensureAuthenticatedForUpload()) return;
    if (isSubmittingRef.current || uploadCooldownSeconds > 0) return;
    setErrorMsg(null);

    const candidateName = formData.name.trim();
    if (!candidateName) {
      const err = 'Please enter your full name.';
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    if (!file) {
      const err = 'Please upload your PDF or DOCX resume to initialize your Digital Twin.';
      setFileError(err);
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    if (file.size <= 0 || file.size > MAX_RESUME_SIZE_BYTES) {
      const err =
        file.size <= 0
          ? 'This file is empty (0 bytes). Please choose a valid PDF or DOCX resume.'
          : `File exceeds the 5 MB limit (${formatFileSize(file.size)} selected). Please upload a smaller PDF or DOCX resume.`;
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
      if (import.meta.env.DEV) {
        console.error('Upload Error:', error);
      }
      if (isMountedRef.current) {
        if (error?.response?.status === 401) {
          setAuth401Triggered(true);
          setIsAuthModalOpen(true);
        }
        if (isRateLimitError(error)) {
          setUploadCooldownSeconds(extractRetryAfterSeconds(error) || 60);
        }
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

  const selectedFileFormat = file ? getResumeFormatLabel(file) : 'FILE';

  const toneOptions = [
    { label: 'Professional', desc: 'STAR-method, formal & structured' },
    { label: 'Direct & Technical', desc: 'Architecture & code-focused' },
    { label: 'Confident & Executive', desc: 'Strategic outcomes & leadership' },
    { label: 'Friendly & Conversational', desc: 'Collaborative & approachable' }
  ];

  return (
    <MarketingLayout>
      {mountHeroScene && (
        <Suspense fallback={null}>
          <HeroScene3D scrollProgressRef={staticScrollRef} />
        </Suspense>
      )}

      <section className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 font-sans">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto lg:max-w-none grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start lg:items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] p-5 sm:p-6 lg:p-7 xl:p-8 rounded-2xl relative overflow-hidden flex flex-col h-full min-w-0">
            <div className="shrink-0">
              <div className="inline-flex items-center bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 px-3.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest mb-3 self-start">
                <span>Resume-to-AI Parser</span>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-display text-[#111322] dark:text-[#F4F6FB] font-bold tracking-tight mb-2">
                Initialize Your Digital Proxy
              </h1>
              <p className="font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mb-6">
                Upload your PDF or DOCX resume. Our ingestion engine verifies file safety, then extracts your achievements, project metrics, and technical expertise to ground your 24/7 AI persona.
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
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5 shrink-0"
              >
                Upload Resume (PDF or DOCX) <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="hidden"
                disabled={isSubmitting}
                id="resume-pdf-upload"
              />

              <div
                className="relative flex-1 flex flex-col justify-center min-h-[240px] py-2"
                style={{ perspective: '1200px' }}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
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
                        onClick={(e) => {
                          if (isSubmitting) return;
                          if (!ensureAuthenticatedForUpload()) {
                            e.preventDefault();
                            return;
                          }
                          fileInputRef.current?.click();
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting) {
                            e.preventDefault();
                            if (!ensureAuthenticatedForUpload()) return;
                            fileInputRef.current?.click();
                          }
                        }}
                        aria-label="Upload PDF or DOCX resume"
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

                        <UploadCloud
                          className={`w-7 h-7 text-[#2D295E] dark:text-[#8DB9F0] mx-auto mb-3.5 transition-transform duration-200 ${
                            isDragging ? '-translate-y-1 scale-105' : ''
                          }`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />

                        <h3 className="text-sm sm:text-base font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mb-1">
                          {isDragging ? 'Release to attach resume file' : 'Click to upload your PDF or DOCX Resume'}
                        </h3>
                        <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] max-w-sm mx-auto mb-4">
                          {isDragging
                            ? 'Drop document into the ingestion buffer'
                            : 'Drag and drop your document here, or browse from your device'}
                        </p>
                        <span className="inline-block text-[10px] font-mono font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] bg-[#EEF0F8] dark:bg-[#1B2032] px-3 py-1 rounded-full border border-[#E2E5F0] dark:border-[#23293D]">
                          PDF &amp; DOCX &middot; MAX 5MB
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
                        className="relative flex-1 flex flex-col justify-center cursor-default bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.1)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.55)] overflow-hidden min-h-[220px]"
                        style={{ transform: 'translateZ(0px)' }}
                      >
                        <StudioScannerBeam
                          isActive={isSubmitting}
                          containerRef={vaultScanCardRef}
                          shouldReduceMotion={shouldReduceMotion}
                        />

                        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <FileCheck className="w-5 h-5 shrink-0 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30">
                                {selectedFileFormat} READY &middot; SCANNED ON SUBMIT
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
                              onClick={(e) => {
                                if (isSubmitting) return;
                                if (!ensureAuthenticatedForUpload()) {
                                  e.preventDefault();
                                  return;
                                }
                                fileInputRef.current?.click();
                              }}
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
              <span>AI-Grounded Executive Synthesis</span>
              <span className="font-mono font-medium text-[11px] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                Semantic Extraction Ready
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] p-5 sm:p-6 lg:p-7 rounded-2xl relative overflow-hidden flex flex-col h-full min-w-0">
            <StudioPersonaCard3D
              name={formData.name}
              tone={formData.tone}
              file={file}
              fileFormat={selectedFileFormat}
              isSubmitting={isSubmitting}
            />

            <div className="space-y-5 shrink-0">
              <div>
                <label
                  htmlFor="name"
                  className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2"
                >
                  Full Candidate Name <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Manav Patel"
                  disabled={isSubmitting}
                  required
                  aria-invalid={!!(errorMsg && !formData.name.trim())}
                  className={`dt-input-sunlight w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                    errorMsg && !formData.name.trim()
                      ? 'dt-input-error border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 dark:placeholder:text-rose-300/70'
                      : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]'
                  }`}
                />
              </div>

              <div>
                <span
                  id="tone-selector-label"
                  className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5"
                >
                  Speaking Persona Tone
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
                        className={`min-w-0 text-left p-3 rounded-xl border transition-colors duration-150 text-xs h-full flex flex-col justify-between min-h-[72px] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                          isSelected
                            ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0] shadow-sm'
                            : 'bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] border-[#E2E5F0] dark:border-[#23293D] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54]'
                        }`}
                      >
                        <span className="font-display font-bold text-xs sm:text-sm mb-1 block w-full min-w-0 break-words tracking-tight">
                          {tone.label}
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
                disabled={isSubmitting || uploadCooldownSeconds > 0}
                className="w-full bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-semibold font-sans py-3.5 sm:py-4 min-h-[48px] rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 shadow-sm hover:shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Stage {activeStage + 1}/{INGESTION_STAGES.length} &middot; Synthesizing...</span>
                  </>
                ) : uploadCooldownSeconds > 0 ? (
                  <span>Retry in {formatCooldownTime(uploadCooldownSeconds)}</span>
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

        <div className="mt-12 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E2E5F0] dark:border-[#23293D] space-y-10 sm:space-y-12 relative z-10">
          <ScrollReveal distance={22} innerClassName="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#8C3F24] dark:text-[#F5B69E] uppercase tracking-widest block">
                  TONE CALIBRATION PREVIEW
                </span>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  Hear How Your Digital Twin Answers
                </h2>
              </div>

              <div
                role="group"
                aria-label="Tone calibration preview"
                className="flex flex-nowrap sm:flex-wrap items-center justify-start sm:justify-end gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0"
              >
                {toneOptions.map((tone) => {
                  const isPreviewActive = previewTone === tone.label;
                  return (
                    <button
                      key={tone.label}
                      type="button"
                      onClick={() => setPreviewTone(tone.label)}
                      aria-pressed={isPreviewActive}
                      className={`shrink-0 min-h-[40px] inline-flex items-center justify-center px-3.5 py-1.5 rounded-xl text-xs font-sans font-semibold border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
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
            </div>

            <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D]">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                    RECRUITER INQUIRY
                  </span>
                  <p className="text-sm sm:text-base font-display font-semibold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-0.5">
                    &ldquo;Tell me about a time you solved a major backend bottleneck.&rdquo;
                  </p>
                </div>

                {previewTone === formData.tone ? (
                  <span className="inline-flex items-center px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30 shrink-0 self-start sm:self-center">
                    Active in Workbench
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, tone: previewTone }));
                      toast.success(`Speaking tone set to ${previewTone}`);
                    }}
                    className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-mono text-[10px] font-bold uppercase tracking-widest bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] shadow-xs transition-all active:scale-[0.98] shrink-0 self-start sm:self-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span>Apply to Workbench</span>
                    <ArrowRight className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="min-h-[76px] flex items-center">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={previewTone}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: shouldReduceMotion ? 0.1 : 0.18, ease: 'easeOut' }}
                    className="font-sans text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] leading-relaxed"
                  >
                    {TONE_CALIBRATION_PREVIEWS[previewTone]}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="pt-3.5 border-t border-[#E2E5F0] dark:border-[#23293D] flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] text-[#4E536B] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D]">
                  STAR-METHOD FRAMING
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-[#EEF0F8] text-[#4E536B] border border-[#E2E5F0] dark:bg-[#1B2032] dark:text-[#A3A9C2] dark:border-[#23293D]">
                  SAME VERIFIED METRIC
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                  TONE: {previewTone.toUpperCase()}
                </span>
              </div>
            </div>
          </ScrollReveal>

          <div className="space-y-4">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
              GROUNDING &amp; INGESTION SPECIFICATION
            </span>
            <div className="rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E5F0] dark:divide-[#23293D] overflow-hidden shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
              {STUDIO_GROUNDING_SPECS.map((spec, idx) => (
                <StaggerItem
                  key={spec.code}
                  index={idx}
                  step={0.06}
                  maxDelay={0.18}
                  distance={20}
                  className="h-full min-w-0"
                  innerClassName="h-full p-5 sm:p-6 space-y-2.5"
                >
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                    {spec.code}
                  </span>
                  <h3 className="font-display font-bold text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                    {spec.title}
                  </h3>
                  <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    {spec.description}
                  </p>
                </StaggerItem>
              ))}
            </div>
          </div>
        </div>
      </section>

      <AuthRequiredModal
        isOpen={showAuthModal}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuth401Triggered(false);
        }}
        redirectTo={`${location.pathname}${location.search}`}
      />
    </MarketingLayout>
  );
}