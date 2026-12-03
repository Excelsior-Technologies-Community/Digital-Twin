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
  Sparkles,
  AlertCircle,
  Loader2,
  Briefcase,
  GraduationCap,
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import MarketingLayout from '../components/MarketingLayout';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';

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

const extractErrorMessage = (error, fallback) => {
  if (!error?.response) {
    return 'Cannot reach the server. Check your connection or ensure the backend is running.';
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

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Resume Archive — Digital Twin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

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
            extractErrorMessage(error, 'Unable to load your resume archive right now.')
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
          extractErrorMessage(error, 'Unable to open Resume Builder for this Digital Twin.')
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
          extractErrorMessage(error, 'Failed to delete this Digital Twin from your archive.')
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
          className="rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] shadow-sm shadow-[#1D2B3A]/5 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden"
        >
          <div className="relative px-5 py-6 sm:px-8 sm:py-8 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 dark:hidden"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(29, 43, 58, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 43, 58, 0.045) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden dark:block absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="min-w-0 max-w-2xl">
                <p className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F]">
                  Candidate Archive Folio
                </p>
                <h1 className="font-serif font-bold text-2xl sm:text-3xl lg:text-[36px] leading-[1.12] tracking-tight text-[#1D2B3A] dark:text-[#F8FAFC] mt-2">
                  Resume History.
                </h1>
                <p className="mt-2.5 text-sm sm:text-[15px] text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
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
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/75 text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/70 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={`w-4 h-4 ${
                      isRefreshing && !shouldReduceMotion ? 'animate-spin motion-reduce:animate-none' : ''
                    }`}
                  />
                </button>

                <Link
                  to="/studio"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-sm font-sans font-semibold shadow-xs transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Upload New Resume</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E1D8] dark:divide-[#334155] border-t border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/55 dark:bg-[#0F172A]/45">
            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                Archived Resumes
              </span>
              <p className="mt-1 font-mono text-lg font-bold text-[#1D2B3A] dark:text-[#F8FAFC] tabular-nums">
                {displayedTotalResumes}
              </p>
            </div>

            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                Recruiter Inquiries
              </span>
              <p className="mt-1 font-mono text-lg font-bold text-[#1D2B3A] dark:text-[#F8FAFC] tabular-nums">
                {displayedInquiriesCount}
              </p>
            </div>

            <div className="px-5 sm:px-8 py-3.5 min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                Active Workspace
              </span>
              {activeTwinDisplay ? (
                <div className="mt-1.5 flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#047857] dark:bg-[#34D399] shrink-0"
                  />
                  <span
                    title={activeTwinSlug || undefined}
                    className="font-sans text-sm font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] truncate"
                  >
                    {activeTwinDisplay}
                  </span>
                </div>
              ) : (
                <p className="mt-1.5 font-mono text-xs text-[#6E6860] dark:text-[#94A3B8]">
                  None selected
                </p>
              )}
            </div>
          </div>
        </section>

        <section aria-label="Filter and sort archive" className="mt-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 lg:max-w-sm">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-[#6E6860] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchInput}
                onChange={handleSearchChange}
                aria-label="Search uploaded resumes"
                placeholder="Search by name, role, tone, or slug..."
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] text-sm text-[#1D2B3A] dark:text-[#F8FAFC] placeholder-[#6E6860] dark:placeholder-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]/40 transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E6860] dark:text-[#94A3B8] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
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
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-sans font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                        isSelected
                          ? 'bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] border-[#1D2B3A] dark:border-[#B25B3E]'
                          : 'bg-[#FCFAF6] dark:bg-[#1E293B] text-[#5C5751] dark:text-[#CBD5E1] border-[#E5E1D8] dark:border-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC]'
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
                  className="w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] text-xs font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] cursor-pointer focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]/40 transition-colors"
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
                  className="rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-[#E5E1D8] dark:border-[#334155] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-4 w-7 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-5 w-24 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-5 w-32 rounded-full bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none hidden sm:block" />
                    </div>
                    <div className="h-4 w-28 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
                    <div className="lg:col-span-8 space-y-3">
                      <div className="h-6 w-56 rounded-lg bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-4 w-40 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-3.5 w-full rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-3.5 w-4/5 rounded bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                    </div>
                    <div className="lg:col-span-4 space-y-2.5">
                      <div className="h-11 w-full rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                      <div className="h-11 w-full rounded-xl bg-[#EDE8DF] dark:bg-[#334155]/75 animate-pulse motion-reduce:animate-none" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/90 dark:bg-rose-950/35 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  aria-hidden="true"
                  className="w-5 h-5 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <h2 className="font-serif font-bold text-base text-rose-900 dark:text-rose-100">
                    Unable to Load Resume Archive
                  </h2>
                  <p className="text-sm text-rose-800 dark:text-rose-200">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#1E293B] text-sm font-sans font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
            </div>
          ) : twins.length === 0 && hasActiveFilters ? (
            <div className="rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] p-8 sm:p-12 text-center space-y-4">
              <div className="w-11 h-11 rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9] dark:bg-[#0F172A] flex items-center justify-center mx-auto">
                <Search className="w-5 h-5 text-[#6E6860] dark:text-[#94A3B8]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-serif font-bold text-xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                  No Matching Resumes Found
                </h2>
                <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1]">
                  No archived twins matched your current search or tone filter.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9] dark:bg-[#0F172A] text-sm font-sans font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
              >
                Reset Filters
              </button>
            </div>
          ) : twins.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] p-8 sm:p-14 text-center space-y-5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
              <div className="w-12 h-12 rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9] dark:bg-[#0F172A] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="font-serif font-bold text-2xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                  Your archive is ready for its first resume.
                </h2>
                <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                  Upload a PDF in Ingestion Studio while signed in to create your first Digital Twin and manage revisions from here.
                </p>
              </div>
              <Link
                to="/studio"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-sm font-sans font-semibold shadow-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Launch Ingestion Studio</span>
              </Link>
            </div>
          ) : (
            <div className={`space-y-4 transition-opacity ${isRefreshing ? 'opacity-65' : 'opacity-100'}`}>
              {twins.map((twin, idx) => {
                const isActiveTwin = Boolean(activeTwinSlug && twin.publicSlug === activeTwinSlug);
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
                  <motion.article
                    key={twin.id || twin.publicSlug}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    transition={{
                      duration: shouldReduceMotion ? 0.1 : 0.24,
                      delay: shouldReduceMotion ? 0 : Math.min(idx * 0.04, 0.2),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`rounded-2xl border bg-[#FCFAF6] dark:bg-[#1E293B] shadow-sm shadow-[#1D2B3A]/5 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden transition-colors ${
                      isActiveTwin
                        ? 'border-[#B25B3E]/55 dark:border-[#E07A5F]/55 ring-1 ring-[#B25B3E]/15 dark:ring-[#E07A5F]/15'
                        : 'border-[#E5E1D8] dark:border-[#334155]'
                    }`}
                  >
                    <div className="px-5 py-3 border-b border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/55 dark:bg-[#0F172A]/45 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#6E6860] dark:text-[#94A3B8] tabular-nums">
                          {indexLabel}
                        </span>

                        {isActiveTwin && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/20 dark:border-[#10B981]/25 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-widest">
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-[#34D399]"
                            />
                            Active Twin
                          </span>
                        )}

                        {twin.tone && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] font-mono text-[10px] font-medium text-[#5C5751] dark:text-[#CBD5E1]">
                            {twin.tone}
                          </span>
                        )}

                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] max-w-full break-all">
                          /twin/{twin.publicSlug}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8]">
                        <span>Updated {formatShortDate(twin.updatedAt)}</span>
                        <span className="hidden sm:inline">Uploaded {formatShortDate(twin.createdAt)}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                            conversationCount > 0
                              ? 'text-[#047857] dark:text-[#34D399]'
                              : 'text-[#6E6860] dark:text-[#94A3B8]'
                          }`}
                        >
                          <MessageSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {conversationCount} recruiter{' '}
                            {conversationCount === 1 ? 'inquiry' : 'inquiries'}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
                      <div className="lg:col-span-8 min-w-0 flex flex-col justify-between gap-4">
                        <div>
                          <h2 className="font-serif font-bold text-xl sm:text-2xl leading-snug text-[#1D2B3A] dark:text-[#F8FAFC] break-words [overflow-wrap:anywhere]">
                            {twin.name}
                          </h2>
                          {twin.title && (
                            <p className="text-sm font-medium text-[#B25B3E] dark:text-[#E07A5F] mt-0.5 break-words [overflow-wrap:anywhere]">
                              {twin.title}
                            </p>
                          )}

                          {twin.bio && (
                            <p className="line-clamp-2 text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed mt-2.5">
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
                                  className="px-2.5 py-1 rounded-lg border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/60 text-xs font-sans text-[#1D2B3A] dark:text-[#F8FAFC]"
                                >
                                  {skill}
                                </span>
                              ))}
                              {remainingSkillsCount > 0 && (
                                <span className="px-2 py-1 font-mono text-[11px] font-medium text-[#6E6860] dark:text-[#94A3B8]">
                                  +{remainingSkillsCount} more
                                </span>
                              )}
                            </div>
                          )}

                          {(experienceCount > 0 || educationCount > 0) && (
                            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#6E6860] dark:text-[#94A3B8] pt-0.5">
                              {experienceCount > 0 && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Briefcase className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                                  <span className="tabular-nums">
                                    {experienceCount} {experienceCount === 1 ? 'role' : 'roles'}
                                  </span>
                                </span>
                              )}
                              {educationCount > 0 && (
                                <span className="inline-flex items-center gap-1.5">
                                  <GraduationCap className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
                                  <span className="tabular-nums">
                                    {educationCount}{' '}
                                    {educationCount === 1 ? 'credential' : 'credentials'}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-4 flex flex-col justify-between gap-2.5 lg:border-l lg:border-[#E5E1D8] lg:dark:border-[#334155] lg:pl-5">
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDashboard(twin)}
                            className={`w-full min-h-[44px] px-4 rounded-xl text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                              isActiveTwin
                                ? 'bg-[#1D2B3A] hover:bg-[#2A3D52] dark:bg-[#047857] dark:hover:bg-[#065F46] text-[#FFFFFF]'
                                : 'bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF]'
                            }`}
                          >
                            <span>{isActiveTwin ? 'Active Dashboard' : 'Open Dashboard'}</span>
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenResumeBuilder(twin)}
                            disabled={Boolean(openingBuilderSlug)}
                            className="w-full min-h-[44px] px-4 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/80 dark:bg-[#0F172A]/65 hover:bg-[#EDE8DF] dark:hover:bg-[#334155]/70 text-sm font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            {isOpeningBuilder ? (
                              <>
                                <Loader2
                                  className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Preparing Editor...</span>
                              </>
                            ) : (
                              <>
                                <FileText
                                  className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Edit in Resume Builder</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyPublicLink(twin)}
                            className="min-h-[44px] px-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/45 hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/60 text-xs font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            {isCopied ? (
                              <>
                                <Check
                                  className="w-3.5 h-3.5 text-[#047857] dark:text-[#34D399] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>

                          <Link
                            to={`/twin/${encodeURIComponent(twin.publicSlug)}`}
                            aria-label={`Open public chat for ${twin.name}`}
                            className="min-h-[44px] px-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/45 hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/60 text-xs font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Chat</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteTwin(twin)}
                            aria-label={`Delete ${twin.name} from archive`}
                            className="min-h-[44px] px-2.5 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/75 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/55 text-xs font-sans font-medium text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.article>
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
                className="fixed inset-0 z-[100] bg-[#1D2B3A]/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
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
                  className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-5 sm:p-6 shadow-xl shadow-[#1D2B3A]/15 dark:shadow-black/55 space-y-5 outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        aria-hidden="true"
                        className="w-10 h-10 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center shrink-0"
                      >
                        <ShieldAlert className="w-5 h-5 text-rose-700 dark:text-rose-300" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-rose-700 dark:text-rose-300 block">
                          Permanent Removal
                        </span>
                        <h2
                          id="delete-twin-modal-title"
                          className="font-serif text-xl font-bold text-[#1D2B3A] dark:text-[#F8FAFC] mt-0.5"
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
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5C5751] hover:text-[#1D2B3A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/65 p-3.5 space-y-1">
                    <p className="font-serif font-bold text-base text-[#1D2B3A] dark:text-[#F8FAFC] break-words">
                      {pendingDeleteTwin.name}
                    </p>
                    <p className="font-mono text-xs text-[#6E6860] dark:text-[#94A3B8] break-all">
                      /twin/{pendingDeleteTwin.publicSlug}
                    </p>
                  </div>

                  <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                    Deleting removes this Digital Twin profile and its{' '}
                    <span className="font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] tabular-nums">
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
                      className="min-h-[44px] px-4 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/60 hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/60 text-sm font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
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
