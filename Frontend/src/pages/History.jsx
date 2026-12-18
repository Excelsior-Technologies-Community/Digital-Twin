import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  RefreshCw,
  Search,
  X,
  MessageSquare,
  ArrowUpRight,
  FileText,
  Copy,
  Check,
  Trash2,
  UploadCloud,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Pause,
  Play,
} from 'lucide-react';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import { ScrollReveal, StaggerItem } from '../components/MotionReveal';
import InteractiveGridPattern from '../components/InteractiveGridPattern';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useSEO } from '../hooks/useSEO';
import { getRateLimitMessage, isRateLimitError } from '../utils/rateLimit';

const TONE_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'Professional', label: 'Professional' },
  { value: 'Direct & Technical', label: 'Direct & Technical' },
  { value: 'Confident & Executive', label: 'Confident & Executive' },
  { value: 'Friendly & Conversational', label: 'Friendly & Conversational' },
];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Most Recent' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Name (A–Z)' },
];

const safeGetStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (typeof raw === 'string' && raw.trim() && raw !== 'undefined' && raw !== 'null') {
      return raw.trim();
    }
    return null;
  } catch {
    return null;
  }
};

const safeSetStorageItem = (key, value) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

const safeRemoveStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(key);
  } catch {}
};

const formatShortDate = (isoValue) => {
  if (!isoValue) return '—';
  try {
    const date = new Date(isoValue);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
};

const normalizeSkills = (rawSkills) => {
  let items = [];
  if (Array.isArray(rawSkills)) {
    items = rawSkills;
  } else if (typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = [];
      }
    } else if (trimmed) {
      items = trimmed.split(',');
    }
  }

  const seen = new Set();
  const normalized = [];
  for (const entry of items) {
    const label =
      typeof entry === 'string'
        ? entry.trim()
        : entry && typeof entry === 'object'
          ? String(entry.name || entry.label || entry.title || '').trim()
          : '';
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(label);
  }
  return normalized;
};

const countStructuredItems = (rawValue) => {
  if (Array.isArray(rawValue)) {
    return rawValue.filter((entry) => entry && typeof entry === 'object').length;
  }
  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!trimmed.startsWith('[')) return 0;
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed)
        ? parsed.filter((entry) => entry && typeof entry === 'object').length
        : 0;
    } catch {
      return 0;
    }
  }
  return 0;
};

const extractErrorMessage = (error, fallback, actionLabel = 'continue') => {
  if (!error?.response) {
    return 'Cannot reach the server. Check your connection or ensure the backend is running.';
  }
  if (isRateLimitError(error)) {
    return getRateLimitMessage(error, actionLabel);
  }
  const backendMessage = error?.response?.data?.message || error?.response?.data?.error;
  if (typeof backendMessage === 'string' && backendMessage.trim()) {
    return backendMessage.trim();
  }
  return fallback;
};

const copyTextToClipboard = async (text) => {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  if (typeof document !== 'undefined') {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
  }
};

export default function History() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { activeTwinSlug, selectActiveTwin } = useAuth();
  const { toast } = useToast();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedTone, setSelectedTone] = useState('ALL');
  const [sortBy, setSortBy] = useState('recent');
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [twins, setTwins] = useState([]);
  const [archiveSummary, setArchiveSummary] = useState({ totalCount: 0, totalInquiries: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [openingBuilderSlug, setOpeningBuilderSlug] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState(null);
  const [pendingDeleteTwin, setPendingDeleteTwin] = useState(null);
  const [deletingSlug, setDeletingSlug] = useState(null);
  const [togglingStatusSlug, setTogglingStatusSlug] = useState(null);

  const isMountedRef = useRef(true);
  const hasLoadedOnceRef = useRef(false);
  const builderLockRef = useRef(false);
  const deleteLockRef = useRef(false);
  const copyTimerRef = useRef(null);
  const deleteModalRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useSEO({
    title: 'Resume Archive — Digital Twin',
    description:
      'Access stored Digital Twin profiles, switch active public links, and manage resume archives.',
    path: '/history',
    noindex: true,
  });

  const handleSearchChange = (e) => {
    const nextValue = e.target.value;
    setSearchInput(nextValue);
    if (!nextValue.trim()) {
      setDebouncedSearch('');
    }
  };

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      return undefined;
    }
    const timerId = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 280);
    return () => clearTimeout(timerId);
  }, [searchInput]);

  useEffect(() => {
    if (!pendingDeleteTwin || typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [pendingDeleteTwin]);

  const hasActiveFilters = Boolean(debouncedSearch || selectedTone !== 'ALL');

  useEffect(() => {
    const controller = new AbortController();

    const loadArchive = async () => {
      setErrorMessage('');
      if (hasLoadedOnceRef.current) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const params = { sort: sortBy };
        if (debouncedSearch) {
          params.search = debouncedSearch;
        }
        if (selectedTone && selectedTone !== 'ALL') {
          params.tone = selectedTone;
        }

        const response = await api.get('/twins/my-twins', {
          params,
          signal: controller.signal,
        });

        if (!isMountedRef.current || controller.signal.aborted) return;

        const payload = response.data?.data;
        const list = Array.isArray(payload?.twins) ? payload.twins : [];
        const fetchedCount =
          typeof payload?.totalCount === 'number' ? payload.totalCount : list.length;

        setTwins(list);
        hasLoadedOnceRef.current = true;

        if (!debouncedSearch && selectedTone === 'ALL') {
          const sumInquiries = list.reduce(
            (sum, item) => sum + (Number(item?.conversationCount) || 0),
            0
          );
          setArchiveSummary({ totalCount: fetchedCount, totalInquiries: sumInquiries });
        }
      } catch (error) {
        if (
          error?.code === 'ERR_CANCELED' ||
          error?.name === 'CanceledError' ||
          controller.signal.aborted
        ) {
          return;
        }
        if (isMountedRef.current) {
          setErrorMessage(
            extractErrorMessage(
              error,
              'Unable to load your resume archive right now.',
              'reload your archive'
            )
          );
        }
      } finally {
        if (isMountedRef.current && !controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    loadArchive();

    return () => {
      controller.abort();
    };
  }, [debouncedSearch, selectedTone, sortBy, refreshNonce]);

  const handleRefresh = () => {
    setRefreshNonce((prev) => prev + 1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedTone('ALL');
  };

  const handleOpenDashboard = (twin) => {
    if (!twin?.publicSlug) return;
    selectActiveTwin(twin.publicSlug);
    navigate('/digital-twin', { state: { resumeData: twin } });
  };

  const handleOpenResumeBuilder = async (twin) => {
    const slug = twin?.publicSlug;
    if (!slug || builderLockRef.current) return;

    const existingToken = safeGetStorageItem(`twinEditToken:${slug}`);
    if (existingToken) {
      selectActiveTwin(slug);
      navigate(`/digital-twin/${encodeURIComponent(slug)}/resume-builder`, {
        state: { resumeData: twin },
      });
      return;
    }

    builderLockRef.current = true;
    setOpeningBuilderSlug(slug);

    try {
      const response = await api.post(`/twins/my-twins/${encodeURIComponent(slug)}/edit-token`);
      if (!isMountedRef.current) return;

      const payload = response.data?.data;
      if (payload?.editToken) {
        safeSetStorageItem(`twinEditToken:${slug}`, payload.editToken);
      }
      selectActiveTwin(slug);
      navigate(`/digital-twin/${encodeURIComponent(slug)}/resume-builder`, {
        state: { resumeData: payload?.twin || twin },
      });
    } catch (error) {
      if (isMountedRef.current) {
        toast.error(
          extractErrorMessage(
            error,
            'Unable to open Resume Builder for this Digital Twin.',
            'open Resume Builder'
          )
        );
      }
    } finally {
      builderLockRef.current = false;
      if (isMountedRef.current) {
        setOpeningBuilderSlug(null);
      }
    }
  };

  const handleCopyPublicLink = async (twin) => {
    const slug = twin?.publicSlug;
    if (!slug || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/twin/${slug}`;

    try {
      await copyTextToClipboard(shareUrl);
      if (!isMountedRef.current) return;
      setCopiedSlug(slug);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedSlug(null);
        }
      }, 2000);
      toast.success('Public recruiter link copied.');
    } catch {
      toast.error('Unable to copy link from your browser.');
    }
  };

  const handleToggleTwinStatus = async (twin) => {
    const slug = twin?.publicSlug;
    if (!slug || togglingStatusSlug) return;

    const currentlyActive = twin.isActive !== false && twin.isActive !== 0;
    const nextActive = !currentlyActive;

    setTogglingStatusSlug(slug);
    setTwins((prev) =>
      prev.map((item) => (item.publicSlug === slug ? { ...item, isActive: nextActive } : item))
    );

    try {
      const response = await api.patch(`/twins/my-twins/${encodeURIComponent(slug)}/status`, {
        isActive: nextActive,
      });
      if (!isMountedRef.current) return;

      const updatedTwin = response.data?.twin;
      if (response.data?.success && updatedTwin) {
        setTwins((prev) =>
          prev.map((item) =>
            item.publicSlug === slug
              ? {
                  ...item,
                  ...updatedTwin,
                  isActive: updatedTwin.isActive !== false && updatedTwin.isActive !== 0,
                }
              : item
          )
        );
      }

      toast.success(
        nextActive
          ? 'Public Digital Twin link resumed.'
          : 'Public Digital Twin link paused. Direct visitors cannot access it until resumed.'
      );
    } catch (error) {
      if (isMountedRef.current) {
        setTwins((prev) =>
          prev.map((item) =>
            item.publicSlug === slug ? { ...item, isActive: currentlyActive } : item
          )
        );
        toast.error(
          extractErrorMessage(
            error,
            'Failed to update Digital Twin link status.',
            'update Digital Twin link status'
          )
        );
      }
    } finally {
      if (isMountedRef.current) {
        setTogglingStatusSlug(null);
      }
    }
  };

  const closeDeleteModal = useCallback(() => {
    if (deleteLockRef.current) return;
    setPendingDeleteTwin(null);
  }, []);

  useFocusTrap(Boolean(pendingDeleteTwin), deleteModalRef, closeDeleteModal);

  const handleConfirmDelete = async () => {
    const slug = pendingDeleteTwin?.publicSlug;
    if (!slug || deleteLockRef.current) return;

    const deletedInquiries = Number(pendingDeleteTwin?.conversationCount) || 0;
    deleteLockRef.current = true;
    setDeletingSlug(slug);

    try {
      const response = await api.delete(`/twins/my-twins/${encodeURIComponent(slug)}`);
      if (!isMountedRef.current) return;

      safeRemoveStorageItem(`twinEditToken:${slug}`);

      const storedSlug = safeGetStorageItem('activeTwinSlug');
      if (activeTwinSlug === slug || storedSlug === slug) {
        const nextSlug = response.data?.data?.nextActiveTwinSlug || null;
        selectActiveTwin(nextSlug);
      }

      setTwins((prev) => prev.filter((item) => item.publicSlug !== slug));
      setArchiveSummary((prev) => ({
        totalCount: Math.max(0, prev.totalCount - 1),
        totalInquiries: Math.max(0, prev.totalInquiries - deletedInquiries),
      }));
      setPendingDeleteTwin(null);
      toast.success('Digital Twin removed from your archive.');
    } catch (error) {
      if (isMountedRef.current) {
        toast.error(
          extractErrorMessage(
            error,
            'Failed to delete this Digital Twin from your archive.',
            'delete a Digital Twin'
          )
        );
      }
    } finally {
      deleteLockRef.current = false;
      if (isMountedRef.current) {
        setDeletingSlug(null);
      }
    }
  };

  const activeTwinDisplay = useMemo(() => {
    if (!activeTwinSlug) return null;
    const match = twins.find((item) => item.publicSlug === activeTwinSlug);
    return match ? match.name : activeTwinSlug;
  }, [twins, activeTwinSlug]);

  const displayedInquiriesCount = useMemo(() => {
    if (!hasActiveFilters) return archiveSummary.totalInquiries;
    return twins.reduce((sum, item) => sum + (Number(item?.conversationCount) || 0), 0);
  }, [hasActiveFilters, archiveSummary.totalInquiries, twins]);

  const displayedTotalResumes = hasActiveFilters
    ? archiveSummary.totalCount || twins.length
    : archiveSummary.totalCount;

  return (
    <MarketingLayout>
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 font-sans">
        <section
          aria-label="Resume archive overview"
          className="rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] overflow-hidden"
        >
          <div className="relative px-5 py-6 sm:px-8 sm:py-8 overflow-hidden">
            <InteractiveGridPattern cellSize={32} />

            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="min-w-0 max-w-2xl">
                <p className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                  Candidate Archive Folio
                </p>
                <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-[36px] leading-[1.12] tracking-tight text-[#111322] dark:text-[#F4F6FB] mt-2">
                  Resume History.
                </h1>
                <p className="mt-2.5 font-sans text-sm sm:text-[15px] text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  Switch active twins, reopen any version in Resume Builder, or share your verified public links.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isLoading || isRefreshing}
                  aria-label="Refresh resume archive"
                  title="Refresh resume archive"
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <RefreshCw
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={`w-4 h-4 ${
                      isRefreshing && !shouldReduceMotion ? 'animate-spin motion-reduce:animate-none' : ''
                    }`}
                  />
                </button>

                <Link
                  to="/studio"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-sm font-sans font-semibold shadow-xs transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Upload New Resume</span>
                </Link>
              </div>
            </div>
          </div>

          <ScrollReveal
            distance={16}
            duration={0.5}
            delay={0.05}
            className="border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60"
            innerClassName="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E5F0] dark:divide-[#23293D]"
          >
            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                Archived Resumes
              </span>
              <p className="mt-1 font-mono text-lg font-bold text-[#111322] dark:text-[#F4F6FB] tabular-nums">
                {displayedTotalResumes}
              </p>
            </div>

            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                Recruiter Inquiries
              </span>
              <p className="mt-1 font-mono text-lg font-bold text-[#111322] dark:text-[#F4F6FB] tabular-nums">
                {displayedInquiriesCount}
              </p>
            </div>

            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                Active Workspace
              </span>
              {activeTwinDisplay ? (
                <p
                  title={activeTwinSlug || undefined}
                  className="mt-1.5 font-sans text-sm font-semibold text-[#111322] dark:text-[#F4F6FB] truncate"
                >
                  {activeTwinDisplay}
                </p>
              ) : (
                <p className="mt-1.5 font-mono text-xs text-[#6E748F] dark:text-[#7A819E]">
                  None selected
                </p>
              )}
            </div>
          </ScrollReveal>
        </section>

        <section aria-label="Filter and sort archive" className="mt-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 lg:max-w-sm">
              <Search
                strokeWidth={1.75}
                aria-hidden="true"
                className="w-4 h-4 text-[#6E748F] dark:text-[#7A819E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchInput}
                onChange={handleSearchChange}
                aria-label="Search uploaded resumes"
                placeholder="Search by name, role, tone, or slug..."
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] text-sm font-sans text-[#111322] dark:text-[#F4F6FB] placeholder-[#6E748F] dark:placeholder-[#7A819E] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E]/35 dark:focus-visible:ring-[#8DB9F0]/40 transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E748F] dark:text-[#7A819E] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
              <div
                role="group"
                aria-label="Filter by speaking tone"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0"
              >
                {TONE_OPTIONS.map((option) => {
                  const isSelected = selectedTone === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTone(option.value)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-sans font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                        isSelected
                          ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                          : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] hover:text-[#111322] dark:hover:text-[#F4F6FB]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort resume archive"
                  className="w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] text-xs font-sans font-medium text-[#111322] dark:text-[#F4F6FB] cursor-pointer focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E]/35 dark:focus-visible:ring-[#8DB9F0]/40 transition-colors"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Archived resumes" className="mt-6">
          {isLoading ? (
            <div
              role="status"
              aria-live="polite"
              aria-label="Loading archived resumes"
              className="space-y-4"
            >
              <span className="sr-only">Loading your resume archive...</span>
              {[0, 1, 2].map((skeletonIndex) => (
                <div
                  key={skeletonIndex}
                  className="rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-4 w-7 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-5 w-24 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-5 w-32 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none hidden sm:block" />
                    </div>
                    <div className="h-4 w-28 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
                    <div className="lg:col-span-8 space-y-3">
                      <div className="h-6 w-56 rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-4 w-40 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-3.5 w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-3.5 w-4/5 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                    </div>
                    <div className="lg:col-span-4 space-y-2.5">
                      <div className="h-11 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                      <div className="h-11 w-full rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="w-5 h-5 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-base text-rose-900 dark:text-rose-100 tracking-tight">
                    Unable to Load Resume Archive
                  </h2>
                  <p className="font-sans text-sm text-rose-700 dark:text-rose-300">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-white dark:bg-[#131724] text-sm font-sans font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-950/65 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Try Again</span>
              </button>
            </div>
          ) : twins.length === 0 && hasActiveFilters ? (
            <div className="rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] p-8 sm:p-12 text-center space-y-4">
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display font-bold text-xl text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  No Matching Resumes Found
                </h2>
                <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2]">
                  No archived twins matched your current search or tone filter.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] text-sm font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                Reset Filters
              </button>
            </div>
          ) : twins.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] p-8 sm:p-14 text-center space-y-5 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="font-display font-bold text-2xl text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  Your archive is ready for its first resume.
                </h2>
                <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                  Upload a PDF in Ingestion Studio while signed in to create your first Digital Twin and manage revisions from here.
                </p>
              </div>
              <Link
                to="/studio"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-sm font-sans font-semibold shadow-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                <UploadCloud className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Launch Ingestion Studio</span>
              </Link>
            </div>
          ) : (
            <div className={`space-y-4 transition-opacity ${isRefreshing ? 'opacity-65' : 'opacity-100'}`}>
              {twins.map((twin, idx) => {
                const isActiveTwin = Boolean(activeTwinSlug && twin.publicSlug === activeTwinSlug);
                const isTwinActive = twin.isActive !== false && twin.isActive !== 0;
                const isTogglingStatus = togglingStatusSlug === twin.publicSlug;
                const skills = normalizeSkills(twin.skills);
                const visibleSkills = skills.slice(0, 6);
                const remainingSkillsCount = Math.max(0, skills.length - visibleSkills.length);
                const experienceCount = countStructuredItems(twin.experience);
                const educationCount = countStructuredItems(twin.education);
                const conversationCount = Number(twin.conversationCount) || 0;
                const isOpeningBuilder = openingBuilderSlug === twin.publicSlug;
                const isCopied = copiedSlug === twin.publicSlug;
                const indexLabel = String(idx + 1).padStart(2, '0');

                return (
                  <StaggerItem
                    as="article"
                    key={twin.publicSlug || twin.id}
                    index={idx % 6}
                    step={0.05}
                    maxDelay={0.2}
                    distance={20}
                    className="h-full min-w-0"
                    innerClassName="h-full"
                  >
                    <div
                      className={`h-full rounded-2xl border bg-white dark:bg-[#131724] shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] overflow-hidden transition-colors ${
                        isActiveTwin
                          ? 'border-[#2D295E]/60 dark:border-[#8DB9F0]/60 ring-1 ring-[#2D295E]/15 dark:ring-[#8DB9F0]/20'
                          : 'border-[#E2E5F0] dark:border-[#23293D]'
                      }`}
                    >
                      <div className="px-5 py-3 border-b border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/60 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#6E748F] dark:text-[#7A819E] tabular-nums">
                          {indexLabel}
                        </span>

                        {isActiveTwin && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECEEF9] text-[#2D295E] border border-[#CFD4E6] dark:bg-[#8DB9F0]/15 dark:text-[#8DB9F0] dark:border-[#8DB9F0]/30 font-mono text-[10px] font-semibold uppercase tracking-widest">
                            Active Twin
                          </span>
                        )}

                        {!isTwinActive && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 font-mono text-[10px] font-semibold uppercase tracking-widest">
                            Paused
                          </span>
                        )}

                        {twin.tone && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border bg-[#FFF1EB] text-[#8C3F24] border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 font-mono text-[10px] font-medium">
                            {twin.tone}
                          </span>
                        )}

                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E] max-w-full break-all">
                          /twin/{twin.publicSlug}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E]">
                        <span>Updated {formatShortDate(twin.updatedAt)}</span>
                        <span className="hidden sm:inline">Uploaded {formatShortDate(twin.createdAt)}</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            conversationCount > 0
                              ? 'text-[#2D295E] dark:text-[#8DB9F0]'
                              : 'text-[#6E748F] dark:text-[#7A819E]'
                          }`}
                        >
                          {conversationCount} recruiter{' '}
                          {conversationCount === 1 ? 'inquiry' : 'inquiries'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
                      <div className="lg:col-span-8 min-w-0 flex flex-col justify-between gap-4">
                        <div>
                          <h2 className="font-display font-bold text-xl sm:text-2xl leading-snug tracking-tight text-[#111322] dark:text-[#F4F6FB] break-words [overflow-wrap:anywhere]">
                            {twin.name}
                          </h2>
                          {twin.title && (
                            <p className="font-sans text-sm font-medium text-[#2D295E] dark:text-[#8DB9F0] mt-0.5 break-words [overflow-wrap:anywhere]">
                              {twin.title}
                            </p>
                          )}

                          {twin.bio && (
                            <p className="font-sans line-clamp-2 text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-2.5">
                              {twin.bio}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          {visibleSkills.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {visibleSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="px-2.5 py-1 rounded-lg border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] text-xs font-sans text-[#111322] dark:text-[#F4F6FB]"
                                >
                                  {skill}
                                </span>
                              ))}
                              {remainingSkillsCount > 0 && (
                                <span className="px-2 py-1 font-mono text-[11px] font-medium text-[#6E748F] dark:text-[#7A819E]">
                                  +{remainingSkillsCount} more
                                </span>
                              )}
                            </div>
                          )}

                          {(experienceCount > 0 || educationCount > 0) && (
                            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#6E748F] dark:text-[#7A819E] pt-0.5 tabular-nums">
                              {experienceCount > 0 && (
                                <span>
                                  {experienceCount} {experienceCount === 1 ? 'role' : 'roles'}
                                </span>
                              )}
                              {experienceCount > 0 && educationCount > 0 && (
                                <span aria-hidden="true" className="text-[#CFD4E6] dark:text-[#323A54]">
                                  &middot;
                                </span>
                              )}
                              {educationCount > 0 && (
                                <span>
                                  {educationCount}{' '}
                                  {educationCount === 1 ? 'credential' : 'credentials'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-4 flex flex-col justify-between gap-2.5 lg:border-l lg:border-[#E2E5F0] lg:dark:border-[#23293D] lg:pl-5">
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDashboard(twin)}
                            className={`w-full min-h-[44px] px-4 rounded-xl text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                              isActiveTwin
                                ? 'bg-[#201C47] hover:bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17]'
                                : 'bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17]'
                            }`}
                          >
                            <span>{isActiveTwin ? 'Active Dashboard' : 'Open Dashboard'}</span>
                            <ArrowUpRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenResumeBuilder(twin)}
                            disabled={Boolean(openingBuilderSlug)}
                            className="w-full min-h-[44px] px-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-sm font-sans font-medium text-[#111322] dark:text-[#F4F6FB] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            {isOpeningBuilder ? (
                              <>
                                <Loader2
                                  className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Preparing Editor...</span>
                              </>
                            ) : (
                              <>
                                <FileText
                                  className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Edit in Resume Builder</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyPublicLink(twin)}
                            className="min-h-[44px] px-2.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-xs font-sans font-medium text-[#111322] dark:text-[#F4F6FB] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            {isCopied ? (
                              <>
                                <Check
                                  className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>

                          <Link
                            to={`/twin/${encodeURIComponent(twin.publicSlug)}`}
                            aria-label={`Open public chat for ${twin.name}`}
                            className="min-h-[44px] px-2.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-xs font-sans font-medium text-[#111322] dark:text-[#F4F6FB] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                          >
                            <MessageSquare className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>Chat</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleToggleTwinStatus(twin)}
                            disabled={Boolean(togglingStatusSlug)}
                            aria-label={
                              isTwinActive
                                ? `Pause public link for ${twin.name}`
                                : `Resume public link for ${twin.name}`
                            }
                            className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-sans font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                              isTwinActive
                                ? 'border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB]'
                                : 'border-[#F5B69E] dark:border-[#F5B69E]/40 bg-[#FFF1EB] dark:bg-[#F5B69E]/15 hover:bg-[#FFE6DC] dark:hover:bg-[#F5B69E]/25 text-[#8C3F24] dark:text-[#F5B69E]'
                            }`}
                          >
                            {isTogglingStatus ? (
                              <>
                                <Loader2
                                  className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Saving...</span>
                              </>
                            ) : isTwinActive ? (
                              <>
                                <Pause className="w-3.5 h-3.5 text-[#8C3F24] dark:text-[#F5B69E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>Pause Link</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>Resume Link</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteTwin(twin)}
                            aria-label={`Delete ${twin.name} from archive`}
                            className="min-h-[44px] px-2.5 rounded-xl border text-xs font-sans font-medium text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100/70 dark:text-rose-300 dark:bg-rose-950/40 dark:border-rose-800/60 dark:hover:bg-rose-950/65 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {pendingDeleteTwin && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                onClick={closeDeleteModal}
                className="fixed inset-0 z-[100] bg-[#111322]/45 dark:bg-[#0B0E17]/75 flex items-center justify-center p-3 sm:p-4"
              >
                <motion.div
                  ref={deleteModalRef}
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="delete-twin-modal-title"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-5 sm:p-6 shadow-[0_24px_56px_-16px_rgba(17,19,34,0.22)] dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.75)] space-y-5 outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldAlert className="w-5 h-5 shrink-0 mt-1 text-[#8C3F24] dark:text-[#F5B69E]" strokeWidth={1.75} aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-rose-700 dark:text-rose-300 block">
                          Permanent Removal
                        </span>
                        <h2
                          id="delete-twin-modal-title"
                          className="font-display text-xl font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-0.5"
                        >
                          Delete Digital Twin?
                        </h2>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={closeDeleteModal}
                      disabled={Boolean(deletingSlug)}
                      aria-label="Close delete confirmation"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17] p-3.5 space-y-1">
                    <p className="font-display font-bold text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight break-words">
                      {pendingDeleteTwin.name}
                    </p>
                    <p className="font-mono text-xs text-[#6E748F] dark:text-[#7A819E] break-all">
                      /twin/{pendingDeleteTwin.publicSlug}
                    </p>
                  </div>

                  <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    Deleting removes this Digital Twin profile and its{' '}
                    <span className="font-semibold text-[#111322] dark:text-[#F4F6FB] tabular-nums">
                      {Number(pendingDeleteTwin.conversationCount) || 0}
                    </span>{' '}
                    recruiter conversation{' '}
                    {Number(pendingDeleteTwin.conversationCount) === 1 ? 'log' : 'logs'} permanently.
                    Shared public links for this slug will stop responding immediately.
                  </p>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={closeDeleteModal}
                      disabled={Boolean(deletingSlug)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-sm font-sans font-medium text-[#111322] dark:text-[#F4F6FB] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      disabled={Boolean(deletingSlug)}
                      className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-700 text-white text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      {deletingSlug ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Deleting...</span>
                        </>
                      ) : (
                        <span>Delete Permanently</span>
                      )}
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
