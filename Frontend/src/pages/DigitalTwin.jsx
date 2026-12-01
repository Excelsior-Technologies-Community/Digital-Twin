import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';

const SkillGraph3D = React.lazy(() => import('../components/SkillGraph3D'));

import {
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Bot,
  UploadCloud,
  ShieldCheck,
  Zap,
  Radio,
  User,
  UserCheck,
  FileText,
  Sliders,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Clock,
  PanelRightClose,
  PanelRightOpen,
  Link2,
  Activity,
  Layers,
  Briefcase,
  GraduationCap,
  Mail,
  Phone,
  QrCode,
  Download,
  Search,
  X
} from 'lucide-react';

const parseJsonArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
};

const parseVerifiedSkills = (rawSkills) => {
  let candidateList = parseJsonArray(rawSkills);
  if (candidateList.length === 0 && typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed && !trimmed.startsWith('[')) {
      candidateList = trimmed.split(',');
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

const formatDigitalTwinError = (err) => {
  const status = err?.response?.status;
  const backendMsg = err?.response?.data?.message || err?.response?.data?.error;
  const rawMsg = typeof backendMsg === 'string' ? backendMsg.trim() : '';

  if (status === 504 || err?.code === 'ECONNABORTED') {
    return {
      title: 'Request Timed Out',
      message: 'Loading your Digital Twin took too long. Please retry.',
      canRetry: true
    };
  }

  if (err?.isNotFound) {
    return {
      title: 'Digital Twin Not Found',
      message: 'We could not locate this Digital Twin profile. Please upload your resume in Studio.',
      canRetry: false
    };
  }

  if (!err?.response) {
    return {
      title: 'Server Unreachable',
      message: 'Cannot reach the server. Check your internet connection or ensure the backend is running.',
      canRetry: true
    };
  }

  if (status === 400) {
    return {
      title: 'Invalid Profile Identifier',
      message: rawMsg || 'The stored Digital Twin identifier is invalid. Please upload a resume in Studio.',
      canRetry: false
    };
  }

  if (status === 404) {
    return {
      title: 'Digital Twin Not Found',
      message: rawMsg || 'This Digital Twin profile could not be found. It may have been removed.',
      canRetry: true
    };
  }

  if (status === 429) {
    return {
      title: 'Too Many Requests',
      message: rawMsg || 'Too many requests right now. Please pause briefly and try again.',
      canRetry: true
    };
  }

  return {
    title: 'Unable to Load Digital Twin',
    message: rawMsg || 'Something went wrong while loading your Digital Twin workspace. Please try again.',
    canRetry: true
  };
};

const formatAnalyticsError = (err) => {
  const status = err?.response?.status;
  const backendMsg = err?.response?.data?.message || err?.response?.data?.error;
  const rawMsg = typeof backendMsg === 'string' ? backendMsg.trim() : '';

  if (status === 504 || err?.code === 'ECONNABORTED') {
    return 'Refreshing recruiter analytics timed out. Please try again.';
  }
  if (!err?.response) {
    return 'Cannot reach the server to refresh recruiter analytics.';
  }
  if (status === 429) {
    return rawMsg || 'Too many refresh requests. Please pause briefly and retry.';
  }
  if (status === 400 || status === 404) {
    return rawMsg || 'Analytics records could not be found for this Digital Twin.';
  }
  return 'Failed to load analytics data. Please try again.';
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

const formatHistoryTimestamp = (value) => {
  if (!value) return 'Just now';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short'
  });
};

export default function DigitalTwin() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const stateResumeData = location.state?.twin || location.state?.resumeData;
  const navigationUpdatedAt = location.state?.updatedAt || 0;

  const [twinProfile, setTwinProfile] = useState(stateResumeData || null);
  const [chatHistory, setChatHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(!stateResumeData);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(true);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const qrWrapperRef = useRef(null);
  const qrModalRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const isMountedRef = useRef(true);
  const copyTimerRef = useRef(null);
  const analyticsAbortRef = useRef(null);
  const { toast } = useToast();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      if (analyticsAbortRef.current) {
        analyticsAbortRef.current.abort();
        analyticsAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isQrModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isQrModalOpen]);

  const fetchAnalytics = async (targetId, externalSignal) => {
    const idToUse = targetId || twinProfile?.resumeId || twinProfile?.publicSlug;
    if (!idToUse) return false;

    let localController = null;
    if (!externalSignal) {
      if (analyticsAbortRef.current) {
        analyticsAbortRef.current.abort();
      }
      localController = new AbortController();
      analyticsAbortRef.current = localController;
    }

    const activeSignal = externalSignal || localController.signal;

    if (isMountedRef.current && !activeSignal.aborted) {
      setIsLoadingHistory(true);
    }
    try {
      const res = await api.get(`/twins/analytics/${idToUse}`, { signal: activeSignal });
      if (isMountedRef.current && !activeSignal.aborted && res.data?.success) {
        setChatHistory(res.data.conversations || res.data.analytics || []);
        return true;
      }
      return false;
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || activeSignal.aborted) {
        return false;
      }
      console.warn('Could not load chat history:', err.message);
      if (isMountedRef.current) {
        toast.error(formatAnalyticsError(err));
      }
      return false;
    } finally {
      if (localController && analyticsAbortRef.current === localController) {
        analyticsAbortRef.current = null;
      }
      if (isMountedRef.current && !activeSignal.aborted) {
        setIsLoadingHistory(false);
      }
    }
  };

  const handleRefreshAnalytics = async () => {
    if (isRefreshingRef.current || isLoadingHistory) return;
    const targetId = twinProfile?.resumeId || resolvedSlug;
    if (!targetId) return;
    isRefreshingRef.current = true;
    try {
      const refreshed = await fetchAnalytics(targetId);
      if (refreshed && isMountedRef.current) {
        toast.success('Activity feed updated.');
      }
    } finally {
      isRefreshingRef.current = false;
    }
  };

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadTwinProfile = async () => {
      if (stateResumeData && typeof stateResumeData === 'object') {
        setTwinProfile(stateResumeData);
        setError(null);
        const initialSlug = stateResumeData.publicSlug || stateResumeData.slug || stateResumeData.id;
        if (initialSlug) {
          safeSetStorageItem('activeTwinSlug', String(initialSlug));
        }
        setIsLoading(false);

        const analyticsId =
          stateResumeData.resumeId || stateResumeData.publicSlug || stateResumeData.id;
        if (analyticsId) {
          fetchAnalytics(analyticsId, controller.signal);
        }

        const liveLookupSlug =
          stateResumeData.publicSlug ||
          stateResumeData.slug ||
          stateResumeData.resumeId ||
          stateResumeData.id ||
          safeGetStorageItem('activeTwinSlug');

        if (liveLookupSlug) {
          try {
            const res = await api.get(`/twins/${encodeURIComponent(liveLookupSlug)}`, {
              signal: controller.signal
            });
            if (isMounted && !controller.signal.aborted && res.data?.success && res.data?.twin) {
              const freshProfile = res.data.twin;
              setTwinProfile(freshProfile);
              const freshSlug = freshProfile.publicSlug || freshProfile.id;
              if (freshSlug) {
                safeSetStorageItem('activeTwinSlug', String(freshSlug));
              }
            }
          } catch (err) {
            if (
              err?.code === 'ERR_CANCELED' ||
              err?.name === 'CanceledError' ||
              controller.signal.aborted
            ) {
              return;
            }
          }
        }
        return;
      }

      const storedSlug = safeGetStorageItem('activeTwinSlug');
      if (storedSlug) {
        setIsLoading(true);
        setError(null);
        try {
          const res = await api.get(`/twins/${encodeURIComponent(storedSlug)}`, {
            signal: controller.signal
          });
          if (isMounted && !controller.signal.aborted && res.data?.success && res.data?.twin) {
            const profile = res.data.twin;
            setTwinProfile(profile);
            fetchAnalytics(
              profile.resumeId || profile.publicSlug || profile.id,
              controller.signal
            );
          } else if (isMounted && !controller.signal.aborted) {
            const notFoundErr = new Error('Digital Twin profile not found');
            notFoundErr.isNotFound = true;
            throw notFoundErr;
          }
        } catch (err) {
          if (
            err?.code === 'ERR_CANCELED' ||
            err?.name === 'CanceledError' ||
            controller.signal.aborted
          ) {
            return;
          }
          console.error('Error fetching stored twin profile:', err);
          if (isMounted) {
            setError(formatDigitalTwinError(err));
          }
        } finally {
          if (isMounted && !controller.signal.aborted) {
            setIsLoading(false);
          }
        }
        return;
      }

      if (isMounted) {
        setError({
          title: 'No Active Digital Twin Yet',
          message:
            'Upload your PDF resume in Studio to build an interactive 3D Skill Graph, shareable recruiter chat, and print-ready resume.',
          canRetry: false,
          isEmptyTwin: true
        });
        setIsLoading(false);
      }
    };

    loadTwinProfile();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [stateResumeData, navigationUpdatedAt, retryTick]);

  const publicLink =
    twinProfile?.publicSlug || twinProfile?.slug
      ? `${window.location.origin}/twin/${twinProfile.publicSlug || twinProfile.slug}`
      : 'Generating public twin link...';

  const handleCopyLink = async () => {
    if (!twinProfile?.publicSlug && !twinProfile?.slug) return;
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(publicLink);
      if (!isMountedRef.current) return;
      setCopied(true);
      toast.success('Public Twin link copied to clipboard.');
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        if (isMountedRef.current) {
          setCopied(false);
        }
      }, 2000);
    } catch {
      if (isMountedRef.current) {
        toast.error('Clipboard permission blocked. Copy the link manually from the share card.');
      }
    }
  };

  const getInitials = (fullName) => {
    if (typeof fullName !== 'string' || !fullName.trim()) return 'DT';
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const resolvedSlug = twinProfile?.publicSlug || twinProfile?.slug;

  useFocusTrap(Boolean(isQrModalOpen && resolvedSlug), qrModalRef, () => setIsQrModalOpen(false));

  const handleDownloadQr = () => {
    if (!resolvedSlug || !qrWrapperRef.current) return;
    const canvas = qrWrapperRef.current.querySelector('canvas');
    if (!canvas) {
      toast.error('QR code canvas is not ready yet.');
      return;
    }
    try {
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `${resolvedSlug}-digital-twin-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('QR pass downloaded as PNG.');
    } catch {
      toast.error('Unable to export QR image.');
    }
  };

  const filteredChatHistory = useMemo(() => {
    const safeList = Array.isArray(chatHistory)
      ? chatHistory.filter((item) => item && typeof item === 'object')
      : [];
    const query = activitySearch.trim().toLowerCase();
    if (!query) return safeList;
    return safeList.filter((item) => {
      const visitor = String(item?.visitorName || 'Anonymous Recruiter').toLowerCase();
      const question = String(item?.question || '').toLowerCase();
      const aiResponse = String(item?.aiResponse || '').toLowerCase();
      return (
        visitor.includes(query) ||
        question.includes(query) ||
        aiResponse.includes(query)
      );
    });
  }, [chatHistory, activitySearch]);

  const verifiedSkills = useMemo(
    () => parseVerifiedSkills(twinProfile?.skills),
    [twinProfile?.skills]
  );

  const verifiedExperience = useMemo(
    () => parseJsonArray(twinProfile?.experience).filter((item) => item && typeof item === 'object'),
    [twinProfile?.experience]
  );

  const verifiedEducation = useMemo(
    () => parseJsonArray(twinProfile?.education).filter((item) => item && typeof item === 'object'),
    [twinProfile?.education]
  );

  const hasContactDetails = Boolean(
    (typeof twinProfile?.email === 'string' && twinProfile.email.trim()) ||
      (typeof twinProfile?.phone === 'string' && twinProfile.phone.trim())
  );

  return (
    <MarketingLayout>
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8 font-sans">
        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading Digital Twin workspace"
            className="space-y-6 sm:space-y-8"
          >
            <span className="sr-only">Loading Digital Twin workspace...</span>

            <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-sm">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-36 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-4 w-20 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-7 w-52 sm:w-64 max-w-full rounded-lg bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-40 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="h-10 w-28 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="h-10 w-24 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="h-10 w-36 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none hidden sm:block" />
                <div className="h-10 w-36 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:items-stretch">
              <div className="lg:col-span-8 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-2xl overflow-hidden flex flex-col lg:h-[520px] shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
                <div className="px-4 py-3.5 sm:px-6 border-b border-[#E5E1D8] dark:border-[#334155] flex items-center justify-between">
                  <div className="h-5 w-52 rounded-md bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-8 w-24 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="w-full h-[380px] sm:h-[420px] lg:flex-1 bg-[#F3EFE9] dark:bg-[#0F172A] p-6 flex flex-col items-center justify-center gap-4">
                  <div className="w-40 h-40 rounded-full border-2 border-dashed border-[#E5E1D8] dark:border-[#334155] flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-3 w-44 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-2xl p-4 sm:p-5 lg:h-[520px] flex flex-col gap-3.5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
                <div className="flex items-center justify-between pb-3 border-b border-[#E5E1D8] dark:border-[#334155]">
                  <div className="h-4 w-32 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-8 w-20 rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="space-y-3 flex-1">
                  <div className="rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-5/6 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-2/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/4 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-4/5 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-1/2 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-3/4 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
                <div className="h-5 w-44 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="space-y-2">
                  <div className="h-3.5 w-full rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-11/12 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-4/5 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <div className="h-7 w-20 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-7 w-24 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                  <div className="h-7 w-16 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
              <div className="lg:col-span-5 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-2xl p-5 sm:p-6 space-y-3.5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
                <div className="h-4 w-32 rounded bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/70 animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          </div>
        ) : error ? (
          error.isEmptyTwin ? (
            <div className="max-w-xl mx-auto bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-7 sm:p-10 text-center space-y-5 shadow-sm my-10">
              <div className="w-12 h-12 rounded-2xl bg-[#F3EFE9] dark:bg-[#0F172A] border border-[#E5E1D8] dark:border-[#334155] flex items-center justify-center mx-auto shadow-2xs" aria-hidden="true">
                <Bot className="w-6 h-6 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F] block">
                  DIGITAL TWIN WORKSPACE
                </span>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
                  {error.title}
                </h1>
                <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                  {error.message}
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs sm:text-sm font-semibold rounded-xl shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Upload Resume in Studio</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-lg mx-auto bg-[#FCFAF6] dark:bg-[#1E293B] border border-rose-200 dark:border-rose-800/60 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30 my-10">
              <div className="w-12 h-12 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center justify-center mx-auto" aria-hidden="true">
                <AlertCircle className="w-6 h-6 text-rose-700 dark:text-rose-200" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC]">
                {error.title || 'Digital Twin Profile'}
              </h1>
              <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                {error.message || error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs font-semibold rounded-xl shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                >
                  <UploadCloud className="w-4 h-4" aria-hidden="true" />
                  <span>Go to Studio</span>
                </button>
                {error.canRetry !== false && (
                  <button
                    type="button"
                    onClick={() => setRetryTick((prev) => prev + 1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] text-xs font-semibold rounded-xl border border-[#E5E1D8] dark:border-[#334155] shadow-2xs transition-all min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="space-y-6 sm:space-y-8">
            <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30 transition-colors">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                <div aria-hidden="true" className="w-11 h-11 rounded-full bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FFFFFF] font-serif font-semibold flex items-center justify-center shrink-0 shadow-xs select-none">
                  {getInitials(twinProfile?.name)}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                      DIGITAL TWIN COMMAND CENTER
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#047857]/10 dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 border border-[#047857]/20 dark:border-emerald-500/25 shrink-0">
                      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-emerald-400 animate-pulse motion-reduce:animate-none" />
                      <span>LIVE PROXY</span>
                    </span>
                  </div>

                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D2B3A] dark:text-[#F8FAFC] leading-tight truncate">
                    {twinProfile?.name || 'Digital Twin'}
                  </h1>

                  {twinProfile?.title && (
                    <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] font-medium truncate">
                      {twinProfile.title}
                    </p>
                  )}

                  <p className="font-mono text-xs text-[#B25B3E] dark:text-[#E07A5F] truncate">
                    {resolvedSlug ? `/twin/${resolvedSlug}` : 'Generating public twin link...'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] text-xs font-semibold rounded-xl border border-[#E5E1D8] dark:border-[#334155] shadow-2xs transition-all active:scale-[0.98] min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                  <span>New Upload</span>
                </button>

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => setIsQrModalOpen(true)}
                    aria-label="Open QR share modal"
                    aria-haspopup="dialog"
                    aria-expanded={isQrModalOpen}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#FCFAF6] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E5E1D8] dark:border-[#334155] shadow-2xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <span>Share QR</span>
                  </button>
                )}

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => navigate(`/digital-twin/${resolvedSlug}/resume-builder`)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#FCFAF6] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E5E1D8] dark:border-[#334155] shadow-2xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                    title="Open PDF Resume Builder"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <span>Open Resume Builder</span>
                  </button>
                )}

                <button
                  type="button"
                  id="open-terminal-btn"
                  onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                  disabled={!resolvedSlug}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                  <span>Open Public Chat</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:items-stretch">
              <div
                className={`bg-[#FCFAF6] dark:bg-[#1E293B] rounded-2xl shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30 border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden transition-all duration-200 flex flex-col lg:h-[520px] ${
                  isActivityOpen ? 'lg:col-span-8' : 'lg:col-span-12'
                }`}
              >
                <div className="w-full bg-[#FCFAF6] dark:bg-[#1E293B] border-b border-[#E5E1D8] dark:border-[#334155] px-4 py-3 sm:px-6 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <h2 className="text-base sm:text-lg font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC]">
                      Interactive 3D Skill Architecture
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsActivityOpen((prev) => !prev)}
                    aria-expanded={isActivityOpen}
                    aria-label={isActivityOpen ? 'Collapse recruiter activity feed' : 'Expand recruiter activity feed'}
                    title={isActivityOpen ? 'Collapse activity sidebar' : 'Expand activity sidebar'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-sans font-medium text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC] bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] border border-[#E5E1D8] dark:border-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                  >
                    {isActivityOpen ? (
                      <>
                        <PanelRightClose className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                        <span className="hidden sm:inline">Hide Feed</span>
                      </>
                    ) : (
                      <>
                        <PanelRightOpen className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                        <span className="hidden sm:inline">Show Feed ({chatHistory.length})</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="w-full relative flex-1 min-h-0 h-[380px] sm:h-[420px] lg:h-full bg-[#F3EFE9] dark:bg-[#0F172A]">
                  <Suspense
                    fallback={
                      <div role="status" aria-live="polite" className="w-full h-full flex items-center justify-center bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] text-xs font-serif">
                        <div className="flex flex-col items-center gap-2">
                          <div aria-hidden="true" className="w-8 h-8 rounded-full border-2 border-[#1D2B3A]/20 dark:border-white/20 border-t-[#B25B3E] animate-spin motion-reduce:animate-none" />
                          <span>Loading 3D Skill Architecture...</span>
                        </div>
                      </div>
                    }
                  >
                    <SkillGraph3D resumeData={twinProfile || stateResumeData} />
                  </Suspense>
                </div>
              </div>

              {isActivityOpen && (
                <div className="lg:col-span-4 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-4 sm:p-5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30 flex flex-col lg:h-[520px]">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E1D8] dark:border-[#334155] shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                      <h3 className="text-sm font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                        Recruiter Feed
                      </h3>
                      <span className="text-[10px] font-mono font-bold bg-[#F3EFE9] dark:bg-[#0F172A] text-[#B25B3E] dark:text-[#E07A5F] border border-[#E5E1D8] dark:border-[#334155] px-2 py-0.5 rounded-full shrink-0">
                        {chatHistory.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleRefreshAnalytics}
                      disabled={isLoadingHistory}
                      aria-label="Refresh activity feed"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] text-[11px] font-medium rounded-xl border border-[#E5E1D8] dark:border-[#334155] transition-colors disabled:opacity-50 shadow-2xs shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                      title="Refresh activity feed"
                    >
                      <RefreshCw aria-hidden="true" className={`w-3 h-3 text-[#B25B3E] dark:text-[#E07A5F] ${isLoadingHistory ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 pt-3 flex flex-col">
                    {isLoadingHistory ? (
                      <div className="flex-1 min-h-0 space-y-3 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading recruiter activity">
                        <div className="h-24 rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-3 w-5/6 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-2.5 w-2/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                        </div>
                        <div className="h-24 rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/4 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-3 w-3/4 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-2.5 w-1/2 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                        </div>
                        <div className="h-24 rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/3 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-3 w-4/5 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                          <div className="h-2.5 w-3/5 rounded bg-[#EDE8DF] dark:bg-[#334155]/70" />
                        </div>
                      </div>
                    ) : chatHistory.length === 0 ? (
                      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                        <div className="bg-[#F3EFE9]/75 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] rounded-xl p-4 space-y-3.5">
                          <div className="text-center pb-2.5 border-b border-[#E5E1D8] dark:border-[#334155] space-y-1">
                            <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F] block">
                              Awaiting Inquiries
                            </span>
                            <h4 className="text-xs font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC]">
                              Share Your Twin to Capture Inquiries
                            </h4>
                            <p className="text-[11px] text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                              Send your link or recruiter QR pass below — every conversation logs here automatically.
                            </p>
                          </div>

                          <div className="relative space-y-3 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E5E1D8] dark:before:bg-[#334155]">
                            <div className="relative">
                              <div aria-hidden="true" className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#B25B3E] dark:border-[#E07A5F] flex items-center justify-center text-[#B25B3E] dark:text-[#E07A5F] shadow-2xs">
                                <Link2 className="w-2.5 h-2.5" aria-hidden="true" />
                              </div>
                              <div>
                                <h5 className="text-xs font-sans font-semibold text-[#1D2B3A] dark:text-[#F8FAFC]">
                                  1. Share Your Public Link
                                </h5>
                                <p className="text-[11px] text-[#6E6860] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                                  Add your Digital Twin URL to applications or LinkedIn.
                                </p>
                              </div>
                            </div>

                            <div className="relative">
                              <div aria-hidden="true" className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#B25B3E] dark:border-[#E07A5F] flex items-center justify-center text-[#B25B3E] dark:text-[#E07A5F] shadow-2xs">
                                <MessageSquare className="w-2.5 h-2.5" aria-hidden="true" />
                              </div>
                              <div>
                                <h5 className="text-xs font-sans font-semibold text-[#1D2B3A] dark:text-[#F8FAFC]">
                                  2. Hiring Managers Interview 24/7
                                </h5>
                                <p className="text-[11px] text-[#6E6860] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                                  Recruiters verify your projects and skills anytime.
                                </p>
                              </div>
                            </div>

                            <div className="relative">
                              <div aria-hidden="true" className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#B25B3E] dark:border-[#E07A5F] flex items-center justify-center text-[#B25B3E] dark:text-[#E07A5F] shadow-2xs">
                                <Activity className="w-2.5 h-2.5" aria-hidden="true" />
                              </div>
                              <div>
                                <h5 className="text-xs font-sans font-semibold text-[#1D2B3A] dark:text-[#F8FAFC]">
                                  3. Transcripts Stream Here Live
                                </h5>
                                <p className="text-[11px] text-[#6E6860] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                                  Review every recruiter question and reply in real time.
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={handleCopyLink}
                              disabled={!resolvedSlug}
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#FCFAF6] dark:bg-[#1E293B] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-[11px] font-semibold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                            >
                              {copied ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#047857] dark:text-emerald-300 shrink-0" aria-hidden="true" />
                                  <span className="truncate text-[#047857] dark:text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                                  <span className="truncate">Copy Share Link</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsQrModalOpen(true)}
                              disabled={!resolvedSlug}
                              aria-haspopup="dialog"
                              aria-expanded={isQrModalOpen}
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#FCFAF6] dark:bg-[#1E293B] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-[11px] font-semibold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                            >
                              <QrCode className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                              <span className="truncate">Show QR Pass</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                            disabled={!resolvedSlug}
                            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Test Terminal Now</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mb-3 space-y-1.5 shrink-0">
                          <div className="bg-[#F3EFE9] dark:bg-[#0F172A] border border-[#E5E1D8] dark:border-[#334155] rounded-xl px-3 py-1.5 min-h-[44px] flex items-center gap-2 focus-within:border-[#B25B3E] dark:focus-within:border-[#E07A5F] transition-colors">
                            <Search className="w-3.5 h-3.5 text-[#6E6860] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
                            <input
                              type="text"
                              value={activitySearch}
                              onChange={(e) => setActivitySearch(e.target.value)}
                              aria-label="Search recruiter inquiries"
                              placeholder="Search questions, replies, visitors..."
                              className="flex-1 min-w-0 bg-transparent border-0 outline-none text-xs text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8]"
                            />
                            {activitySearch && (
                              <button
                                type="button"
                                onClick={() => setActivitySearch('')}
                                aria-label="Clear search"
                                className="min-w-[36px] min-h-[36px] -mr-1.5 flex items-center justify-center rounded-xl text-[#5C5751] hover:text-[#1D2B3A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          {activitySearch.trim().length > 0 && (
                            <span role="status" aria-live="polite" className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] px-1">
                              {filteredChatHistory.length} OF {chatHistory.length} INQUIRIES
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3 max-h-[360px] sm:max-h-[400px] lg:max-h-none">
                          {filteredChatHistory.length === 0 ? (
                            <div className="bg-[#F3EFE9]/75 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] rounded-xl p-5 text-center space-y-3">
                              <p className="text-xs font-serif font-semibold text-[#1D2B3A] dark:text-[#F8FAFC]">
                                No matching inquiries found
                              </p>
                              <p className="text-[11px] text-[#6E6860] dark:text-[#94A3B8] leading-relaxed">
                                No recruiter questions, answers, or visitors match your search term.
                              </p>
                              <button
                                type="button"
                                onClick={() => setActivitySearch('')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                                <span>Clear Search</span>
                              </button>
                            </div>
                          ) : (
                            filteredChatHistory.map((item) => (
                              <div
                                key={
                                  item.id ||
                                  `${item.createdAt || 'chat'}-${String(item.question || '').slice(0, 24)}`
                                }
                                className="bg-[#F3EFE9]/65 dark:bg-[#0F172A]/75 border border-[#E5E1D8] dark:border-[#334155] rounded-xl p-3.5 space-y-2.5 shadow-2xs transition-colors hover:border-[#D5CFC4] dark:hover:border-[#475569]"
                              >
                                <div className="flex items-center justify-between text-xs text-[#5C5751] dark:text-[#94A3B8] gap-2">
                                  <span className="font-semibold text-[#B25B3E] dark:text-[#E07A5F] flex items-center gap-1.5 truncate">
                                    <User className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.visitorName || 'Anonymous Recruiter'}</span>
                                  </span>
                                  <span className="flex items-center gap-1 font-mono text-[10px] text-[#6E6860] dark:text-[#94A3B8] shrink-0">
                                    <Clock className="w-3 h-3 text-[#6E6860] dark:text-[#94A3B8]" aria-hidden="true" />
                                    {formatHistoryTimestamp(item.createdAt)}
                                  </span>
                                </div>

                                <div className="space-y-1">
                                  <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block">
                                    VISITOR ASKED:
                                  </span>
                                  <p className="text-xs font-medium text-[#1D2B3A] dark:text-[#F8FAFC] bg-[#FCFAF6] dark:bg-[#1E293B] p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] break-words [overflow-wrap:anywhere]">
                                    {item.question || 'No question logged.'}
                                  </p>
                                </div>

                                <div className="space-y-1 pt-0.5">
                                  <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#1D2B3A] dark:text-[#CBD5E1] flex items-center gap-1">
                                    <Bot className="w-3 h-3 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                                    <span>AI ANSWERED:</span>
                                  </span>
                                  <div className="text-[11px] text-[#FCFAF6] dark:text-[#F8FAFC] leading-relaxed bg-[#1D2B3A] dark:bg-[#0F172A] p-3 rounded-xl shadow-2xs whitespace-pre-wrap break-words [overflow-wrap:anywhere] border border-[#1D2B3A] dark:border-[#334155]">
                                    {item.aiResponse || 'No response recorded.'}
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-5 sm:p-6 shadow-sm h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[#E5E1D8] dark:border-[#334155] pb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div aria-hidden="true" className="w-10 h-10 rounded-full bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FFFFFF] flex items-center justify-center font-serif font-bold text-sm shadow-xs shrink-0 select-none">
                        {getInitials(twinProfile?.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-serif font-bold text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                          {twinProfile?.name}
                        </h3>
                        <p className="text-xs font-mono text-[#6E6860] dark:text-[#94A3B8] truncate">
                          Resume ID: {twinProfile?.resumeId}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#F3EFE9] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] dark:text-[#10B981]" aria-hidden="true" />
                      <span>Persona Synced</span>
                    </span>
                  </div>

                  <div>
                    <span className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] flex items-center gap-1.5 mb-2">
                      <FileText className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                      <span>Executive Persona Bio</span>
                    </span>
                    <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] bg-[#F3EFE9]/80 dark:bg-[#0F172A]/80 p-4 rounded-xl border border-[#E5E1D8] dark:border-[#334155] leading-relaxed">
                      {twinProfile?.bio || 'No bio provided.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 sm:gap-4 pt-4">
                  <div className="bg-[#F3EFE9]/80 dark:bg-[#0F172A]/80 p-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155]">
                    <span className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-1 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                      <span>Speaking Tone</span>
                    </span>
                    <span className="text-sm font-semibold text-[#1D2B3A] dark:text-[#F8FAFC]">
                      {twinProfile?.tone || 'Professional'}
                    </span>
                  </div>

                  <div className="bg-[#F3EFE9]/80 dark:bg-[#0F172A]/80 p-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155]">
                    <span className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-1 flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                      <span>Public Slug</span>
                    </span>
                    <span className="text-sm font-mono text-[#B25B3E] dark:text-[#E07A5F] font-semibold truncate block">
                      {resolvedSlug}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-5 sm:p-6 space-y-5 flex flex-col justify-between shadow-sm h-full">
                <div>
                  <h3 className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#1D2B3A] dark:text-[#F8FAFC] mb-4 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <span>Twin Telemetry</span>
                  </h3>

                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E5E1D8] dark:border-[#334155]">
                      <span className="text-[#6E6860] dark:text-[#94A3B8] shrink-0">Total Inquiries</span>
                      <span className="text-[#B25B3E] dark:text-[#E07A5F] font-bold font-mono text-sm text-right min-w-0 break-words">
                        {chatHistory.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E5E1D8] dark:border-[#334155]">
                      <span className="text-[#6E6860] dark:text-[#94A3B8] shrink-0">AI Engine</span>
                      <span className="text-[#1D2B3A] dark:text-[#F8FAFC] font-medium text-right min-w-0 break-words">
                        Google Gemini Generative AI
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E5E1D8] dark:border-[#334155]">
                      <span className="text-[#6E6860] dark:text-[#94A3B8] shrink-0">Response Protocol</span>
                      <span className="text-[#1D2B3A] dark:text-[#F8FAFC] font-medium text-right min-w-0 break-words">
                        STAR-Method PDF Grounded
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E5E1D8] dark:border-[#334155]">
                      <span className="text-[#6E6860] dark:text-[#94A3B8] shrink-0">Data Security</span>
                      <span className="text-[#1D2B3A] dark:text-[#F8FAFC] font-medium text-right min-w-0 break-words">
                        Encrypted Persona Storage
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-[#6E6860] dark:text-[#94A3B8] shrink-0">Status</span>
                      <span className="text-[#047857] dark:text-[#10B981] font-semibold flex items-center justify-end gap-1.5 text-right min-w-0 break-words">
                        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-[#10B981] animate-pulse motion-reduce:animate-none shrink-0" />
                        <span>Active &amp; Live</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F3EFE9]/80 dark:bg-[#0F172A]/80 border border-[#E5E1D8] dark:border-[#334155] flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#B25B3E] dark:text-[#E07A5F] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                    All candidate interview responses are strictly grounded in your validated resume facts.
                  </p>
                </div>
              </div>
            </div>

            <motion.section
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              <div className="pt-6 border-t border-[#E5E1D8] dark:border-[#334155] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="font-mono font-bold uppercase tracking-widest text-[10px] sm:text-[11px] text-[#B25B3E] dark:text-[#E07A5F] block">
                    VERIFIED EXTRACTION DOSSIER
                  </span>
                  <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight mt-1">
                    Parsed Resume Architecture
                  </h2>
                </div>

                <span className="inline-flex items-center px-3.5 py-1.5 rounded-full font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest bg-[#FCFAF6] dark:bg-[#1E293B] text-[#5C5751] dark:text-[#CBD5E1] border border-[#E5E1D8] dark:border-[#334155] shrink-0 self-start sm:self-auto">
                  {verifiedSkills.length} SKILLS &middot; {verifiedExperience.length} ROLES &middot; {verifiedEducation.length} DEGREES
                </span>
              </div>

              <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E1D8] dark:border-[#334155] mb-4">
                  <div className="flex items-center gap-2.5">
                    <Layers className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <h3 className="font-serif font-bold text-lg sm:text-xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                      Verified Competency Matrix
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#047857]/10 dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 border border-[#047857]/20 dark:border-emerald-500/25">
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-emerald-400" />
                    <span>SYNCED WITH 3D GRAPH</span>
                  </span>
                </div>

                {verifiedSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {verifiedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#F3EFE9] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-[#CBD5E1] border border-[#E5E1D8] dark:border-[#334155] hover:border-[#B25B3E]/50 dark:hover:border-[#E07A5F]/50 transition-colors"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#6E6860] dark:text-[#94A3B8] leading-relaxed">
                    No explicit skills list was detected in the uploaded PDF. You can add or refine skills directly inside the Resume Builder.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 lg:relative">
                  <div className="lg:absolute lg:inset-0 flex flex-col bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm">
                    <div className="shrink-0 flex items-center justify-between gap-3 pb-4 border-b border-[#E5E1D8] dark:border-[#334155] mb-4">
                      <div className="flex items-center gap-2.5">
                        <GraduationCap className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                        <h3 className="font-serif font-bold text-lg text-[#1D2B3A] dark:text-[#F8FAFC]">
                          Education
                        </h3>
                      </div>

                      <span className="px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] border border-[#E5E1D8] dark:border-[#334155] shrink-0">
                        {verifiedEducation.length} {verifiedEducation.length === 1 ? 'DEGREE' : 'DEGREES'}
                      </span>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto pr-2">
                      {verifiedEducation.length > 0 ? (
                        <div className="divide-y divide-[#E5E1D8]/80 dark:divide-[#334155]/80">
                          {verifiedEducation.map((edu, idx) => (
                            <div
                              key={`${edu.degree || 'edu'}-${idx}`}
                              className={idx === 0 ? 'pb-3.5' : idx === verifiedEducation.length - 1 ? 'pt-3.5' : 'py-3.5'}
                            >
                              <p className="font-serif font-bold text-sm text-[#1D2B3A] dark:text-[#F8FAFC] leading-snug break-words [overflow-wrap:anywhere]">
                                {edu.degree || 'Academic Credential'}
                              </p>
                              {edu.institution && (
                                <p className="text-xs text-[#5C5751] dark:text-[#CBD5E1] mt-1 break-words [overflow-wrap:anywhere]">
                                  {edu.institution}
                                </p>
                              )}
                              {edu.year && (
                                <span className="inline-block mt-2 font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] border border-[#E5E1D8] dark:border-[#334155]">
                                  {edu.year}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-[#6E6860] dark:text-[#94A3B8] leading-relaxed">
                          No education records parsed.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-[#E5E1D8] dark:border-[#334155]">
                    <UserCheck className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <h3 className="font-serif font-bold text-lg text-[#1D2B3A] dark:text-[#F8FAFC]">
                      Parsed Contact Details
                    </h3>
                  </div>

                  <div className="space-y-3 text-xs sm:text-sm">
                    {twinProfile?.title && (
                      <div className="p-3 rounded-xl bg-[#F3EFE9]/70 dark:bg-[#0F172A]/60 border border-[#E5E1D8] dark:border-[#334155]">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-0.5">
                          ROLE TITLE
                        </span>
                        <span className="font-medium text-[#1D2B3A] dark:text-[#F8FAFC]">
                          {twinProfile.title}
                        </span>
                      </div>
                    )}

                    {hasContactDetails ? (
                      <>
                        {twinProfile?.email && (
                          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F3EFE9]/70 dark:bg-[#0F172A]/60 border border-[#E5E1D8] dark:border-[#334155]">
                            <Mail className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                            <span className="text-[#1D2B3A] dark:text-[#CBD5E1] break-all">
                              {twinProfile.email}
                            </span>
                          </div>
                        )}
                        {twinProfile?.phone && (
                          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F3EFE9]/70 dark:bg-[#0F172A]/60 border border-[#E5E1D8] dark:border-[#334155]">
                            <Phone className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                            <span className="text-[#1D2B3A] dark:text-[#CBD5E1]">
                              {twinProfile.phone}
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] leading-relaxed">
                        No direct contact email or phone detected in PDF.
                      </p>
                    )}

                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F3EFE9]/70 dark:bg-[#0F172A]/60 border border-[#E5E1D8] dark:border-[#334155]">
                      <Radio className="w-4 h-4 text-[#047857] dark:text-[#10B981] shrink-0" aria-hidden="true" />
                      <span className="font-mono text-xs text-[#B25B3E] dark:text-[#E07A5F] break-all">
                        {resolvedSlug ? `/twin/${resolvedSlug}` : 'Pending public slug'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="w-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5E1D8] dark:border-[#334155] mb-5">
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                    <h3 className="font-serif font-bold text-lg sm:text-xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                      Experience &amp; Career Impact
                    </h3>
                  </div>

                  <span className="px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] border border-[#E5E1D8] dark:border-[#334155]">
                    {verifiedExperience.length} {verifiedExperience.length === 1 ? 'ROLE' : 'ROLES'}
                  </span>
                </div>

                {verifiedExperience.length > 0 ? (
                  <div className="relative pl-6 border-l border-[#E5E1D8] dark:border-[#334155] space-y-6">
                    {verifiedExperience.map((exp, idx) => (
                      <div key={`${exp.role || exp.title || 'role'}-${idx}`} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[29px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#B25B3E] dark:bg-[#E07A5F] ring-4 ring-[#FCFAF6] dark:ring-[#1E293B]"
                        />

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
                          <h4 className="font-serif font-bold text-base text-[#1D2B3A] dark:text-[#F8FAFC] break-words [overflow-wrap:anywhere]">
                            {exp.role || exp.title || 'Experience Role'}
                          </h4>
                          {exp.duration && (
                            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] border border-[#E5E1D8] dark:border-[#334155] w-fit shrink-0">
                              {exp.duration}
                            </span>
                          )}
                        </div>

                        {exp.company && (
                          <p className="text-xs sm:text-sm font-medium text-[#B25B3E] dark:text-[#E07A5F] mt-0.5 break-words [overflow-wrap:anywhere]">
                            {exp.company}
                          </p>
                        )}

                        {exp.description && (
                          <p className="text-sm leading-relaxed text-[#5C5751] dark:text-[#CBD5E1] mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                            {exp.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#6E6860] dark:text-[#94A3B8] leading-relaxed">
                    No structured experience entries were extracted from this PDF.
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#1D2B3A] dark:bg-[#1E293B] text-[#FFFFFF] border border-[#1D2B3A] dark:border-[#334155] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm shadow-[#1D2B3A]/15 dark:shadow-black/40">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-emerald-400 block">
                    NEXT STEP
                  </span>
                  <p className="font-serif font-semibold text-base sm:text-lg text-white">
                    Want to refine extracted details or preview the recruiter interview?
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {resolvedSlug && (
                    <button
                      type="button"
                      onClick={() => navigate(`/digital-twin/${resolvedSlug}/resume-builder`)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#FFFFFF] border border-white/15 text-xs font-sans font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#E07A5F]" aria-hidden="true" />
                      <span>Customize A4 Resume</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                    disabled={!resolvedSlug}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-xs font-sans font-semibold shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Live Recruiter Chat</span>
                  </button>
                </div>
              </div>
            </motion.section>
          </div>
        )}
      </section>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isQrModalOpen && resolvedSlug && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                onClick={() => setIsQrModalOpen(false)}
                className="fixed inset-0 z-[100] bg-[#1D2B3A]/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
              >
                <motion.div
                  ref={qrModalRef}
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="qr-modal-title"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl w-full max-w-sm sm:max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-5 sm:p-6 shadow-lg shadow-[#1D2B3A]/15 dark:shadow-black/50 space-y-4 outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono uppercase tracking-widest text-[10px] sm:text-[11px] font-bold text-[#B25B3E] dark:text-[#E07A5F] block">
                        RECRUITER ACCESS PASS
                      </span>
                      <h2
                        id="qr-modal-title"
                        className="font-serif text-xl sm:text-2xl font-bold text-[#1D2B3A] dark:text-[#F8FAFC] mt-0.5"
                      >
                        Scan to Interview Twin
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsQrModalOpen(false)}
                      aria-label="Close QR share modal"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5C5751] hover:text-[#1D2B3A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex justify-center">
                    <div
                      ref={qrWrapperRef}
                      className="bg-white p-3 sm:p-4 rounded-2xl border border-[#E5E1D8] shadow-sm inline-flex max-w-full mx-auto [&_canvas]:max-w-full [&_canvas]:h-auto"
                    >
                      <QRCodeCanvas
                        value={publicLink}
                        size={184}
                        bgColor="#FFFFFF"
                        fgColor="#1D2B3A"
                        level="M"
                        includeMargin={false}
                      />
                    </div>
                  </div>

                  <div className="bg-[#F3EFE9] dark:bg-[#0F172A] border border-[#E5E1D8] dark:border-[#334155] rounded-xl px-3.5 py-2 text-center font-mono text-xs text-[#5C5751] dark:text-[#CBD5E1] break-all">
                    {publicLink}
                  </div>

                  <div className="flex flex-col gap-2.5 w-full mt-4">
                    <div className="grid grid-cols-2 gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-sm font-sans font-medium transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-[#047857] dark:text-emerald-300 shrink-0" aria-hidden="true" />
                            <span className="text-[#047857] dark:text-emerald-300">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsQrModalOpen(false);
                          navigate(`/twin/${resolvedSlug}`);
                        }}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] text-sm font-sans font-medium transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                      >
                        <ExternalLink className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                        <span>Open Chat</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-sans font-medium bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] shadow-sm shadow-[#1D2B3A]/10 dark:shadow-black/30 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Download QR PNG</span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </MarketingLayout>
  );
}
