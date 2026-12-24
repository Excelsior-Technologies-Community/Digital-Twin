import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useSEO } from '../hooks/useSEO';
import { getRateLimitMessage, isRateLimitError } from '../utils/rateLimit';
import {
  Check,
  Printer,
  ChevronDown,
  RotateCcw,
  Pencil,
  Plus,
  X,
  CloudUpload,
  Loader2,
  AlertCircle,
  RefreshCw,
  UploadCloud
} from 'lucide-react';
import ModernTemplate from '../components/templates/ModernTemplate';
import ClassicTemplate from '../components/templates/ClassicTemplate';

const ACCENT_PALETTES = [
  { id: 'slate', name: 'Executive Slate', hex: '#1D2B3A' },
  { id: 'terracotta', name: 'Terracotta Studio', hex: '#B25B3E' },
  { id: 'emerald', name: 'Emerald Tech', hex: '#047857' },
  { id: 'charcoal', name: 'Charcoal Minimalist', hex: '#334155' }
];

function SkillInputRow({ value, error, onChange, onSubmit, surfaceClassName, wrapperClassName = '', inputId }) {
  return (
    <div className={`space-y-1.5 ${wrapperClassName}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex items-center gap-2"
      >
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={onChange}
          placeholder="Add skill or highlight..."
          aria-label="Add skill or highlight"
          aria-invalid={Boolean(error)}
          className={`dt-input-sunlight ${surfaceClassName.includes('EEF0F8') ? 'dt-input-soft ' : ''}flex-1 min-w-0 ${surfaceClassName} border rounded-xl px-3 py-2 text-xs text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] outline-none font-sans ${
            error
              ? 'dt-input-error border-rose-400 dark:border-rose-500/60'
              : 'border-[#E2E5F0] dark:border-[#23293D]'
          }`}
        />
        <button
          type="submit"
          aria-label="Add Skill"
          className={`bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] p-2 rounded-xl transition-all duration-150 ease-out active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
            !value.trim() ? 'opacity-65' : ''
          }`}
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </form>
      {error && (
        <p
          role="alert"
          aria-live="assertive"
          className="text-[11px] font-medium text-rose-700 dark:text-rose-300 px-0.5 leading-snug"
        >
          {error}
        </p>
      )}
    </div>
  );
}

const parseSkills = (rawSkills) => {
  let candidateList = [];
  if (Array.isArray(rawSkills)) {
    candidateList = rawSkills;
  } else if (typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          candidateList = parsed;
        } else {
          candidateList = trimmed.split(',');
        }
      } catch {
        candidateList = trimmed.split(',');
      }
    }
  }

  const seenLower = new Set();
  const normalized = [];
  for (const entry of candidateList) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seenLower.has(lower)) continue;
    seenLower.add(lower);
    normalized.push(trimmed);
  }
  return normalized;
};

const safeGetStorageItem = (key) => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorageItem = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

const formatLoadTwinError = (error) => {
  const status = error?.response?.status;
  const backendMsg = error?.response?.data?.message || error?.response?.data?.error;
  const rawMsg = typeof backendMsg === 'string' ? backendMsg.trim() : '';

  if (status === 504 || error?.code === 'ECONNABORTED') {
    return {
      title: 'Request Timed Out',
      message: 'Loading your resume data took too long. Please retry.',
      canRetry: true
    };
  }

  if (error?.isNotFound) {
    return {
      title: 'Resume Not Found',
      message: 'We could not locate resume details for this Digital Twin.',
      canRetry: false
    };
  }

  if (!error?.response) {
    return {
      title: 'Server Unreachable',
      message: 'Cannot reach the server. Check your internet connection or ensure the backend is running.',
      canRetry: true
    };
  }

  if (status === 400) {
    return {
      title: 'Invalid Twin Link',
      message: rawMsg || 'This Digital Twin identifier is invalid. Please return to Studio or Dashboard.',
      canRetry: false
    };
  }

  if (status === 404) {
    return {
      title: 'Resume Not Found',
      message: rawMsg || 'This Digital Twin resume could not be found. It may have been removed or the URL is incorrect.',
      canRetry: false
    };
  }

  if (isRateLimitError(error)) {
    return {
      title: 'Too Many Requests',
      message: getRateLimitMessage(error, 'load this resume'),
      canRetry: true
    };
  }

  return {
    title: 'Unable to Load Resume',
    message: rawMsg || 'Failed to load resume data. Please try again.',
    canRetry: true
  };
};

const formatSaveTwinError = (err) => {
  const status = err?.response?.status;
  const backendMsg = err?.response?.data?.message || err?.response?.data?.error;
  const rawMsg = typeof backendMsg === 'string' ? backendMsg.trim() : '';

  if (status === 401 || status === 403) {
    return 'Edit session expired or unauthorized. Local PDF export still works.';
  }
  if (status === 504 || err?.code === 'ECONNABORTED') {
    return 'Saving changes timed out. Local PDF export still works, or retry saving.';
  }
  if (!err?.response) {
    return 'Cannot reach the server. Your local edits and PDF export still work.';
  }
  if (status === 400) {
    return rawMsg || 'Invalid resume fields. Check summary length and skill entries.';
  }
  if (isRateLimitError(err)) {
    return getRateLimitMessage(err, 'save your edits');
  }
  return rawMsg || 'Unable to save changes right now. Please try again.';
};

const ResumeBuilder = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const [twinData, setTwinData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const [template, setTemplate] = useState('modern');
  const [zoomMode, setZoomMode] = useState('fit');
  const [accentColor, setAccentColor] = useState('#1D2B3A');
  const [openAccordion, setOpenAccordion] = useState('summary');
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);

  const [editedSummary, setEditedSummary] = useState('');
  const [editedSkills, setEditedSkills] = useState([]);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [skillInputError, setSkillInputError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(null);

  const [availableWidth, setAvailableWidth] = useState(() => {
    if (typeof window !== 'undefined') {
      return Math.min(794, Math.max(260, window.innerWidth - 48));
    }
    return 794;
  });
  const [viewportHeight, setViewportHeight] = useState(() => {
    if (typeof window !== 'undefined') return window.innerHeight;
    return 900;
  });
  const [viewportWidth, setViewportWidth] = useState(() => {
    if (typeof window !== 'undefined') return window.innerWidth;
    return 1200;
  });
  const [stageTop, setStageTop] = useState(140);
  const [sheetHeight, setSheetHeight] = useState(1123);

  const stageRef = useRef(null);
  const previewStageRef = useRef(null);
  const dotRafRef = useRef(null);
  const dotPointerRef = useRef({ x: -999, y: -999 });
  const resumeRef = useRef(null);
  const drawerRef = useRef(null);
  const saveTimerRef = useRef(null);
  const isSavingRef = useRef(false);
  const isMountedRef = useRef(true);
  const saveAbortRef = useRef(null);

  const resolvedSlug = twinData?.publicSlug || slug;

  useSEO({
    title: 'A4 Resume Builder — Digital Twin',
    description:
      'Customize your resume summary, verified skills, and Classic or Modern A4 print layouts.',
    path: resolvedSlug ? `/digital-twin/${resolvedSlug}/resume-builder` : '/resume-builder',
    noindex: true,
  });

  const editToken = useMemo(() => {
    if (!resolvedSlug) {
      return null;
    }
    return safeGetStorageItem(`twinEditToken:${resolvedSlug}`) || null;
  }, [resolvedSlug]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (saveAbortRef.current) {
        saveAbortRef.current.abort();
        saveAbortRef.current = null;
      }
      if (dotRafRef.current !== null) {
        cancelAnimationFrame(dotRafRef.current);
        dotRafRef.current = null;
      }
    };
  }, []);

  const handlePreviewPointerMove = (e) => {
    const container = previewStageRef.current;
    if (!container) return;
    dotPointerRef.current.x = e.clientX;
    dotPointerRef.current.y = e.clientY;
    if (dotRafRef.current !== null) return;
    dotRafRef.current = requestAnimationFrame(() => {
      dotRafRef.current = null;
      const node = previewStageRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const x = dotPointerRef.current.x - rect.left;
      const y = dotPointerRef.current.y - rect.top;
      node.style.setProperty('--dt-dot-x', `${x}px`);
      node.style.setProperty('--dt-dot-y', `${y}px`);
      node.style.setProperty('--dt-dot-active', '1');
    });
  };

  const handlePreviewPointerLeave = () => {
    if (dotRafRef.current !== null) {
      cancelAnimationFrame(dotRafRef.current);
      dotRafRef.current = null;
    }
    const container = previewStageRef.current;
    if (!container) return;
    container.style.setProperty('--dt-dot-active', '0');
  };

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const fetchTwinData = async () => {
      if (!slug) {
        if (isMounted) {
          setLoadError({
            title: 'Missing Resume Identifier',
            message: 'No Digital Twin identifier was provided in this URL.',
            canRetry: false
          });
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      setLoadError(null);
      try {
        const response = await api.get(`/twins/${slug}`, { signal: controller.signal });
        const data = response.data?.twin || response.data;
        if (isMounted && !controller.signal.aborted) {
          if (data && typeof data === 'object') {
            setTwinData(data);
          } else {
            const notFoundErr = new Error('Resume data not found');
            notFoundErr.isNotFound = true;
            throw notFoundErr;
          }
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
          console.error('Error fetching twin data for resume:', error);
        }
        if (isMounted) {
          const formatted = formatLoadTwinError(error);
          setLoadError(formatted);
          toast.error(formatted.message);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    fetchTwinData();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [slug, retryTick]);

  useEffect(() => {
    if (twinData && typeof twinData === 'object') {
      const rawBio =
        twinData.bio ||
        twinData.summary ||
        twinData.parsedResume?.summary ||
        twinData.parsedResume?.bio ||
        '';
      const initialBio = typeof rawBio === 'string' ? rawBio : '';
      const initialSkillsList = parseSkills(twinData.skills ?? twinData.parsedResume?.skills ?? []);
      setEditedSummary(initialBio);
      setEditedSkills(initialSkillsList);
    }
  }, [twinData]);

  const originalSummary = useMemo(() => {
    const rawBio =
      twinData?.bio ||
      twinData?.summary ||
      twinData?.parsedResume?.summary ||
      twinData?.parsedResume?.bio ||
      '';
    return typeof rawBio === 'string' ? rawBio : '';
  }, [twinData]);

  const originalSkills = useMemo(() => {
    return parseSkills(twinData?.skills ?? twinData?.parsedResume?.skills ?? []);
  }, [twinData]);

  const hasEdits = useMemo(() => {
    if (!twinData) return false;
    if (editedSummary !== originalSummary) return true;
    if (editedSkills.length !== originalSkills.length) return true;
    return editedSkills.some((s, idx) => s !== originalSkills[idx]);
  }, [twinData, editedSummary, editedSkills, originalSummary, originalSkills]);

  useEffect(() => {
    if (!hasEdits) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasEdits]);

  const handleBackToDashboard = () => {
    if (
      hasEdits &&
      !window.confirm('You have unsaved resume edits. Leave without saving to your Digital Twin?')
    ) {
      return;
    }
    navigate('/digital-twin', {
      state: {
        twin: twinData,
        resumeData: twinData,
        updatedAt: Date.now()
      }
    });
  };

  const handleResetEdits = () => {
    setEditedSummary(originalSummary);
    setEditedSkills(originalSkills);
    setNewSkillInput('');
    setSkillInputError('');
    toast.success('Reverted to saved resume data.');
  };

  const handleAddSkill = () => {
    const trimmed = newSkillInput.trim();
    if (!trimmed) {
      setSkillInputError('Enter a skill name first.');
      return;
    }
    const alreadyExists = editedSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (alreadyExists) {
      setSkillInputError('This skill is already listed.');
      return;
    }
    setEditedSkills((prev) => [...prev, trimmed]);
    setNewSkillInput('');
    setSkillInputError('');
  };

  const handleRemoveSkill = (indexToRemove) => {
    setEditedSkills((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSaveToTwin = async () => {
    if (!editToken || !resolvedSlug || isSavingRef.current || isSaving) return;

    const trimmedBio = editedSummary.trim();
    if (!trimmedBio) {
      const msg = 'Executive summary cannot be empty.';
      setSaveFeedback({ type: 'error', message: msg });
      toast.error(msg);
      return;
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (saveAbortRef.current) {
      saveAbortRef.current.abort();
    }
    const controller = new AbortController();
    saveAbortRef.current = controller;

    isSavingRef.current = true;
    setIsSaving(true);
    setSaveFeedback(null);

    try {
      const response = await api.patch(
        `/twins/${resolvedSlug}`,
        {
          bio: trimmedBio,
          skills: editedSkills,
        },
        {
          headers: {
            Authorization: `Bearer ${editToken}`,
          },
          signal: controller.signal,
        }
      );

      if (!isMountedRef.current || controller.signal.aborted) return;

      const updatedTwin = response.data?.twin;
      if (response.data?.success && updatedTwin) {
        setTwinData(updatedTwin);
        const syncedSlug = updatedTwin.publicSlug || updatedTwin.id || resolvedSlug;
        if (syncedSlug) {
          safeSetStorageItem('activeTwinSlug', String(syncedSlug));
        }
        if (safeGetStorageItem('activeTwin') !== null) {
          try {
            safeSetStorageItem('activeTwin', JSON.stringify(updatedTwin));
          } catch {}
        }
        const successMsg = 'Changes synced to your Digital Twin & 3D Skill Graph.';
        setSaveFeedback({ type: 'success', message: successMsg });
        toast.success(successMsg);
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null;
          if (isMountedRef.current) {
            setSaveFeedback(null);
          }
        }, 4000);
      } else {
        throw new Error(response.data?.message || 'Unable to save changes right now. Please try again.');
      }
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      if (import.meta.env.DEV) {
        console.error('Error saving edits to twin:', err);
      }
      if (isMountedRef.current) {
        const errorMsg = formatSaveTwinError(err);
        setSaveFeedback({ type: 'error', message: errorMsg });
        toast.error(errorMsg);
      }
    } finally {
      if (saveAbortRef.current === controller) {
        saveAbortRef.current = null;
      }
      isSavingRef.current = false;
      if (isMountedRef.current && !controller.signal.aborted) {
        setIsSaving(false);
      }
    }
  };

  const effectiveResumeData = useMemo(() => {
    if (!twinData) return null;
    return {
      ...twinData,
      bio: editedSummary,
      summary: editedSummary,
      skills: editedSkills,
      parsedResume: twinData.parsedResume
        ? {
            ...twinData.parsedResume,
            bio: editedSummary,
            summary: editedSummary,
            skills: editedSkills,
          }
        : undefined,
    };
  }, [twinData, editedSummary, editedSkills]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const getContentWidth = (el) => {
      if (!el) return 0;
      if (typeof window === 'undefined' || !window.getComputedStyle) return el.clientWidth;
      const styles = window.getComputedStyle(el);
      const padLeft = parseFloat(styles.paddingLeft) || 0;
      const padRight = parseFloat(styles.paddingRight) || 0;
      return Math.max(0, el.clientWidth - padLeft - padRight);
    };

    const updateMeasurements = () => {
      if (stageRef.current) {
        const width = getContentWidth(stageRef.current);
        if (width > 0) setAvailableWidth(width);
        const rect = stageRef.current.getBoundingClientRect();
        const scrollTop = typeof window !== 'undefined' ? (window.scrollY || 0) : 0;
        setStageTop(rect.top + scrollTop);
      }
      if (resumeRef.current) {
        const height = resumeRef.current.offsetHeight || resumeRef.current.scrollHeight;
        if (height > 0) setSheetHeight(height);
      }
      if (typeof window !== 'undefined') {
        setViewportHeight(window.innerHeight);
        setViewportWidth(window.innerWidth);
      }
    };

    updateMeasurements();

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === stage) {
          const width = entry.contentRect.width;
          if (width > 0) setAvailableWidth(width);
          const rect = stage.getBoundingClientRect();
          const scrollTop = typeof window !== 'undefined' ? (window.scrollY || 0) : 0;
          setStageTop(rect.top + scrollTop);
        } else if (entry.target === resumeRef.current) {
          const height = resumeRef.current?.offsetHeight || entry.contentRect.height;
          if (height > 0) setSheetHeight(height);
        }
      }
    });

    observer.observe(stage);
    if (resumeRef.current) {
      observer.observe(resumeRef.current);
    }

    const handleResize = () => {
      updateMeasurements();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [twinData, template, effectiveResumeData]);

  useEffect(() => {
    if (!isEditDrawerOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isEditDrawerOpen]);

  useFocusTrap(isEditDrawerOpen, drawerRef, () => setIsEditDrawerOpen(false));

  const isMobile = viewportWidth < 768;
  const isDesktopOrTablet = !isMobile;
  const widthScale = availableWidth / 794;

  let fitScale;
  if (isDesktopOrTablet) {
    const availableHeight = Math.max(320, viewportHeight - Math.max(stageTop, 140) - 32);
    const heightScale = availableHeight / (sheetHeight || 1123);
    fitScale = Math.min(1, Math.max(0.35, Math.min(widthScale, heightScale)));
  } else {
    fitScale = Math.min(1, Math.max(0.35, widthScale));
  }

  const activeScale = isMobile
    ? fitScale
    : zoomMode === '75'
      ? 0.75
      : zoomMode === '100'
        ? 1
        : fitScale;

  const handlePrint = useReactToPrint({
    contentRef: resumeRef,
    documentTitle: `${effectiveResumeData?.name || 'Resume'}_Digital_Twin`,
    pageStyle: `
      @page {
        size: A4 portrait;
        margin: 12mm;
      }
      @media print {
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          height: auto !important;
          overflow: visible !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      }
    `,
    onAfterPrint: () => {
      toast.success('Resume PDF generated successfully');
    },
    onPrintError: () => {
      toast.error('Failed to generate resume PDF. Please try again.');
    }
  });

  const onDownloadClick = () => {
    if (!twinData) {
      toast.error('Resume data is still loading.');
      return;
    }
    toast.info('Preparing PDF document...');
    handlePrint();
  };

  const toggleAccordion = (sectionId) => {
    setOpenAccordion((prev) => (prev === sectionId ? null : sectionId));
  };

  if (isLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading Resume Studio"
        className="min-h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col md:flex-row font-sans transition-colors"
      >
        <span className="sr-only">Loading Resume Studio...</span>

        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-[#131724] border-b border-[#E2E5F0] dark:border-[#23293D]">
          <div className="h-5 w-32 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
          <div className="h-9 w-9 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
        </div>

        <aside className="hidden md:flex md:w-[272px] lg:w-[340px] xl:w-[360px] bg-white dark:bg-[#131724] p-5 lg:p-6 border-r border-[#E2E5F0] dark:border-[#23293D] flex-col shrink-0 gap-5">
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            <div className="h-9 w-9 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
          </div>

          <div className="h-7 w-40 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />

          <div className="space-y-2">
            <div className="h-3 w-28 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            <div className="h-11 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            <div className="h-11 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
          </div>

          <div className="flex-1 space-y-3">
            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
              <div className="h-3 w-32 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
              <div className="h-24 w-full rounded-xl bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5">
              <div className="h-4 w-36 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5">
              <div className="h-4 w-28 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="h-11 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            <div className="h-12 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
          </div>
        </aside>

        <main className="flex-1 min-w-0 flex flex-col items-center p-4 sm:p-6 md:p-8 gap-5">
          <div className="hidden md:flex items-center gap-2">
            <div className="h-10 w-56 rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] animate-pulse motion-reduce:animate-none" />
            <div className="h-10 w-14 rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] animate-pulse motion-reduce:animate-none" />
          </div>

          <div className="w-full max-w-[540px] aspect-[794/1123] bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-sm shadow-sm dark:shadow-black/30 p-6 sm:p-10 space-y-6">
            <div className="space-y-2.5 pb-5 border-b border-[#E2E5F0] dark:border-[#23293D]">
              <div className="h-7 w-2/3 rounded-md bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-4 w-1/2 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-3/4 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            </div>

            <div className="space-y-2.5">
              <div className="h-3.5 w-36 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-11/12 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-4/5 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            </div>

            <div className="space-y-3">
              <div className="h-3.5 w-32 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-20 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-6 w-24 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-6 w-16 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-6 w-28 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="h-3.5 w-28 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-16 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="h-16 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (loadError || !twinData) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col font-sans text-[#111322] dark:text-[#F4F6FB] transition-colors">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-white dark:bg-[#131724] border-b border-[#E2E5F0] dark:border-[#23293D]">
          <button
            type="button"
            onClick={() => navigate('/digital-twin')}
            className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-xl"
          >
            &larr; Back to Dashboard
          </button>
          <ThemeToggle />
        </div>
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#131724] border border-rose-200 dark:border-rose-800/60 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm dark:shadow-black/25">
            <div aria-hidden="true" className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6 text-rose-700 dark:text-rose-300" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h1 className="text-xl font-display font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB]">
              {loadError?.title || 'Resume Unavailable'}
            </h1>
            <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
              {loadError?.message || 'Unable to load resume data for this Digital Twin.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {loadError?.canRetry !== false && (
                <button
                  type="button"
                  onClick={() => setRetryTick((prev) => prev + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98] min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/digital-twin')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
              >
                <span>Back to Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
              >
                <UploadCloud className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                <span>Back to Studio</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col md:flex-row font-sans text-[#111322] dark:text-[#F4F6FB] overflow-x-clip pb-28 md:pb-0 relative transition-colors print:block print:min-h-0 print:h-auto print:overflow-visible print:pb-0 print:bg-white">
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-[#131724] border-b border-[#E2E5F0] dark:border-[#23293D] sticky top-0 z-30 print:hidden">
        <button
          type="button"
          onClick={handleBackToDashboard}
          aria-label="Back to Dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] transition-colors min-h-[44px] min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-xl shrink-0"
        >
          &larr; Back to Dashboard
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono font-bold text-[10px] text-[#111322] dark:text-[#F4F6FB] uppercase tracking-widest hidden xs:inline">
            Resume Builder
          </span>
          <ThemeToggle />
        </div>
      </div>

      <div className="hidden md:flex md:sticky md:top-0 md:h-[100dvh] md:overflow-y-auto w-full md:w-[272px] lg:w-[340px] xl:w-[360px] bg-white dark:bg-[#131724] p-5 lg:p-6 border-r border-[#E2E5F0] dark:border-[#23293D] shadow-sm dark:shadow-black/25 flex-col shrink-0 print:hidden">
        <div className="flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={handleBackToDashboard}
            aria-label="Back to Dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-xl"
          >
            &larr; Back to Dashboard
          </button>
          <ThemeToggle />
        </div>

        <div className="mb-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl sm:text-2xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              Resume Builder
            </h1>
            {hasEdits && (
              <button
                type="button"
                onClick={handleResetEdits}
                title="Reset to Original"
                aria-label="Reset to Original"
                className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[32px] font-mono text-[10px] uppercase tracking-widest font-bold text-[#8C3F24] hover:text-[#111322] dark:text-[#F5B69E] dark:hover:text-[#FFF1EB] transition-colors py-1 px-2.5 rounded-xl hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
          {hasEdits && (
            <div className="flex items-center">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                Unsaved edits
              </span>
            </div>
          )}
        </div>

        <div className="mb-5">
          <span
            id="desktop-template-label"
            className="block font-mono text-[10px] sm:text-[11px] font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest mb-2.5"
          >
            Select Template
          </span>
          <div role="group" aria-labelledby="desktop-template-label" className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setTemplate('modern')}
              aria-pressed={template === 'modern'}
              className={`py-2.5 px-3.5 rounded-xl border text-left font-sans font-medium text-xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724] ${
                template === 'modern'
                  ? 'border-[#2D295E] dark:border-[#8DB9F0] bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-sm'
                  : 'border-[#E2E5F0] bg-[#EEF0F8] text-[#111322] dark:border-[#23293D] dark:bg-[#1B2032] dark:text-[#A3A9C2] hover:bg-[#E5E8F5] hover:border-[#CFD4E6] dark:hover:bg-[#232940] dark:hover:border-[#323A54]'
              }`}
            >
              Modern (Executive Theme)
            </button>
            <button
              type="button"
              onClick={() => setTemplate('classic')}
              aria-pressed={template === 'classic'}
              className={`py-2.5 px-3.5 rounded-xl border text-left font-sans font-medium text-xs transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724] ${
                template === 'classic'
                  ? 'border-[#2D295E] dark:border-[#8DB9F0] bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-sm'
                  : 'border-[#E2E5F0] bg-[#EEF0F8] text-[#111322] dark:border-[#23293D] dark:bg-[#1B2032] dark:text-[#A3A9C2] hover:bg-[#E5E8F5] hover:border-[#CFD4E6] dark:hover:bg-[#232940] dark:hover:border-[#323A54]'
              }`}
            >
              Classic (Minimalist)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
          <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 transition-colors">
            <button
              type="button"
              onClick={() => toggleAccordion('summary')}
              aria-expanded={openAccordion === 'summary'}
              className="w-full flex items-center justify-between text-left font-mono font-bold text-[10px] sm:text-[11px] text-[#4E536B] dark:text-[#A3A9C2] uppercase tracking-widest py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-md"
            >
              <span>Executive Summary</span>
              <ChevronDown
                aria-hidden="true"
                strokeWidth={1.75}
                className={`w-4 h-4 text-[#6E748F] dark:text-[#7A819E] transition-transform duration-200 ${
                  openAccordion === 'summary' ? 'rotate-180 text-[#2D295E] dark:text-[#8DB9F0]' : ''
                }`}
              />
            </button>
            <AnimatePresence initial={false}>
              {openAccordion === 'summary' && (
                <motion.div
                  key="summary-content"
                  initial={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="pt-2.5 pb-1 px-1">
                    <textarea
                      id="desktop-summary-textarea"
                      aria-label="Executive Summary"
                      value={editedSummary}
                      onChange={(e) => setEditedSummary(e.target.value)}
                      placeholder="Write a concise executive summary..."
                      rows={4}
                      className="dt-input-sunlight w-full min-h-[110px] resize-y bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 text-xs leading-relaxed text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] outline-none font-sans"
                    />
                    <div className="flex items-center justify-between mt-1.5 px-0.5">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                        {editedSummary.length} characters
                      </span>
                      {editedSummary !== originalSummary && (
                        <button
                          type="button"
                          onClick={() => setEditedSummary(originalSummary)}
                          className="inline-flex items-center min-h-[36px] px-2.5 sm:min-h-[32px] font-mono text-[10px] uppercase tracking-widest font-bold text-[#2D295E] dark:text-[#8DB9F0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                        >
                          Revert
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 transition-colors">
            <button
              type="button"
              onClick={() => toggleAccordion('highlights')}
              aria-expanded={openAccordion === 'highlights'}
              className="w-full flex items-center justify-between text-left font-mono font-bold text-[10px] sm:text-[11px] text-[#4E536B] dark:text-[#A3A9C2] uppercase tracking-widest py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-md"
            >
              <span>Highlights &amp; Skills</span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB]">
                  {editedSkills.length}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className={`w-4 h-4 text-[#6E748F] dark:text-[#7A819E] transition-transform duration-200 ${
                    openAccordion === 'highlights' ? 'rotate-180 text-[#2D295E] dark:text-[#8DB9F0]' : ''
                  }`}
                />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {openAccordion === 'highlights' && (
                <motion.div
                  key="highlights-content"
                  initial={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="pt-2.5 pb-0.5 space-y-2.5">
                    <SkillInputRow
                      inputId="desktop-skill-input"
                      value={newSkillInput}
                      error={skillInputError}
                      onChange={(e) => {
                        setNewSkillInput(e.target.value);
                        if (skillInputError) setSkillInputError('');
                      }}
                      onSubmit={handleAddSkill}
                      surfaceClassName="bg-white dark:bg-[#131724]"
                    />

                    <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                      {editedSkills.map((skill, index) => (
                        <span
                          key={skill}
                          className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#A3A9C2] rounded-full px-3 py-1 text-xs font-sans inline-flex items-center gap-1.5"
                        >
                          <span className="truncate max-w-[130px]">{skill}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(index)}
                            aria-label={`Remove skill ${skill}`}
                            className="text-[#6E748F] hover:text-rose-700 dark:text-[#7A819E] dark:hover:text-rose-300 transition-colors min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center -mr-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                      {editedSkills.length === 0 && (
                        <p className="text-xs text-[#6E748F] dark:text-[#7A819E] italic py-1">
                          No skills added yet. Add some above.
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 transition-colors">
            <button
              type="button"
              onClick={() => toggleAccordion('palette')}
              aria-expanded={openAccordion === 'palette'}
              className="w-full flex items-center justify-between text-left font-mono font-bold text-[10px] sm:text-[11px] text-[#4E536B] dark:text-[#A3A9C2] uppercase tracking-widest py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded-md"
            >
              <span>Accent Palette</span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full border border-black/10 dark:border-white/20 shadow-xs"
                  style={{ backgroundColor: accentColor }}
                  title={ACCENT_PALETTES.find((p) => p.hex === accentColor)?.name}
                />
                <ChevronDown
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className={`w-4 h-4 text-[#6E748F] dark:text-[#7A819E] transition-transform duration-200 ${
                    openAccordion === 'palette' ? 'rotate-180 text-[#2D295E] dark:text-[#8DB9F0]' : ''
                  }`}
                />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {openAccordion === 'palette' && (
                <motion.div
                  key="palette-content"
                  initial={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: shouldReduceMotion ? 1 : 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="pt-2.5 pb-0.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                        Selected Palette
                      </span>
                      <span className="text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB]">
                        {ACCENT_PALETTES.find((p) => p.hex === accentColor)?.name || 'Custom'}
                      </span>
                    </div>
                    <div role="group" aria-label="Accent palette colors" className="flex items-center gap-1.5 pt-1">
                      {ACCENT_PALETTES.map((palette) => {
                        const isSelected = accentColor === palette.hex;
                        return (
                          <button
                            key={palette.id}
                            type="button"
                            onClick={() => setAccentColor(palette.hex)}
                            aria-label={`Select ${palette.name} accent color`}
                            title={palette.name}
                            aria-pressed={isSelected}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full transition-transform duration-150 ease-out hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            <span
                              style={{ backgroundColor: palette.hex }}
                              className={`w-6 h-6 rounded-full flex items-center justify-center relative ${
                                isSelected
                                  ? 'ring-2 ring-offset-2 ring-[#2D295E] dark:ring-[#8DB9F0] dark:ring-offset-[#131724] shadow-sm'
                                  : 'opacity-90 hover:opacity-100 ring-1 ring-black/10 dark:ring-white/15'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.25} aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {Boolean(editToken) && (
          <div className="mb-2.5 space-y-2">
            <button
              type="button"
              onClick={handleSaveToTwin}
              disabled={!hasEdits || isSaving}
              className="w-full bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] py-3 px-4 rounded-xl font-sans font-semibold text-xs shadow-sm transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <CloudUpload className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{isSaving ? 'Saving...' : 'Save Changes to Twin'}</span>
            </button>

            {saveFeedback && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl px-3 py-2 text-xs leading-snug border flex items-start gap-2 ${
                  saveFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                }`}
              >
                {saveFeedback.type === 'success' ? (
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{saveFeedback.message}</span>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onDownloadClick}
          className="bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] py-3.5 px-4 rounded-xl font-sans font-semibold text-sm shadow-sm transition-all duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
        >
          <Printer className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Download PDF</span>
        </button>

        <div className="mt-3 bg-[#EEF0F8] dark:bg-[#1B2032] rounded-xl p-3 text-xs text-[#4E536B] dark:text-[#A3A9C2] print:hidden border border-[#E2E5F0] dark:border-[#23293D]">
          <span className="leading-relaxed block">
            Recommended print setting: Margins: None &amp; Background Graphics: Enabled
          </span>
        </div>
      </div>

      <div
        ref={previewStageRef}
        onPointerMove={handlePreviewPointerMove}
        onPointerLeave={handlePreviewPointerLeave}
        className="relative isolate flex-1 min-w-0 flex flex-col bg-[#F7F8FC] dark:bg-[#0B0E17] p-3 sm:p-6 md:p-8 min-h-0 print:block print:h-auto print:overflow-visible print:p-0 print:bg-none print:bg-white print:w-full"
      >
        <div aria-hidden="true" className="dt-resume-dots-base" />
        <div aria-hidden="true" className="dt-resume-dots-mask">
          <div className="dt-resume-dots-cursor-light" />
        </div>
        <div className="relative z-10 w-full flex items-center justify-center gap-2.5 mb-2 sm:mb-4 print:hidden px-2 sm:px-4">
          <div role="group" aria-label="Zoom level" className="hidden md:inline-flex bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-1 items-center gap-1 shadow-xs">
            <button
              type="button"
              onClick={() => setZoomMode('fit')}
              aria-pressed={zoomMode === 'fit'}
              className={`px-3 py-1.5 rounded-xl text-xs font-sans font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                zoomMode === 'fit'
                  ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                  : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
              }`}
            >
              Fit Page
            </button>
            <button
              type="button"
              onClick={() => setZoomMode('75')}
              aria-pressed={zoomMode === '75'}
              className={`px-3 py-1.5 rounded-xl text-xs font-sans font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                zoomMode === '75'
                  ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                  : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
              }`}
            >
              75%
            </button>
            <button
              type="button"
              onClick={() => setZoomMode('100')}
              aria-pressed={zoomMode === '100'}
              className={`px-3 py-1.5 rounded-xl text-xs font-sans font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                zoomMode === '100'
                  ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                  : 'text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
              }`}
            >
              100%
            </button>
          </div>

          <span className="hidden md:inline-block font-mono text-[11px] font-bold tracking-wider text-[#6E748F] dark:text-[#7A819E] tabular-nums px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs">
            {Math.round(activeScale * 100)}%
          </span>

          <div className="flex md:hidden items-center gap-2">
            <div role="group" aria-label="Accent palette colors" className="flex items-center gap-0.5 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-1 py-0.5 shadow-xs">
              {ACCENT_PALETTES.map((palette) => {
                const isSelected = accentColor === palette.hex;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => setAccentColor(palette.hex)}
                    aria-label={`Select ${palette.name} accent color`}
                    title={palette.name}
                    aria-pressed={isSelected}
                    className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-full transition-transform duration-150 ease-out hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <span
                      style={{ backgroundColor: palette.hex }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        isSelected ? 'ring-2 ring-offset-1 ring-[#2D295E] dark:ring-[#8DB9F0]' : 'opacity-85'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={2.25} aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsEditDrawerOpen(true)}
              aria-label={hasEdits ? 'Edit Resume Content (Unsaved edits)' : 'Edit Resume Content'}
              aria-expanded={isEditDrawerOpen}
              aria-controls="quick-edit-drawer"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-[#131724] border rounded-xl text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] shadow-xs transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                hasEdits
                  ? 'border-[#D98263]/60 dark:border-[#F5B69E]/50 hover:border-[#D98263] dark:hover:border-[#F5B69E]'
                  : 'border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
              <span>{hasEdits ? 'Edit · Unsaved' : 'Edit'}</span>
            </button>
          </div>
        </div>

        <div
          ref={stageRef}
          className="relative z-10 w-full min-w-0 overflow-x-auto py-4 sm:py-6 px-4 sm:px-6 print:p-0 print:overflow-visible"
        >
          <div
            className="relative mx-auto shrink-0 print:!static print:!block print:!w-full print:!h-auto print:!m-0 transition-[width,height] duration-200"
            style={{
              width: `${Math.round(794 * activeScale)}px`,
              height: `${Math.round(sheetHeight * activeScale)}px`,
            }}
          >
            <div
              className="origin-top-left transform-gpu transition-transform duration-200 print:!static print:!block print:!transform-none print:!w-full print:!m-0 shadow-[0_20px_50px_-15px_rgba(17,19,34,0.14)] dark:shadow-[0_28px_70px_-15px_rgba(0,0,0,0.65)] ring-1 ring-[#E2E5F0] dark:ring-white/10 print:shadow-none print:ring-0 bg-white text-[#1D2B3A]"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '794px',
                transform: `scale(${activeScale})`,
                transformOrigin: 'top left',
              }}
            >
              {template === 'modern' ? (
                <ModernTemplate data={effectiveResumeData} accentColor={accentColor} ref={resumeRef} />
              ) : (
                <ClassicTemplate data={effectiveResumeData} accentColor={accentColor} ref={resumeRef} />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white dark:bg-[#131724] border-t border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between gap-2 sm:gap-3 md:hidden z-40 shadow-md dark:shadow-black/40 print:hidden">
        <div role="group" aria-label="Select resume template" className="flex items-center gap-1 bg-[#EEF0F8] dark:bg-[#1B2032] p-1 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
          <button
            type="button"
            onClick={() => setTemplate('modern')}
            aria-pressed={template === 'modern'}
            className={`min-h-[44px] px-2.5 xs:px-3.5 py-2 rounded-xl text-xs font-sans font-semibold transition-all duration-150 ease-out active:scale-95 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
              template === 'modern'
                ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                : 'text-[#4E536B] dark:text-[#7A819E] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
            }`}
          >
            Modern
          </button>
          <button
            type="button"
            onClick={() => setTemplate('classic')}
            aria-pressed={template === 'classic'}
            className={`min-h-[44px] px-2.5 xs:px-3.5 py-2 rounded-xl text-xs font-sans font-semibold transition-all duration-150 ease-out active:scale-95 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
              template === 'classic'
                ? 'bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] shadow-xs'
                : 'text-[#4E536B] dark:text-[#7A819E] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
            }`}
          >
            Classic
          </button>
        </div>

        {Boolean(editToken) && hasEdits && (
          <button
            type="button"
            onClick={handleSaveToTwin}
            disabled={isSaving}
            aria-label="Save changes to twin"
            className="min-h-[44px] px-3 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{isSaving ? 'Saving' : 'Save'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onDownloadClick}
          className="flex-1 min-w-0 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] py-2.5 px-3 xs:px-4 rounded-xl font-sans font-semibold text-xs shadow-sm transition-all duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          <Printer className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">
            {Boolean(editToken) && hasEdits ? (
              <>
                <span className="hidden min-[420px]:inline">Download </span>PDF
              </>
            ) : (
              'Download PDF'
            )}
          </span>
        </button>
      </div>

      <AnimatePresence>
        {isEditDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end print:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
              onClick={() => setIsEditDrawerOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 bg-[#111322]/45 dark:bg-[#0B0E17]/75"
            />

            <motion.div
              ref={drawerRef}
              id="quick-edit-drawer"
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-edit-drawer-title"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative w-full max-w-md bg-white dark:bg-[#131724] h-full shadow-xl dark:shadow-black/50 flex flex-col z-10 border-l border-[#E2E5F0] dark:border-[#23293D] outline-none"
            >
              <div className="p-4 sm:p-5 border-b border-[#E2E5F0] dark:border-[#23293D] flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1.5">
                  <h2
                    id="quick-edit-drawer-title"
                    className="font-display font-bold tracking-tight text-lg text-[#111322] dark:text-[#F4F6FB] truncate"
                  >
                    Quick Edit Resume
                  </h2>
                  {hasEdits && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                      Unsaved edits
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {hasEdits && (
                    <button
                      type="button"
                      onClick={handleResetEdits}
                      className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[32px] font-mono text-[10px] uppercase tracking-widest font-bold text-[#8C3F24] hover:text-[#111322] dark:text-[#F5B69E] dark:hover:text-[#FFF1EB] py-1 px-2.5 rounded-xl hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsEditDrawerOpen(false)}
                    aria-label="Close quick edit panel"
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#7A819E] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
                <div>
                  <label
                    htmlFor="drawer-summary-textarea"
                    className="block font-mono text-[10px] sm:text-[11px] font-bold text-[#4E536B] dark:text-[#A3A9C2] uppercase tracking-widest mb-2"
                  >
                    Executive Summary
                  </label>
                  <textarea
                    id="drawer-summary-textarea"
                    aria-label="Executive Summary"
                    value={editedSummary}
                    onChange={(e) => setEditedSummary(e.target.value)}
                    placeholder="Write a concise executive summary..."
                    rows={5}
                    className="dt-input-sunlight dt-input-soft w-full resize-y bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3 text-xs leading-relaxed text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] outline-none font-sans"
                  />
                  <div className="flex items-center justify-between mt-1.5 px-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                      {editedSummary.length} characters
                    </span>
                    {editedSummary !== originalSummary && (
                      <button
                        type="button"
                        onClick={() => setEditedSummary(originalSummary)}
                        className="inline-flex items-center min-h-[36px] px-2.5 sm:min-h-[32px] font-mono text-[10px] uppercase tracking-widest font-bold text-[#2D295E] dark:text-[#8DB9F0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                      >
                        Revert
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="drawer-skill-input"
                      className="block font-mono text-[10px] sm:text-[11px] font-bold text-[#4E536B] dark:text-[#A3A9C2] uppercase tracking-widest"
                    >
                      Key Highlights &amp; Skills
                    </label>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB]">
                      {editedSkills.length}
                    </span>
                  </div>

                  <SkillInputRow
                    inputId="drawer-skill-input"
                    value={newSkillInput}
                    error={skillInputError}
                    onChange={(e) => {
                      setNewSkillInput(e.target.value);
                      if (skillInputError) setSkillInputError('');
                    }}
                    onSubmit={handleAddSkill}
                    surfaceClassName="bg-[#EEF0F8] dark:bg-[#1B2032]"
                    wrapperClassName="mb-3"
                  />

                  <div className="flex flex-wrap gap-1.5 max-h-[200px] overflow-y-auto pr-1">
                    {editedSkills.map((skill, index) => (
                      <span
                        key={skill}
                        className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#A3A9C2] rounded-full px-3 py-1 text-xs font-sans inline-flex items-center gap-1.5"
                      >
                        <span className="truncate max-w-[150px]">{skill}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(index)}
                          aria-label={`Remove skill ${skill}`}
                          className="text-[#6E748F] hover:text-rose-700 dark:text-[#7A819E] dark:hover:text-rose-300 transition-colors min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center -mr-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                        >
                          <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                    {editedSkills.length === 0 && (
                      <p className="text-xs text-[#6E748F] dark:text-[#7A819E] italic py-1">
                        No skills added yet. Add some above.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2.5">
                {Boolean(editToken) && (
                  <>
                    {saveFeedback && (
                      <div
                        role="status"
                        aria-live="polite"
                        className={`rounded-xl px-3 py-2 text-xs leading-snug border flex items-start gap-2 ${
                          saveFeedback.type === 'success'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {saveFeedback.type === 'success' ? (
                          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span>{saveFeedback.message}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveToTwin}
                      disabled={!hasEdits || isSaving}
                      className="w-full bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] py-3 rounded-xl font-sans font-semibold text-xs shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <CloudUpload className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span>{isSaving ? 'Saving...' : 'Save Changes to Twin'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditDrawerOpen(false)}
                  className="w-full bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] py-3 rounded-xl font-sans font-semibold text-xs shadow-sm transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  Apply &amp; View Resume
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ResumeBuilder;
