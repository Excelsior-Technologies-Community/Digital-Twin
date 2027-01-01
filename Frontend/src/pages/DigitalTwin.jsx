import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import { ScrollReveal, StaggerItem } from '../components/MotionReveal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useSEO } from '../hooks/useSEO';
import { getRateLimitMessage, isRateLimitError } from '../utils/rateLimit';

import A2AActivityPanel from '../components/a2a/A2AActivityPanel';

const SkillGraph3D = React.lazy(() => import('../components/SkillGraph3D'));
const AgentCardModal = React.lazy(() => import('../components/a2a/AgentCardModal'));
const RecruiterAgentSimulatorModal = React.lazy(
  () => import('../components/a2a/RecruiterAgentSimulatorModal')
);
const VoiceCallModal = React.lazy(() => import('../components/voice/VoiceCallModal'));

import {
  Copy,
  Check,
  ExternalLink,
  UploadCloud,
  Radio,
  FileText,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Mail,
  Phone,
  QrCode,
  Download,
  Search,
  X,
  ShieldCheck,
  Bot,
  Mic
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

  if (isRateLimitError(err)) {
    return {
      title: 'Too Many Requests',
      message: getRateLimitMessage(err, 'load your Digital Twin'),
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
  if (isRateLimitError(err)) {
    return getRateLimitMessage(err, 'refresh recruiter analytics');
  }
  if (status === 401 || status === 403) {
    return rawMsg || 'Authorization is required to view recruiter analytics.';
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
  const [isA2ACardOpen, setIsA2ACardOpen] = useState(false);
  const [isA2ASimulatorOpen, setIsA2ASimulatorOpen] = useState(false);
  const [isVoiceCallOpen, setIsVoiceCallOpen] = useState(false);
  const [a2aRefreshKey, setA2aRefreshKey] = useState(0);
  const [activitySearch, setActivitySearch] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const [isUpdatingIndexable, setIsUpdatingIndexable] = useState(false);
  const [isUpdatingActive, setIsUpdatingActive] = useState(false);
  const [shouldLoadGraph, setShouldLoadGraph] = useState(
    () => typeof IntersectionObserver !== 'function'
  );
  const graphContainerRef = useRef(null);
  const qrWrapperRef = useRef(null);
  const qrModalRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const isMountedRef = useRef(true);
  const copyTimerRef = useRef(null);
  const analyticsAbortRef = useRef(null);
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  useSEO({
    title: 'Command Center — Digital Twin',
    description:
      'Manage your interactive 3D Skill Graph, recruiter inquiry feed, QR Access Pass, and public proxy configuration.',
    path: '/digital-twin',
    noindex: true,
  });

  useEffect(() => {
    if (shouldLoadGraph || isLoading || error) return undefined;
    const container = graphContainerRef.current;
    if (!container || typeof IntersectionObserver !== 'function') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadGraph(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [shouldLoadGraph, isLoading, error]);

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

  const fetchAnalytics = async (targetId, externalSignal, explicitSlug) => {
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
      const targetSlug =
        explicitSlug ||
        twinProfile?.publicSlug ||
        twinProfile?.slug ||
        safeGetStorageItem('activeTwinSlug');
      const storedEditToken = targetSlug ? safeGetStorageItem(`twinEditToken:${targetSlug}`) : null;
      const requestConfig = storedEditToken
        ? { signal: activeSignal, headers: { 'x-edit-token': storedEditToken } }
        : { signal: activeSignal };
      const res = await api.get(`/twins/analytics/${idToUse}`, requestConfig);
      if (isMountedRef.current && !activeSignal.aborted && res.data?.success) {
        setChatHistory(res.data.conversations || res.data.analytics || []);
        return true;
      }
      return false;
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || activeSignal.aborted) {
        return false;
      }
      if (import.meta.env.DEV) {
        console.warn('Could not load chat history:', err.message);
      }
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
      const refreshed = await fetchAnalytics(targetId, undefined, resolvedSlug);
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
          fetchAnalytics(
            analyticsId,
            controller.signal,
            stateResumeData.publicSlug || stateResumeData.slug
          );
        }

        const liveLookupSlug =
          stateResumeData.publicSlug ||
          stateResumeData.slug ||
          stateResumeData.resumeId ||
          stateResumeData.id ||
          safeGetStorageItem('activeTwinSlug');

        if (liveLookupSlug) {
          try {
            const storedEditToken = safeGetStorageItem(`twinEditToken:${liveLookupSlug}`);
            const requestConfig = storedEditToken
              ? { signal: controller.signal, headers: { 'x-edit-token': storedEditToken } }
              : { signal: controller.signal };
            const res = await api.get(
              `/twins/${encodeURIComponent(liveLookupSlug)}`,
              requestConfig
            );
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
          const storedEditToken = safeGetStorageItem(`twinEditToken:${storedSlug}`);
          const requestConfig = storedEditToken
            ? { signal: controller.signal, headers: { 'x-edit-token': storedEditToken } }
            : { signal: controller.signal };
          const res = await api.get(`/twins/${encodeURIComponent(storedSlug)}`, requestConfig);
          if (isMounted && !controller.signal.aborted && res.data?.success && res.data?.twin) {
            const profile = res.data.twin;
            setTwinProfile(profile);
            fetchAnalytics(
              profile.resumeId || profile.publicSlug || profile.id,
              controller.signal,
              profile.publicSlug || profile.slug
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
          if (import.meta.env.DEV) {
            console.error('Error fetching stored twin profile:', err);
          }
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
  const cachedA2AEditToken = useMemo(
    () => (resolvedSlug ? safeGetStorageItem(`twinEditToken:${resolvedSlug}`) : null),
    [resolvedSlug]
  );
  const isTwinIndexable = Boolean(twinProfile?.isIndexable);
  const isTwinActive = twinProfile?.isActive !== false && twinProfile?.isActive !== 0;

  const resolveOwnerEditToken = async (targetSlug) => {
    const cachedToken = safeGetStorageItem(`twinEditToken:${targetSlug}`);
    if (cachedToken) {
      return cachedToken;
    }
    if (!isAuthenticated) {
      return null;
    }
    const tokenRes = await api.post(
      `/twins/my-twins/${encodeURIComponent(targetSlug)}/edit-token`
    );
    const mintedToken = tokenRes.data?.data?.editToken;
    if (typeof mintedToken === 'string' && mintedToken.trim()) {
      safeSetStorageItem(`twinEditToken:${targetSlug}`, mintedToken.trim());
      return mintedToken.trim();
    }
    return null;
  };

  const patchTwinBooleanSetting = async ({
    field,
    nextValue,
    previousValue,
    setBusy,
    actionLabel,
    successMessage,
    fallbackError,
    useOwnerStatusEndpoint = false,
  }) => {
    setTwinProfile((prev) => (prev ? { ...prev, [field]: nextValue } : prev));
    setBusy(true);

    try {
      let response;
      const editToken = await resolveOwnerEditToken(resolvedSlug);

      if (editToken) {
        response = await api.patch(
          `/twins/${encodeURIComponent(resolvedSlug)}`,
          { [field]: nextValue },
          {
            headers: {
              Authorization: `Bearer ${editToken}`,
            },
          }
        );
      } else if (useOwnerStatusEndpoint && isAuthenticated) {
        response = await api.patch(
          `/twins/my-twins/${encodeURIComponent(resolvedSlug)}/status`,
          { isActive: nextValue }
        );
      } else {
        throw new Error('Edit permission unavailable for this Digital Twin.');
      }

      const updatedTwin = response.data?.twin;
      if (isMountedRef.current && response.data?.success && updatedTwin) {
        setTwinProfile((prev) => ({
          ...(prev || {}),
          ...updatedTwin,
          isIndexable: Boolean(updatedTwin.isIndexable),
          isActive: updatedTwin.isActive !== false && updatedTwin.isActive !== 0,
        }));
      }

      if (isMountedRef.current) {
        toast.success(successMessage);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setTwinProfile((prev) => (prev ? { ...prev, [field]: previousValue } : prev));
        const serverMsg = isRateLimitError(err)
          ? getRateLimitMessage(err, actionLabel)
          : err?.response?.data?.message ||
            err?.response?.data?.error ||
            err?.message ||
            fallbackError;
        toast.error(serverMsg);
      }
    } finally {
      if (isMountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleToggleIndexable = () => {
    if (!resolvedSlug || isUpdatingIndexable) return;
    const previousValue = isTwinIndexable;
    const nextValue = !previousValue;
    patchTwinBooleanSetting({
      field: 'isIndexable',
      nextValue,
      previousValue,
      setBusy: setIsUpdatingIndexable,
      actionLabel: 'update search indexing settings',
      successMessage: nextValue
        ? 'Search Engine Indexing enabled. Discoverable via /sitemap.xml.'
        : 'Search Engine Indexing disabled. Set to private link only.',
      fallbackError: 'Unable to update search engine indexing setting.',
    });
  };

  const handleToggleActive = () => {
    if (!resolvedSlug || isUpdatingActive) return;
    const previousValue = isTwinActive;
    const nextValue = !previousValue;
    patchTwinBooleanSetting({
      field: 'isActive',
      nextValue,
      previousValue,
      setBusy: setIsUpdatingActive,
      actionLabel: 'update public link visibility',
      successMessage: nextValue
        ? 'Public link is active. Visitors can view and chat with your Digital Twin.'
        : 'Public link paused. Direct visitors and search engines cannot access this twin.',
      fallbackError: 'Unable to update public link status.',
      useOwnerStatusEndpoint: true,
    });
  };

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

            <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-sm dark:shadow-black/25">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-36 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                    <div className="h-4 w-20 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-7 w-52 sm:w-64 max-w-full rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-40 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="h-10 w-28 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-10 w-24 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-10 w-36 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none hidden sm:block" />
                <div className="h-10 w-36 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:items-stretch">
              <div className="lg:col-span-8 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl overflow-hidden flex flex-col lg:h-[520px] shadow-sm dark:shadow-black/25">
                <div className="px-4 py-3.5 sm:px-6 border-b border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between">
                  <div className="h-5 w-52 rounded-md bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-8 w-24 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="w-full h-[380px] sm:h-[420px] lg:flex-1 bg-[#F7F8FC] dark:bg-[#0B0E17] p-6 flex flex-col items-center justify-center gap-4">
                  <div className="w-40 h-40 rounded-full border-2 border-dashed border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-3 w-44 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>

              <div className="lg:col-span-4 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-4 sm:p-5 lg:h-[520px] flex flex-col gap-3.5 shadow-sm dark:shadow-black/25">
                <div className="flex items-center justify-between pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
                  <div className="h-4 w-32 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-8 w-20 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="space-y-3 flex-1">
                  <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/3 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-5/6 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-2/3 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/4 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-4/5 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-1/2 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                    <div className="h-3 w-1/3 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-3/4 rounded bg-[#E5E8F5] dark:bg-[#232940] animate-pulse motion-reduce:animate-none" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm dark:shadow-black/25">
                <div className="h-5 w-44 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="space-y-2">
                  <div className="h-3.5 w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-11/12 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-4/5 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <div className="h-7 w-20 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-7 w-24 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-7 w-16 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
              <div className="lg:col-span-5 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 space-y-3.5 shadow-sm dark:shadow-black/25">
                <div className="h-4 w-32 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          </div>
        ) : error ? (
          error.isEmptyTwin ? (
            <div className="max-w-xl mx-auto bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-7 sm:p-10 text-center space-y-5 shadow-sm dark:shadow-black/25 my-10">
              <div className="space-y-2">
                <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
                  DIGITAL TWIN WORKSPACE
                </span>
                <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  {error.title}
                </h1>
                <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] max-w-md mx-auto leading-relaxed">
                  {error.message}
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Upload Resume in Studio</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-lg mx-auto bg-white dark:bg-[#131724] border border-rose-200 dark:border-rose-800/60 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm dark:shadow-black/25 my-10">
              <AlertCircle className="w-6 h-6 text-[#8C3F24] dark:text-[#F5B69E] mx-auto" strokeWidth={1.75} aria-hidden="true" />
              <h1 className="text-xl font-display font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB]">
                {error.title || 'Digital Twin Profile'}
              </h1>
              <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                {error.message || error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold rounded-xl shadow-sm transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <UploadCloud className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Go to Studio</span>
                </button>
                {error.canRetry !== false && (
                  <button
                    type="button"
                    onClick={() => setRetryTick((prev) => prev + 1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="space-y-6 sm:space-y-8">
            <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-sm dark:shadow-black/25 transition-colors">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                <div aria-hidden="true" className="w-11 h-11 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] font-display font-bold flex items-center justify-center shrink-0 shadow-xs select-none">
                  {getInitials(twinProfile?.name)}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                      DIGITAL TWIN COMMAND CENTER
                    </span>
                    {!isTwinActive && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                        Paused
                      </span>
                    )}
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] leading-tight truncate">
                    {twinProfile?.name || 'Digital Twin'}
                  </h1>

                  {twinProfile?.title && (
                    <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] font-medium truncate">
                      {twinProfile.title}
                    </p>
                  )}

                  <p className="font-mono text-xs text-[#2D295E] dark:text-[#8DB9F0] truncate">
                    {resolvedSlug ? `/twin/${resolvedSlug}` : 'Generating public twin link...'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-xs transition-all active:scale-[0.98] min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                  <span>New Upload</span>
                </button>

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => setIsQrModalOpen(true)}
                    aria-label="Open QR share modal"
                    aria-haspopup="dialog"
                    aria-expanded={isQrModalOpen}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Share QR</span>
                  </button>
                )}

                {resolvedSlug && isTwinActive && (
                  <button
                    type="button"
                    onClick={() => setIsVoiceCallOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Voice Twin</span>
                  </button>
                )}

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => setIsA2ACardOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>A2A Card</span>
                  </button>
                )}

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => setIsA2ASimulatorOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Simulate Agent</span>
                  </button>
                )}

                {resolvedSlug && (
                  <button
                    type="button"
                    onClick={() => navigate(`/digital-twin/${resolvedSlug}/resume-builder`)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] border border-[#E2E5F0] dark:border-[#23293D] shadow-xs min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                    title="Open PDF Resume Builder"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Open Resume Builder</span>
                  </button>
                )}

                <button
                  type="button"
                  id="open-terminal-btn"
                  onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                  disabled={!resolvedSlug}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                >
                  <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Open Public Chat</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:items-stretch">
              <StaggerItem
                index={0}
                distance={18}
                className={`min-w-0 lg:h-[520px] ${
                  isActivityOpen ? 'lg:col-span-8' : 'lg:col-span-12'
                }`}
                innerClassName="h-full"
              >
                <div className="h-full bg-white dark:bg-[#131724] rounded-2xl shadow-sm dark:shadow-black/25 border border-[#E2E5F0] dark:border-[#23293D] overflow-hidden transition-all duration-200 flex flex-col">
                <div className="w-full bg-white dark:bg-[#131724] border-b border-[#E2E5F0] dark:border-[#23293D] px-4 py-3 sm:px-6 flex items-center justify-between shrink-0">
                  <h2 className="text-base sm:text-lg font-display font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB]">
                    Interactive 3D Skill Architecture
                  </h2>

                  <button
                    type="button"
                    onClick={() => setIsActivityOpen((prev) => !prev)}
                    aria-expanded={isActivityOpen}
                    aria-label={isActivityOpen ? 'Collapse recruiter activity feed' : 'Expand recruiter activity feed'}
                    title={isActivityOpen ? 'Collapse activity sidebar' : 'Expand activity sidebar'}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    {isActivityOpen ? (
                      <>
                        <PanelRightClose className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                        <span className="hidden sm:inline">Hide Feed</span>
                      </>
                    ) : (
                      <>
                        <PanelRightOpen className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                        <span className="hidden sm:inline">Show Feed ({chatHistory.length})</span>
                      </>
                    )}
                  </button>
                </div>

                <div
                  ref={graphContainerRef}
                  className="w-full relative flex-1 min-h-0 h-[380px] sm:h-[420px] lg:h-full bg-[#F7F8FC] dark:bg-[#0B0E17]"
                >
                  {shouldLoadGraph ? (
                    <Suspense
                      fallback={
                        <div role="status" aria-live="polite" className="w-full h-full flex items-center justify-center bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#6E748F] dark:text-[#7A819E] text-xs font-display font-medium">
                          <div className="flex flex-col items-center gap-2">
                            <div aria-hidden="true" className="w-8 h-8 rounded-full border-2 border-[#E2E5F0] dark:border-[#23293D] border-t-[#2D295E] dark:border-t-[#8DB9F0] animate-spin motion-reduce:animate-none" />
                            <span>Loading 3D Skill Architecture...</span>
                          </div>
                        </div>
                      }
                    >
                      <SkillGraph3D resumeData={twinProfile || stateResumeData} />
                    </Suspense>
                  ) : (
                    <div role="status" aria-live="polite" className="w-full h-full flex items-center justify-center bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#6E748F] dark:text-[#7A819E] text-xs font-display font-medium">
                      <div className="flex flex-col items-center gap-2">
                        <div aria-hidden="true" className="w-8 h-8 rounded-full border-2 border-[#E2E5F0] dark:border-[#23293D] border-t-[#2D295E] dark:border-t-[#8DB9F0] animate-spin motion-reduce:animate-none" />
                        <span>Preparing 3D Skill Architecture...</span>
                      </div>
                    </div>
                  )}
                </div>
                </div>
              </StaggerItem>

              {isActivityOpen && (
                <StaggerItem
                  index={1}
                  distance={18}
                  className="lg:col-span-4 lg:h-[520px] min-w-0"
                  innerClassName="h-full"
                >
                  <div className="h-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-black/25 flex flex-col">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                    <h3 className="text-sm font-display font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate min-w-0">
                      Recruiter Feed
                    </h3>

                    <button
                      type="button"
                      onClick={handleRefreshAnalytics}
                      disabled={isLoadingHistory}
                      aria-label="Refresh activity feed"
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1.5 bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-[11px] font-medium rounded-xl border border-[#E2E5F0] dark:border-[#23293D] transition-colors disabled:opacity-50 shadow-xs shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                      title="Refresh activity feed"
                    >
                      <RefreshCw aria-hidden="true" strokeWidth={1.75} className={`w-3 h-3 text-[#2D295E] dark:text-[#8DB9F0] ${isLoadingHistory ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 pt-3 flex flex-col">
                    {isLoadingHistory ? (
                      <div className="flex-1 min-h-0 space-y-3 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading recruiter activity">
                        <div className="h-24 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/3 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-3 w-5/6 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-2.5 w-2/3 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                        </div>
                        <div className="h-24 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/4 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-3 w-3/4 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-2.5 w-1/2 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                        </div>
                        <div className="h-24 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] p-3.5 space-y-2.5">
                          <div className="h-3 w-1/3 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-3 w-4/5 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                          <div className="h-2.5 w-3/5 rounded bg-[#E5E8F5] dark:bg-[#232940]" />
                        </div>
                      </div>
                    ) : chatHistory.length === 0 ? (
                      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                        <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-4 space-y-3.5">
                          <div className="text-center pb-2.5 border-b border-[#E2E5F0] dark:border-[#23293D] space-y-1">
                            <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
                              Awaiting Inquiries
                            </span>
                            <h4 className="text-xs font-display font-bold text-[#111322] dark:text-[#F4F6FB]">
                              Share Your Twin to Capture Inquiries
                            </h4>
                            <p className="text-[11px] text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                              Send your link or recruiter QR pass below &mdash; every conversation logs here automatically.
                            </p>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <h5 className="text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB]">
                                1. Share Your Public Link
                              </h5>
                              <p className="text-[11px] text-[#6E748F] dark:text-[#7A819E] mt-0.5 leading-relaxed">
                                Add your Digital Twin URL to applications or LinkedIn.
                              </p>
                            </div>

                            <div>
                              <h5 className="text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB]">
                                2. Hiring Managers Interview 24/7
                              </h5>
                              <p className="text-[11px] text-[#6E748F] dark:text-[#7A819E] mt-0.5 leading-relaxed">
                                Recruiters verify your projects and skills anytime.
                              </p>
                            </div>

                            <div>
                              <h5 className="text-xs font-sans font-semibold text-[#111322] dark:text-[#F4F6FB]">
                                3. Transcripts Stream Here Live
                              </h5>
                              <p className="text-[11px] text-[#6E748F] dark:text-[#7A819E] mt-0.5 leading-relaxed">
                                Review every recruiter question and reply in real time.
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={handleCopyLink}
                              disabled={!resolvedSlug}
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white dark:bg-[#131724] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-[11px] font-semibold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                            >
                              {copied ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                  <span className="truncate text-[#059669] dark:text-[#34D399]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white dark:bg-[#131724] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-[11px] font-semibold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                            >
                              <QrCode className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="truncate">Show QR Pass</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                            disabled={!resolvedSlug}
                            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Test Terminal Now</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mb-3 space-y-1.5 shrink-0">
                          <div className="dt-input-shell dt-input-soft bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3 py-1.5 min-h-[44px] flex items-center gap-2">
                            <Search className="w-3.5 h-3.5 text-[#6E748F] dark:text-[#7A819E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <input
                              type="text"
                              value={activitySearch}
                              onChange={(e) => setActivitySearch(e.target.value)}
                              aria-label="Search recruiter inquiries"
                              placeholder="Search questions, replies, visitors..."
                              className="dt-input-inner composer-input flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 shadow-none text-xs text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]"
                            />
                            {activitySearch && (
                              <button
                                type="button"
                                onClick={() => setActivitySearch('')}
                                aria-label="Clear search"
                                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] -mr-1.5 flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#7A819E] dark:hover:text-[#F4F6FB] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          {activitySearch.trim().length > 0 && (
                            <span role="status" aria-live="polite" className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] px-1">
                              {filteredChatHistory.length} OF {chatHistory.length} INQUIRIES
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3 max-h-[360px] sm:max-h-[400px] lg:max-h-none">
                          {filteredChatHistory.length === 0 ? (
                            <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-5 text-center space-y-3">
                              <p className="text-xs font-display font-semibold text-[#111322] dark:text-[#F4F6FB]">
                                No matching inquiries found
                              </p>
                              <p className="text-[11px] text-[#6E748F] dark:text-[#7A819E] leading-relaxed">
                                No recruiter questions, answers, or visitors match your search term.
                              </p>
                              <button
                                type="button"
                                onClick={() => setActivitySearch('')}
                                className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                              >
                                <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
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
                                className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3.5 space-y-2.5 shadow-xs transition-colors hover:border-[#CFD4E6] dark:hover:border-[#323A54]"
                              >
                                <div className="flex items-center justify-between text-xs text-[#4E536B] dark:text-[#A3A9C2] gap-2">
                                  <span className="font-semibold text-[#8C3F24] dark:text-[#F5B69E] truncate">
                                    {item.visitorName || 'Anonymous Recruiter'}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E] shrink-0">
                                    {formatHistoryTimestamp(item.createdAt)}
                                  </span>
                                </div>

                                <div className="space-y-1">
                                  <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                                    VISITOR ASKED:
                                  </span>
                                  <p className="text-xs font-medium text-[#111322] dark:text-[#F4F6FB] bg-white dark:bg-[#131724] p-2.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] break-words [overflow-wrap:anywhere]">
                                    {item.question || 'No question logged.'}
                                  </p>
                                </div>

                                <div className="space-y-1 pt-0.5">
                                  <span className="block font-mono font-bold text-[10px] uppercase tracking-wider text-[#2D295E] dark:text-[#8DB9F0]">
                                    TWIN REPLIED:
                                  </span>
                                  <div className="text-[11px] text-white dark:text-[#F4F6FB] leading-relaxed bg-[#2D295E] dark:bg-[#131724] p-3 rounded-xl shadow-xs whitespace-pre-wrap break-words [overflow-wrap:anywhere] border border-[#2D295E] dark:border-[#23293D]">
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
                </StaggerItem>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <StaggerItem
                index={0}
                distance={20}
                className="lg:col-span-7 h-full min-w-0"
                innerClassName="h-full"
              >
                <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-black/25 h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-3 min-w-0 border-b border-[#E2E5F0] dark:border-[#23293D] pb-4">
                    <div aria-hidden="true" className="w-10 h-10 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-sm shadow-xs shrink-0 select-none">
                      {getInitials(twinProfile?.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-display font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate">
                        {twinProfile?.name}
                      </h3>
                      <p className="text-xs font-mono text-[#6E748F] dark:text-[#7A819E] truncate">
                        Resume ID: {twinProfile?.resumeId}
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-2">
                      Executive Persona Bio
                    </span>
                    <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] bg-[#EEF0F8] dark:bg-[#1B2032] p-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] leading-relaxed">
                      {twinProfile?.bio || 'No bio provided.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-4 pt-4">
                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 sm:gap-4">
                    <div className="bg-[#EEF0F8] dark:bg-[#1B2032] p-3.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-1.5">
                        Speaking Tone
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                        {twinProfile?.tone || 'Professional'}
                      </span>
                    </div>

                    <div className="bg-[#EEF0F8] dark:bg-[#1B2032] p-3.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-1.5">
                        Public Slug
                      </span>
                      <span className="text-sm font-mono text-[#2D295E] dark:text-[#8DB9F0] font-semibold truncate block">
                        {resolvedSlug}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#EEF0F8] dark:bg-[#1B2032] p-3.5 sm:p-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#111322] dark:text-[#F4F6FB]">
                          Public Link Visibility
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border ${
                            isTwinActive
                              ? 'bg-[#ECEEF9] text-[#2D295E] border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30'
                              : 'bg-[#FFF1EB] text-[#8C3F24] border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30'
                          }`}
                        >
                          {isTwinActive ? 'LIVE' : 'PAUSED'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                        {isTwinActive
                          ? 'Active — visitors with your link can view your dossier and start Q&A sessions.'
                          : 'Paused — public visitors see a temporarily paused screen until you resume it.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isTwinActive}
                      aria-label="Public Link Visibility"
                      disabled={!resolvedSlug || isUpdatingActive}
                      onClick={handleToggleActive}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] focus-visible:ring-offset-[#EEF0F8] dark:focus-visible:ring-offset-[#1B2032] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        isTwinActive
                          ? 'bg-[#2D295E] dark:bg-[#8DB9F0]'
                          : 'bg-[#CFD4E6] dark:bg-[#323A54]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 shadow-xs ${
                          isTwinActive
                            ? 'translate-x-5 bg-white dark:bg-[#0B0E17]'
                            : 'translate-x-0.5 bg-white dark:bg-[#F4F6FB]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="bg-[#EEF0F8] dark:bg-[#1B2032] p-3.5 sm:p-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#111322] dark:text-[#F4F6FB]">
                          Search Engine Indexing
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border ${
                            isTwinIndexable
                              ? 'bg-[#ECEEF9] text-[#2D295E] border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30'
                              : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D]'
                          }`}
                        >
                          {isTwinIndexable ? 'INDEXABLE' : 'PRIVATE LINK ONLY'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                        {isTwinIndexable
                          ? 'Public — discoverable on Google & AI search via /sitemap.xml.'
                          : 'Private — accessible only via direct link or QR code (noindex).'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isTwinIndexable}
                      aria-label="Search Engine Indexing"
                      disabled={!resolvedSlug || isUpdatingIndexable}
                      onClick={handleToggleIndexable}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] focus-visible:ring-offset-[#EEF0F8] dark:focus-visible:ring-offset-[#1B2032] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        isTwinIndexable
                          ? 'bg-[#2D295E] dark:bg-[#8DB9F0]'
                          : 'bg-[#CFD4E6] dark:bg-[#323A54]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 shadow-xs ${
                          isTwinIndexable
                            ? 'translate-x-5 bg-white dark:bg-[#0B0E17]'
                            : 'translate-x-0.5 bg-white dark:bg-[#F4F6FB]'
                        }`}
                      />
                    </button>
                  </div>
                </div>
                </div>
              </StaggerItem>

              <StaggerItem
                index={1}
                distance={20}
                className="lg:col-span-5 h-full min-w-0"
                innerClassName="h-full"
              >
                <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 space-y-5 flex flex-col justify-between shadow-sm dark:shadow-black/25 h-full">
                <div>
                  <h3 className="block font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-widest text-[#111322] dark:text-[#F4F6FB] mb-4">
                    Twin Telemetry
                  </h3>

                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="text-[#6E748F] dark:text-[#7A819E] shrink-0">Total Inquiries</span>
                      <span className="text-[#8C3F24] dark:text-[#F5B69E] font-bold font-mono text-sm text-right min-w-0 break-words">
                        {chatHistory.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="text-[#6E748F] dark:text-[#7A819E] shrink-0">AI Engine</span>
                      <span className="text-[#111322] dark:text-[#F4F6FB] font-medium text-right min-w-0 break-words">
                        Google Gemini Generative AI
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="text-[#6E748F] dark:text-[#7A819E] shrink-0">Response Protocol</span>
                      <span className="text-[#111322] dark:text-[#F4F6FB] font-medium text-right min-w-0 break-words">
                        STAR-Method PDF Grounded
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
                      <span className="text-[#6E748F] dark:text-[#7A819E] shrink-0">Data Security</span>
                      <span className="text-[#111322] dark:text-[#F4F6FB] font-medium text-right min-w-0 break-words">
                        Encrypted Persona Storage
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-[#6E748F] dark:text-[#7A819E] shrink-0">Status</span>
                      <span
                        className={`font-medium text-right min-w-0 break-words ${
                          isTwinActive
                            ? 'text-[#111322] dark:text-[#F4F6FB]'
                            : 'text-[#8C3F24] dark:text-[#F5B69E]'
                        }`}
                      >
                        {isTwinActive ? 'Published' : 'Paused'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]">
                  <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    All candidate interview responses are strictly grounded in your validated resume facts.
                  </p>
                </div>
                </div>
              </StaggerItem>
            </div>

            {resolvedSlug && (
              <ScrollReveal distance={20}>
                <A2AActivityPanel
                  slug={resolvedSlug}
                  editToken={cachedA2AEditToken}
                  refreshKey={a2aRefreshKey}
                  onOpenSimulator={() => setIsA2ASimulatorOpen(true)}
                />
              </ScrollReveal>
            )}

            <section aria-label="Verified extraction dossier" className="space-y-6">
              <ScrollReveal
                distance={18}
                className="pt-6 border-t border-[#E2E5F0] dark:border-[#23293D]"
                innerClassName="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
              >
                <div>
                  <span className="font-mono font-bold uppercase tracking-widest text-[10px] sm:text-[11px] text-[#8C3F24] dark:text-[#F5B69E] block">
                    VERIFIED EXTRACTION DOSSIER
                  </span>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-1">
                    Parsed Resume Architecture
                  </h2>
                </div>

                <span className="inline-flex items-center px-3.5 py-1.5 rounded-full font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D] shrink-0 self-start sm:self-auto">
                  {verifiedSkills.length} SKILLS &middot; {verifiedExperience.length} ROLES &middot; {verifiedEducation.length} DEGREES
                </span>
              </ScrollReveal>

              <ScrollReveal distance={20}>
                <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 shadow-sm dark:shadow-black/25">
                  <h3 className="pb-4 border-b border-[#E2E5F0] dark:border-[#23293D] mb-4 font-display font-bold tracking-tight text-lg sm:text-xl text-[#111322] dark:text-[#F4F6FB]">
                    Verified Competency Matrix
                  </h3>

                  {verifiedSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {verifiedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] transition-colors"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-[#6E748F] dark:text-[#7A819E] leading-relaxed">
                      No explicit skills list was detected in the uploaded PDF. You can add or refine skills directly inside the Resume Builder.
                    </p>
                  )}
                </div>
              </ScrollReveal>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <StaggerItem
                  index={0}
                  distance={20}
                  className="lg:col-span-7 h-full min-w-0"
                  innerClassName="h-full lg:relative"
                >
                  <div className="lg:absolute lg:inset-0 flex flex-col bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 shadow-sm dark:shadow-black/25">
                    <div className="shrink-0 flex items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D] mb-4">
                      <h3 className="font-display font-bold tracking-tight text-lg text-[#111322] dark:text-[#F4F6FB]">
                        Education
                      </h3>

                      <span className="px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                        {verifiedEducation.length} {verifiedEducation.length === 1 ? 'DEGREE' : 'DEGREES'}
                      </span>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto pr-2">
                      {verifiedEducation.length > 0 ? (
                        <div className="divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                          {verifiedEducation.map((edu, idx) => (
                            <div
                              key={`${edu.degree || 'edu'}-${idx}`}
                              className={idx === 0 ? 'pb-3.5' : idx === verifiedEducation.length - 1 ? 'pt-3.5' : 'py-3.5'}
                            >
                              <p className="font-display font-bold tracking-tight text-sm text-[#111322] dark:text-[#F4F6FB] leading-snug break-words [overflow-wrap:anywhere]">
                                {edu.degree || 'Academic Credential'}
                              </p>
                              {edu.institution && (
                                <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] mt-1 break-words [overflow-wrap:anywhere]">
                                  {edu.institution}
                                </p>
                              )}
                              {edu.year && (
                                <span className="inline-block mt-2 font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D]">
                                  {edu.year}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-[#6E748F] dark:text-[#7A819E] leading-relaxed">
                          No education records parsed.
                        </p>
                      )}
                    </div>
                  </div>
                </StaggerItem>

                <StaggerItem
                  index={1}
                  distance={20}
                  className="lg:col-span-5 h-full min-w-0"
                  innerClassName="h-full"
                >
                  <div className="h-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 shadow-sm dark:shadow-black/25 space-y-4">
                    <h3 className="pb-4 border-b border-[#E2E5F0] dark:border-[#23293D] font-display font-bold tracking-tight text-lg text-[#111322] dark:text-[#F4F6FB]">
                      Parsed Contact Details
                    </h3>

                    <div className="space-y-3 text-xs sm:text-sm">
                      {twinProfile?.title && (
                        <div className="p-3 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-0.5">
                            ROLE TITLE
                          </span>
                          <span className="font-medium text-[#111322] dark:text-[#F4F6FB]">
                            {twinProfile.title}
                          </span>
                        </div>
                      )}

                      {hasContactDetails ? (
                        <>
                          {twinProfile?.email && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]">
                              <Mail className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="text-[#111322] dark:text-[#A3A9C2] break-all">
                                {twinProfile.email}
                              </span>
                            </div>
                          )}
                          {twinProfile?.phone && (
                            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]">
                              <Phone className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="text-[#111322] dark:text-[#A3A9C2]">
                                {twinProfile.phone}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-[#6E748F] dark:text-[#7A819E] leading-relaxed">
                          No direct contact email or phone detected in PDF.
                        </p>
                      )}

                      <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]">
                        <Radio className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="font-mono text-xs text-[#2D295E] dark:text-[#8DB9F0] break-all">
                          {resolvedSlug ? `/twin/${resolvedSlug}` : 'Pending public slug'}
                        </span>
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              </div>

              <div className="w-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 shadow-sm dark:shadow-black/25">
                <ScrollReveal
                  distance={18}
                  innerClassName="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D] mb-5"
                >
                  <h3 className="font-display font-bold tracking-tight text-lg sm:text-xl text-[#111322] dark:text-[#F4F6FB]">
                    Experience &amp; Career Impact
                  </h3>

                  <span className="px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D]">
                    {verifiedExperience.length} {verifiedExperience.length === 1 ? 'ROLE' : 'ROLES'}
                  </span>
                </ScrollReveal>

                {verifiedExperience.length > 0 ? (
                  <div className="relative pl-6 border-l border-[#E2E5F0] dark:border-[#23293D] space-y-6">
                    {verifiedExperience.map((exp, idx) => (
                      <StaggerItem
                        key={`${exp.role || exp.title || 'role'}-${idx}`}
                        index={idx}
                        step={0.05}
                        maxDelay={0.2}
                        distance={18}
                      >
                        <div className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[29px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#D98263] dark:bg-[#F5B69E] ring-4 ring-white dark:ring-[#131724]"
                          />

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
                            <h4 className="font-display font-bold tracking-tight text-base text-[#111322] dark:text-[#F4F6FB] break-words [overflow-wrap:anywhere]">
                              {exp.role || exp.title || 'Experience Role'}
                            </h4>
                            {exp.duration && (
                              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D] w-fit shrink-0">
                                {exp.duration}
                              </span>
                            )}
                          </div>

                          {exp.company && (
                            <p className="text-xs sm:text-sm font-medium text-[#2D295E] dark:text-[#8DB9F0] mt-0.5 break-words [overflow-wrap:anywhere]">
                              {exp.company}
                            </p>
                          )}

                          {exp.description && (
                            <p className="text-sm leading-relaxed text-[#4E536B] dark:text-[#A3A9C2] mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      </StaggerItem>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#6E748F] dark:text-[#7A819E] leading-relaxed">
                    No structured experience entries were extracted from this PDF.
                  </p>
                )}
              </div>

              <ScrollReveal distance={20}>
                <div className="rounded-2xl bg-[#2D295E] dark:bg-[#131724] text-white dark:text-[#F4F6FB] border border-[#2D295E] dark:border-[#23293D] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm dark:shadow-black/30">
                  <div className="space-y-1">
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#F5B69E] block">
                      NEXT STEP
                    </span>
                    <p className="font-display font-semibold tracking-tight text-base sm:text-lg text-white dark:text-[#F4F6FB]">
                      Want to refine extracted details or preview the recruiter interview?
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {resolvedSlug && (
                      <button
                        type="button"
                        onClick={() => navigate(`/digital-twin/${resolvedSlug}/resume-builder`)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 dark:bg-[#1B2032] dark:hover:bg-[#232940] text-white dark:text-[#F4F6FB] border border-white/20 dark:border-[#23293D] text-xs font-sans font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8DB9F0]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#F5B69E]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Customize A4 Resume</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => resolvedSlug && navigate(`/twin/${resolvedSlug}`)}
                      disabled={!resolvedSlug}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#EEF0F8] text-[#2D295E] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#8DB9F0]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Open Live Recruiter Chat</span>
                    </button>
                  </div>
                </div>
              </ScrollReveal>
            </section>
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
                className="fixed inset-0 z-[100] bg-[#111322]/60 dark:bg-[#0B0E17]/75 flex items-center justify-center p-3 sm:p-4"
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
                  className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl w-full max-w-sm sm:max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-5 sm:p-6 shadow-xl dark:shadow-black/50 space-y-4 outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono uppercase tracking-widest text-[10px] sm:text-[11px] font-bold text-[#8C3F24] dark:text-[#F5B69E] block">
                        RECRUITER ACCESS PASS
                      </span>
                      <h2
                        id="qr-modal-title"
                        className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] mt-0.5"
                      >
                        Scan to Interview Twin
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsQrModalOpen(false)}
                      aria-label="Close QR share modal"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#7A819E] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex justify-center">
                    <div
                      ref={qrWrapperRef}
                      className="bg-white p-3 sm:p-4 rounded-2xl border border-[#E2E5F0] shadow-xs inline-flex max-w-full mx-auto [&_canvas]:max-w-full [&_canvas]:h-auto"
                    >
                      <QRCodeCanvas
                        value={publicLink}
                        size={184}
                        bgColor="#FFFFFF"
                        fgColor="#111322"
                        level="M"
                        includeMargin={false}
                      />
                    </div>
                  </div>

                  <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3.5 py-2 text-center font-mono text-xs text-[#4E536B] dark:text-[#A3A9C2] break-all">
                    {publicLink}
                  </div>

                  <div className="flex flex-col gap-2.5 w-full mt-4">
                    <div className="grid grid-cols-2 gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-sm font-sans font-medium transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span className="text-[#059669] dark:text-[#34D399]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] text-sm font-sans font-medium transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                      >
                        <ExternalLink className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Open Chat</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-sans font-medium bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] shadow-sm transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
                    >
                      <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Download QR PNG</span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {(isA2ACardOpen || isA2ASimulatorOpen || (isVoiceCallOpen && isTwinActive)) && resolvedSlug && (
        <Suspense fallback={null}>
          {isA2ACardOpen && (
            <AgentCardModal
              isOpen={isA2ACardOpen}
              onClose={() => setIsA2ACardOpen(false)}
              slug={resolvedSlug}
              twinName={twinProfile?.name}
              onOpenSimulator={() => setIsA2ASimulatorOpen(true)}
            />
          )}
          {isA2ASimulatorOpen && (
            <RecruiterAgentSimulatorModal
              isOpen={isA2ASimulatorOpen}
              onClose={() => setIsA2ASimulatorOpen(false)}
              slug={resolvedSlug}
              twinName={twinProfile?.name}
              onSimulationComplete={() => setA2aRefreshKey((prev) => prev + 1)}
            />
          )}
          {isVoiceCallOpen && isTwinActive && (
            <VoiceCallModal
              isOpen={isVoiceCallOpen}
              onClose={() => setIsVoiceCallOpen(false)}
              slug={resolvedSlug}
              twinName={twinProfile?.name}
              twinTitle={twinProfile?.title}
            />
          )}
        </Suspense>
      )}
    </MarketingLayout>
  );
}
