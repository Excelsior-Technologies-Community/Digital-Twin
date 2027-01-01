import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useSEO, getSiteBaseUrl } from '../hooks/useSEO';
import { fetchTwinVoiceStatus } from '../services/voiceApi';
import {
  extractRetryAfterSeconds,
  formatCooldownTime,
  getRateLimitMessage,
  isRateLimitError,
} from '../utils/rateLimit';
import {
  Send,
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  AlertCircle,
  Loader2,
  ArrowDown,
  X,
  RotateCcw,
  RefreshCw,
  Home,
  Pause,
  Play,
  User,
  ShieldCheck,
  MessageSquare,
  Mic,
  MicOff,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import './publicTwinHub.css';

const AgentCardModal = React.lazy(() => import('../components/a2a/AgentCardModal'));
const RecruiterAgentSimulatorModal = React.lazy(
  () => import('../components/a2a/RecruiterAgentSimulatorModal')
);
const VoiceCallModal = React.lazy(() => import('../components/voice/VoiceCallModal'));

const VISITOR_NAME_STORAGE_KEY = 'digitalTwinVisitorName';

const parseModeParam = (value) => {
  if (value === 'voice' || value === 'chat' || value === 'a2a') return value;
  return null;
};

const safeGetLocalStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeGetSessionStorageItem = (key) => {
  if (typeof window === 'undefined' || !window.sessionStorage) return '';
  try {
    return window.sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
};

const safeSetSessionStorageItem = (key, value) => {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {}
};

const TONE_GREETINGS = {
  'Direct & Technical': (name) =>
    `I am ${name}'s Digital Twin. Ask directly about architecture decisions, production systems, tech stack trade-offs, or metrics from the resume.`,
  'Confident & Executive': (name) =>
    `Welcome. I represent ${name}'s verified career record. Ask about leadership scope, strategic outcomes, team scale, or key initiatives.`,
  'Friendly & Conversational': (name) =>
    `Hi there! I'm ${name}'s Digital Twin, here to walk you through their projects, hands-on skills, and career journey. What would you like to explore first?`,
  Professional: (name) =>
    `Hello! I am ${name}'s Digital Twin, grounded in their verified career history, achievements, and technical work. Feel free to ask about their experience, projects, or leadership.`,
};

const buildToneAwareGreeting = (candidateName, tone) => {
  const safeName =
    typeof candidateName === 'string' && candidateName.trim()
      ? candidateName.trim()
      : 'Digital Twin';
  const formatter = TONE_GREETINGS[tone] || TONE_GREETINGS.Professional;
  return formatter(safeName);
};

const DEFAULT_SAMPLE_QUESTIONS = [
  'Tell me about your background.',
  'What are your primary technical strengths?',
  'Describe a challenging engineering project you led.',
  'What is your preferred architectural philosophy?',
];

const buildCleanChatHistory = (messageList) => {
  if (!Array.isArray(messageList) || messageList.length === 0) {
    return [];
  }

  const pairs = [];
  let pendingUser = null;

  for (const msg of messageList) {
    if (!msg || msg.id === 'msg-welcome') continue;

    if (msg.isError) {
      pendingUser = null;
      continue;
    }

    const text = typeof msg.text === 'string' ? msg.text.trim() : '';
    if (!text) continue;

    if (msg.sender === 'user') {
      pendingUser = { role: 'user', text };
    } else if (msg.sender === 'twin' && pendingUser) {
      pairs.push(pendingUser, { role: 'model', text });
      pendingUser = null;
    }
  }

  return pairs.slice(-10);
};

const formatTwinLoadError = (err) => {
  const status = err?.response?.status;
  const responseData = err?.response?.data;
  const backendMessage = responseData?.message || responseData?.error;
  const rawMsg = typeof backendMessage === 'string' ? backendMessage.trim() : '';

  if (status === 403 && (responseData?.code === 'TWIN_PAUSED' || responseData?.paused === true)) {
    return {
      isPaused: true,
      title: 'Link Temporarily Paused',
      message:
        rawMsg ||
        'This Digital Twin link has been temporarily paused by the candidate. Please check back later.',
      canRetry: false,
    };
  }

  if (status === 504 || err?.code === 'ECONNABORTED') {
    return {
      title: 'Connection Timed Out',
      message: 'Connecting to this Digital Twin took too long. Please try again.',
      canRetry: true
    };
  }

  if (err?.isNotFound) {
    return {
      title: 'Digital Twin Not Found',
      message: 'We could not find a Digital Twin profile at this address.',
      canRetry: false
    };
  }

  if (!err?.response) {
    return {
      title: 'Server Unreachable',
      message: 'Unable to reach the server right now. Check your connection and try again.',
      canRetry: true
    };
  }

  if (status === 400) {
    return {
      title: 'Invalid Twin URL',
      message: rawMsg || 'This Digital Twin link format is invalid. Please double-check the URL.',
      canRetry: false
    };
  }

  if (status === 404) {
    return {
      title: 'Digital Twin Not Found',
      message: rawMsg || 'This Digital Twin profile does not exist or may have been removed.',
      canRetry: false
    };
  }

  if (isRateLimitError(err)) {
    return {
      title: 'Too Many Requests',
      message: getRateLimitMessage(err, 'load this Digital Twin'),
      canRetry: true
    };
  }

  return {
    title: 'Digital Twin Unavailable',
    message: rawMsg || 'Something went wrong while connecting to this Digital Twin.',
    canRetry: true
  };
};

const formatChatError = (err) => {
  const status = err?.response?.status;
  const responseData = err?.response?.data;
  const backendMessage = responseData?.message || responseData?.error;

  if (status === 403 && (responseData?.code === 'TWIN_PAUSED' || responseData?.paused === true)) {
    return 'This Digital Twin is currently paused and not accepting new messages.';
  }

  if (isRateLimitError(err)) {
    return getRateLimitMessage(err, 'send another question');
  }

  if (status === 503) {
    return 'Responses are temporarily delayed due to high demand. Please wait a moment and retry.';
  }

  if (status === 504 || err?.code === 'ECONNABORTED') {
    return 'The response timed out. Please retry your question.';
  }

  if (!err?.response) {
    return 'Unable to reach the server. Check your connection and retry.';
  }

  if (status === 404) {
    return 'This Digital Twin profile is no longer available.';
  }

  if (typeof backendMessage === 'string' && backendMessage.trim()) {
    return backendMessage.trim();
  }

  return 'Unable to generate a response right now. Please try again.';
};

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
  let list = parseJsonArray(rawSkills);
  if (list.length === 0 && typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed && !trimmed.startsWith('[')) {
      list = trimmed.split(',');
    }
  }
  const seenLower = new Set();
  const normalized = [];
  for (const entry of list) {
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

const formatCurrentTimeLabel = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const buildMessageId = (prefix, seq) => `${prefix}-${Date.now()}-${seq}`;

export default function PublicTwinChat() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();
  const activeMode = parseModeParam(searchParams.get('mode'));

  const selectMode = (nextMode) => {
    if (nextMode) {
      setSearchParams({ mode: nextMode }, { replace: false });
    } else {
      setSearchParams({}, { replace: false });
    }
  };

  const [twinData, setTwinData] = useState(null);
  const [isLoadingTwin, setIsLoadingTwin] = useState(true);
  const [twinError, setTwinError] = useState(null);
  const [loadRetryTick, setLoadRetryTick] = useState(0);

  const normalizedBio =
    typeof twinData?.bio === 'string'
      ? twinData.bio.replace(/\s+/g, ' ').trim()
      : '';
  const truncatedBio =
    normalizedBio.length > 155
      ? `${normalizedBio.slice(0, 152).trimEnd()}...`
      : normalizedBio;
  const seoTitle = twinData
    ? `${twinData.name || 'Candidate'} — ${twinData.title || 'Digital Twin'} | Digital Twin`
    : twinError?.isPaused
      ? 'Link Temporarily Paused — Digital Twin'
      : twinError
        ? 'Twin Not Found — Digital Twin'
        : 'Candidate Digital Twin — Digital Twin';
  const seoDescription = twinData
    ? truncatedBio ||
      `Chat with ${twinData.name || 'this candidate'}'s resume-grounded Digital Twin to explore verified career achievements and skills.`
    : 'Explore verified career achievements and skills through a resume-grounded Digital Twin interview proxy.';
  const seoNoindex = twinData
    ? !(twinData.isIndexable === true && twinData.isActive !== false && twinData.isActive !== 0)
    : true;

  const twinJsonLd = useMemo(() => {
    if (
      !twinData ||
      twinData.isIndexable !== true ||
      twinData.isActive === false ||
      twinData.isActive === 0 ||
      twinError
    ) {
      return null;
    }

    const baseUrl = getSiteBaseUrl();
    const resolvedPublicSlug = twinData.publicSlug || slug;
    const profileUrl = resolvedPublicSlug
      ? `${baseUrl}/twin/${resolvedPublicSlug}`
      : `${baseUrl}/twin`;
    const candidateName =
      typeof twinData.name === 'string' && twinData.name.trim()
        ? twinData.name.trim()
        : 'Candidate';
    const rawSkills = Array.isArray(twinData.skills) ? twinData.skills : [];
    const knowsAbout = rawSkills
      .map((item) => (typeof item === 'string' ? item.trim() : item?.name?.trim?.()))
      .filter(Boolean)
      .slice(0, 36);

    const mainEntity = {
      '@type': 'Person',
      name: candidateName,
      url: profileUrl,
    };

    if (typeof twinData.title === 'string' && twinData.title.trim()) {
      mainEntity.jobTitle = twinData.title.trim();
    }
    if (typeof twinData.bio === 'string' && twinData.bio.trim()) {
      mainEntity.description = twinData.bio.replace(/\s+/g, ' ').trim();
    }
    if (knowsAbout.length > 0) {
      mainEntity.knowsAbout = knowsAbout;
    }

    return {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: profileUrl,
      name: `${candidateName} — Digital Twin`,
      mainEntity,
    };
  }, [twinData, twinError, slug]);

  useSEO({
    title: seoTitle,
    description: seoDescription,
    path: slug ? `/twin/${slug}` : '/twin',
    ogType: 'profile',
    noindex: seoNoindex,
    jsonLd: twinJsonLd,
  });

  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [visitorName, setVisitorName] = useState(() =>
    safeGetSessionStorageItem(VISITOR_NAME_STORAGE_KEY)
  );
  const [isVisitorNameOpen, setIsVisitorNameOpen] = useState(() =>
    Boolean(safeGetSessionStorageItem(VISITOR_NAME_STORAGE_KEY))
  );
  const [isResumingLink, setIsResumingLink] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [chatCooldownSeconds, setChatCooldownSeconds] = useState(0);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isCredentialsOpen, setIsCredentialsOpen] = useState(false);
  const [isA2ASimulatorOpen, setIsA2ASimulatorOpen] = useState(false);
  const [voiceStatusState, setVoiceStatusState] = useState({ slug: '', enabled: false });
  const [voiceRetryTick, setVoiceRetryTick] = useState(0);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const credentialsDrawerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const isSendingRef = useRef(false);
  const isMountedRef = useRef(true);
  const chatAbortRef = useRef(null);
  const msgSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (chatAbortRef.current) {
        chatAbortRef.current.abort();
        chatAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (chatCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setChatCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [chatCooldownSeconds]);

  useEffect(() => {
    if (!isCredentialsOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isCredentialsOpen]);

  useFocusTrap(isCredentialsOpen, credentialsDrawerRef, () => setIsCredentialsOpen(false));

  const scrollRef = useRef(null);
  const [fade, setFade] = useState({ left: false, right: true });
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [startScrollLeft, setStartScrollLeft] = useState(0);
  const hasDraggedRef = useRef(false);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setFade({
        left: scrollLeft > 1,
        right: scrollLeft < scrollWidth - clientWidth - 1,
      });
    }
  };

  const handleChatScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    const isNear = scrollHeight - scrollTop - clientHeight < 120;
    isNearBottomRef.current = isNear;
    setShowScrollBottom(!isNear);
  };

  useEffect(() => {
    if (activeMode !== 'chat' || isLoadingTwin || twinError) return undefined;
    handleScroll();
    const el = scrollRef.current;
    if (!el) return undefined;

    const onWheel = (e) => {
      if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        handleScroll();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', handleScroll);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleScroll);
    };
  }, [activeMode, isLoadingTwin, twinError]);

  const handleMouseDown = (e) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    hasDraggedRef.current = false;
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setStartScrollLeft(scrollRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(walk) > 5) {
      hasDraggedRef.current = true;
    }
    scrollRef.current.scrollLeft = startScrollLeft - walk;
    handleScroll();
  };

  const scrollToBottom = (force = false) => {
    if (force || isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (isNearBottomRef.current) {
      scrollToBottom(true);
    }
  }, [messages, isTyping]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const fetchTwin = async () => {
      if (!slug) {
        if (isMounted) {
          setTwinError({
            title: 'Invalid Twin URL',
            message: 'No Digital Twin identifier was provided.',
            canRetry: false
          });
          setIsLoadingTwin(false);
        }
        return;
      }

      setIsLoadingTwin(true);
      setTwinError(null);
      try {
        const storedEditToken = safeGetLocalStorageItem(`twinEditToken:${slug}`);
        const requestConfig = storedEditToken
          ? { signal: controller.signal, headers: { 'x-edit-token': storedEditToken } }
          : { signal: controller.signal };
        const response = await api.get(`/twins/${encodeURIComponent(slug)}`, requestConfig);
        if (isMounted && !controller.signal.aborted) {
          if (response.data?.success && response.data?.twin) {
            const twin = response.data.twin;
            const candidateName =
              typeof twin.name === 'string' && twin.name.trim()
                ? twin.name.trim()
                : 'Digital Twin';
            setTwinData(twin);
            setMessages([
              {
                id: 'msg-welcome',
                sender: 'twin',
                text: buildToneAwareGreeting(candidateName, twin.tone),
                timestamp: formatCurrentTimeLabel(),
              },
            ]);
          } else {
            const notFoundErr = new Error('Digital Twin not found');
            notFoundErr.isNotFound = true;
            throw notFoundErr;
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
        if (import.meta.env.DEV) {
          console.error('Error fetching twin data:', err);
        }
        if (isMounted) {
          const formatted = formatTwinLoadError(err);
          setTwinError(formatted);
          if (!formatted.isPaused) {
            toast.error(formatted.message);
          }
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setIsLoadingTwin(false);
        }
      }
    };

    fetchTwin();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [slug, loadRetryTick]);

  const twinCandidateName = twinData?.name;
  const twinTone = twinData?.tone;

  useEffect(() => {
    if (!twinCandidateName && !twinTone) return;
    const nextGreeting = buildToneAwareGreeting(twinCandidateName, twinTone);
    setMessages((prev) => {
      if (!Array.isArray(prev) || prev.length === 0) return prev;
      const hasOnlyWelcome = prev.every((item) => item?.id === 'msg-welcome');
      if (!hasOnlyWelcome) return prev;
      if (prev[0]?.text === nextGreeting) return prev;
      return prev.map((item) =>
        item?.id === 'msg-welcome' ? { ...item, text: nextGreeting } : item
      );
    });
  }, [twinCandidateName, twinTone]);

  const { isAuthenticated } = useAuth();
  const isTwinPaused = twinData?.isActive === false || twinData?.isActive === 0;
  const activeVoiceSlug =
    !twinError && twinData && !isTwinPaused ? twinData.publicSlug || slug || '' : '';
  const voiceStatusLoaded = Boolean(
    activeVoiceSlug && voiceStatusState.slug === activeVoiceSlug
  );
  const voiceEnabled = Boolean(voiceStatusLoaded && voiceStatusState.enabled);

  useEffect(() => {
    if (!activeVoiceSlug) return undefined;
    let isMounted = true;
    const controller = new AbortController();

    fetchTwinVoiceStatus(activeVoiceSlug, controller.signal)
      .then((res) => {
        if (!isMounted || controller.signal.aborted) return;
        setVoiceStatusState({
          slug: activeVoiceSlug,
          enabled: Boolean(res?.enabled && res?.active),
        });
      })
      .catch(() => {
        if (!isMounted || controller.signal.aborted) return;
        setVoiceStatusState({ slug: activeVoiceSlug, enabled: false });
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [activeVoiceSlug, voiceRetryTick]);

  const hasOwnerEditAccess = Boolean(
    slug && (safeGetLocalStorageItem(`twinEditToken:${slug}`) || isAuthenticated)
  );

  const handleResumePublicLink = async () => {
    if (!slug || isResumingLink) return;
    setIsResumingLink(true);
    try {
      const cachedEditToken = safeGetLocalStorageItem(`twinEditToken:${slug}`);
      let response;
      if (cachedEditToken) {
        response = await api.patch(
          `/twins/${encodeURIComponent(slug)}`,
          { isActive: true },
          { headers: { Authorization: `Bearer ${cachedEditToken}` } }
        );
      } else if (isAuthenticated) {
        response = await api.patch(
          `/twins/my-twins/${encodeURIComponent(slug)}/status`,
          { isActive: true }
        );
      } else {
        throw new Error('Owner permission required to resume this link.');
      }

      if (isMountedRef.current) {
        const updatedTwin = response.data?.twin;
        setTwinData((prev) =>
          prev
            ? {
                ...prev,
                ...(updatedTwin || {}),
                isActive: true,
              }
            : prev
        );
        toast.success('Public link resumed. Visitors can now chat with this Digital Twin.');
      }
    } catch (err) {
      if (isMountedRef.current) {
        const msg = isRateLimitError(err)
          ? getRateLimitMessage(err, 'resume public link')
          : err?.response?.data?.message ||
            err?.message ||
            'Unable to resume public link right now.';
        toast.error(msg);
      }
    } finally {
      if (isMountedRef.current) {
        setIsResumingLink(false);
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isSendingRef.current || isTyping || chatCooldownSeconds > 0 || isTwinPaused || !inputMessage.trim()) return;
      handleSendMessage(e);
    }
  };

  const sendChatMessage = async (
    messageText,
    { isRetry = false, retryErrorId = null } = {}
  ) => {
    if (isSendingRef.current || isTyping || chatCooldownSeconds > 0 || isTwinPaused) return;
    const query = (messageText || '').trim();
    if (!query) return;

    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
    }
    const controller = new AbortController();
    chatAbortRef.current = controller;

    isSendingRef.current = true;
    const baseMessages =
      isRetry && retryErrorId
        ? messages.filter((m) => m.id !== retryErrorId)
        : messages;

    const chatHistory = buildCleanChatHistory(baseMessages);

    if (isRetry && retryErrorId) {
      setMessages(baseMessages);
    } else {
      msgSeqRef.current += 1;
      const userMsg = {
        id: buildMessageId('user', msgSeqRef.current),
        sender: 'user',
        text: query,
        timestamp: formatCurrentTimeLabel(),
      };
      setMessages([...baseMessages, userMsg]);
      setInputMessage('');
    }

    setIsTyping(true);
    isNearBottomRef.current = true;
    setShowScrollBottom(false);

    try {
      const normalizedVisitorName = visitorName.trim().slice(0, 80);
      const chatPayload = {
        message: query,
        history: chatHistory,
      };
      if (normalizedVisitorName) {
        chatPayload.visitorName = normalizedVisitorName;
      }

      const response = await api.post(
        `/twins/${encodeURIComponent(slug)}/chat`,
        chatPayload,
        { signal: controller.signal }
      );
      if (!isMountedRef.current || controller.signal.aborted) return;

      const aiReply =
        typeof response.data?.reply === 'string' && response.data.reply.trim()
          ? response.data.reply
          : 'I apologize, I could not generate a response at this moment.';

      msgSeqRef.current += 1;
      const twinMsg = {
        id: buildMessageId('twin', msgSeqRef.current),
        sender: 'twin',
        text: aiReply,
        timestamp: formatCurrentTimeLabel(),
      };

      setMessages((prev) => [...prev, twinMsg]);
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      if (import.meta.env.DEV) {
        console.error('Error sending message to twin:', err);
      }
      if (isMountedRef.current) {
        if (isRateLimitError(err)) {
          setChatCooldownSeconds(extractRetryAfterSeconds(err) || 30);
        }
        if (
          err?.response?.status === 403 &&
          (err?.response?.data?.code === 'TWIN_PAUSED' || err?.response?.data?.paused === true)
        ) {
          setTwinData((prev) => (prev ? { ...prev, isActive: false } : prev));
        }
        const friendlyError = formatChatError(err);
        toast.error(friendlyError);
        msgSeqRef.current += 1;
        const errorMsg = {
          id: buildMessageId('err', msgSeqRef.current),
          sender: 'twin',
          text: friendlyError,
          isError: true,
          failedQuery: query,
          errorStatus: err?.response?.status || null,
          timestamp: formatCurrentTimeLabel(),
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
      }
      isSendingRef.current = false;
      if (isMountedRef.current && !controller.signal.aborted) {
        setIsTyping(false);
      }
    }
  };

  const handleSendMessage = (e) => {
    e?.preventDefault();
    sendChatMessage(inputMessage);
  };

  const skillsList = useMemo(
    () => parseVerifiedSkills(twinData?.skills),
    [twinData?.skills]
  );

  const verifiedExperience = useMemo(
    () => parseJsonArray(twinData?.experience).filter((item) => item && typeof item === 'object'),
    [twinData?.experience]
  );

  const verifiedEducation = useMemo(
    () => parseJsonArray(twinData?.education).filter((item) => item && typeof item === 'object'),
    [twinData?.education]
  );

  const suggestedQuestions = useMemo(() => {
    const prompts = [];
    const topSkill = skillsList[0];
    const secondSkill = skillsList[1];
    const latestRole = verifiedExperience[0];
    const primaryEdu = verifiedEducation[0];

    if (latestRole?.role) {
      const roleTitle = String(latestRole.role).trim();
      const company = latestRole.company ? String(latestRole.company).trim() : '';
      if (roleTitle) {
        prompts.push(
          company
            ? `Walk me through your measurable impact as ${roleTitle} at ${company}.`
            : `Walk me through your measurable impact as ${roleTitle}.`
        );
      }
    }

    if (topSkill && secondSkill) {
      prompts.push(`How have you applied ${topSkill} and ${secondSkill} in real projects?`);
    } else if (topSkill) {
      prompts.push(`How have you applied ${topSkill} in production projects?`);
    }

    if (verifiedExperience.length >= 2) {
      prompts.push('How did your responsibilities evolve across your past roles?');
    } else if (primaryEdu?.degree) {
      prompts.push(
        `How has your ${String(primaryEdu.degree).trim()} background shaped your technical approach?`
      );
    }

    if (topSkill) {
      prompts.push(
        `Tell me about a challenging problem you solved using ${topSkill} and its measurable impact.`
      );
    }

    const seen = new Set();
    const combined = [...prompts, ...DEFAULT_SAMPLE_QUESTIONS];
    const unique = [];

    for (const q of combined) {
      const key = q.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(q);
      }
      if (unique.length === 4) break;
    }

    return unique;
  }, [skillsList, verifiedExperience, verifiedEducation]);

  useEffect(() => {
    handleScroll();
  }, [suggestedQuestions]);

  const getInitials = (fullName) => {
    if (typeof fullName !== 'string' || !fullName.trim()) return 'DT';
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const canGoBackInternally =
    typeof window !== 'undefined' &&
    (window.history.state?.idx ?? 0) > 0 &&
    window.history.length > 1;

  const chipMaskImage =
    fade.left && fade.right
      ? 'linear-gradient(to right, transparent 0%, black 6%, black 92%, transparent 100%)'
      : fade.left
        ? 'linear-gradient(to right, transparent 0%, black 6%, black 100%)'
        : fade.right
          ? 'linear-gradient(to right, black 0%, black 92%, transparent 100%)'
          : 'none';

  const resolvedPublicSlug = twinData?.publicSlug || slug || '';

  return (
    <div
      className={`min-h-[100dvh] h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] font-sans flex flex-col selection:bg-[#8DB9F0]/30 selection:text-[#111322] dark:selection:bg-[#8DB9F0]/30 dark:selection:text-[#F4F6FB] overflow-hidden transition-colors ${
        activeMode === 'voice' && !isLoadingTwin && !twinError ? 'hub-voice-viewport' : ''
      }`}
    >
      <header className="flex-none border-b border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] sticky top-0 z-50 px-3 sm:px-6 py-3 sm:py-3.5 transition-colors">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
            {activeMode !== null && !isLoadingTwin && !twinError ? (
              <button
                type="button"
                onClick={() => selectMode(null)}
                aria-label="Back to recruiter access hub"
                className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] transition-colors border border-[#E2E5F0] dark:border-[#23293D] shadow-xs flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                title="All recruiter access modes"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : canGoBackInternally ? (
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] transition-colors border border-[#E2E5F0] dark:border-[#23293D] shadow-xs flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                title="Return to previous screen"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}

            {isLoadingTwin ? (
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-36 sm:w-48 max-w-full rounded-md bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-2.5 w-28 sm:w-36 max-w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div aria-hidden="true" className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-xs sm:text-sm tracking-tight shadow-xs select-none shrink-0">
                  {getInitials(twinData?.name)}
                </div>
                <div className="min-w-0 flex-1">
                  {activeMode === null && !twinError ? (
                    <p className="font-display font-bold text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
                      {twinData?.name || 'Digital Twin'}
                    </p>
                  ) : (
                    <h1 className="font-display font-bold text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
                      {twinData?.name || 'Digital Twin'}
                    </h1>
                  )}
                  <p className="mt-0.5 text-[11px] sm:text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] truncate">
                    {twinData?.title || 'Verified Candidate Profile'}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLoadingTwin ? (
              <div
                aria-hidden="true"
                className="min-w-[44px] h-[44px] md:h-[36px] sm:w-44 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0"
              />
            ) : !twinError && twinData ? (
              <button
                type="button"
                onClick={() => setIsCredentialsOpen(true)}
                aria-label="View Verified Credentials"
                aria-expanded={isCredentialsOpen}
                aria-controls="verified-credentials-drawer"
                className="shrink-0 min-w-[44px] min-h-[44px] md:min-h-[36px] px-2.5 min-[400px]:px-3 sm:px-3.5 sm:py-1.5 bg-[#EEF0F8] hover:bg-[#E5E8F5] hover:border-[#CFD4E6] text-[#2D295E] border border-[#E2E5F0] dark:bg-[#1B2032] dark:hover:bg-[#232940] dark:hover:border-[#323A54] dark:text-[#8DB9F0] dark:border-[#23293D] rounded-full text-xs font-sans font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden min-[400px]:inline sm:hidden">Docs</span>
                <span className="hidden sm:inline">View Verified Credentials</span>
              </button>
            ) : null}
            <div className="shrink-0">
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 w-full mx-auto flex flex-col min-h-0 overflow-hidden ${
          activeMode === 'chat' ? 'max-w-4xl' : 'max-w-5xl'
        }`}
      >
        {isLoadingTwin ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading Digital Twin conversation"
            className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden"
          >
            <h1 className="sr-only">Loading Candidate Digital Twin</h1>
            <span className="sr-only">Loading Digital Twin conversation...</span>

            <div className="flex-1 overflow-hidden px-4 sm:px-6 py-5 space-y-5">
              <div className="flex items-start gap-2.5 sm:gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0 mt-0.5" />
                <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl rounded-bl-sm px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.08)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.5)] w-[80%] sm:w-[62%] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-2.5 w-28 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-10 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-3 w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3 w-11/12 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3 w-3/4 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>

              <div className="flex justify-end">
                <div className="bg-[#EEF0F8] dark:bg-[#1B2032] rounded-xl rounded-br-sm px-4 py-3.5 w-[64%] sm:w-[44%] space-y-2 animate-pulse motion-reduce:animate-none">
                  <div className="h-3 w-full rounded bg-white/80 dark:bg-[#23293D]" />
                  <div className="h-3 w-2/3 rounded bg-white/60 dark:bg-[#23293D]/80" />
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0 mt-0.5" />
                <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl rounded-bl-sm px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.08)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.5)] w-[74%] sm:w-[56%] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-2.5 w-24 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                    <div className="h-2.5 w-10 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="h-3 w-full rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3 w-4/5 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#E2E5F0] dark:border-[#23293D] px-4 sm:px-6 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-2.5">
              <div className="h-3 w-44 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
              <div className="flex items-center gap-2 overflow-hidden py-1">
                <div className="h-9 w-40 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="h-9 w-48 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="hidden sm:block h-9 w-36 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] animate-pulse motion-reduce:animate-none shrink-0" />
              </div>
              <div className="h-[52px] w-full rounded-2xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] px-3.5 py-2 flex items-center justify-between gap-3">
                <div className="h-3.5 w-44 rounded bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none" />
                <div className="h-9 w-20 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] animate-pulse motion-reduce:animate-none shrink-0" />
              </div>
            </div>
          </div>
        ) : twinError ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-md mx-auto">
            {twinError.isPaused ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30">
                <Pause className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Link Paused</span>
              </span>
            ) : (
              <AlertCircle className="w-6 h-6 text-[#8C3F24] dark:text-[#F5B69E] mx-auto" strokeWidth={1.75} aria-hidden="true" />
            )}
            <div>
              <h2 className="text-lg font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                {twinError.title || 'Digital Twin Unavailable'}
              </h2>
              <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] mt-1.5 leading-relaxed">
                {twinError.message || twinError}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {twinError.canRetry && (
                <button
                  type="button"
                  onClick={() => setLoadRetryTick((prev) => prev + 1)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Retry Connection</span>
                </button>
              )}
              {twinError.isPaused ? (
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  aria-label="Go to Home"
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <Home className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Go to Home</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/studio')}
                    aria-label="Create Your Own Twin"
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-sans font-semibold rounded-xl transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                      twinError.canRetry
                        ? 'bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] shadow-2xs'
                        : 'bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] shadow-xs'
                    }`}
                  >
                    <span>Create Your Own Twin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    aria-label="Go to Home"
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] text-xs font-sans font-semibold rounded-xl border border-[#E2E5F0] dark:border-[#23293D] shadow-2xs transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    <Home className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Home</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col justify-between overflow-visible">
            {isTwinPaused && (
              <div
                role="status"
                className="shrink-0 mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl border border-[#F5B69E] dark:border-[#F5B69E]/35 bg-[#FFF1EB] dark:bg-[#F5B69E]/12 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Pause className="w-3.5 h-3.5 text-[#8C3F24] dark:text-[#F5B69E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <p className="text-xs font-sans font-medium text-[#8C3F24] dark:text-[#F5B69E]">
                    {hasOwnerEditAccess
                      ? 'Owner preview — public visitors see this link as temporarily paused.'
                      : 'This Digital Twin link has been temporarily paused by the candidate.'}
                  </p>
                </div>
                {hasOwnerEditAccess && (
                  <button
                    type="button"
                    disabled={isResumingLink}
                    onClick={handleResumePublicLink}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    {isResumingLink ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{isResumingLink ? 'Resuming...' : 'Resume Public Link'}</span>
                  </button>
                )}
              </div>
            )}
            {activeMode === null ? (
              <div className="hub-chooser-scroll">
                <div className="hub-chooser-wrap">
                  <div className="hub-chooser-hero">
                    <div className="hub-chooser-avatar font-display" aria-hidden="true">
                      {getInitials(twinData?.name)}
                    </div>
                    <span className="hub-chooser-eyebrow font-mono">
                      Recruiter Access Hub
                    </span>
                    <h1 className="hub-chooser-name font-display">
                      {twinData?.name || 'Digital Twin'}
                    </h1>
                    {twinData?.title && (
                      <p className="hub-chooser-title font-sans">
                        {twinData.title}
                      </p>
                    )}
                    <p className="hub-chooser-subtitle font-sans">
                      Choose how you would like to interview this candidate&apos;s verified, resume-grounded Digital Twin.
                    </p>
                  </div>

                  <div className="hub-mode-grid">
                    <button
                      type="button"
                      onClick={() => selectMode('voice')}
                      className="hub-mode-card hub-mode-card--primary"
                    >
                      <div className="hub-mode-card-top">
                        <span className="hub-mode-card-icon" aria-hidden="true">
                          <Mic className="w-5 h-5" strokeWidth={1.75} />
                        </span>
                        <span
                          className={`hub-mode-card-meta font-mono ${
                            isTwinPaused || (voiceStatusLoaded && !voiceEnabled)
                              ? 'hub-mode-card-meta--muted'
                              : ''
                          }`}
                        >
                          {isTwinPaused
                            ? 'Paused'
                            : voiceStatusLoaded
                              ? voiceEnabled
                                ? 'Voice ready'
                                : 'Offline'
                              : 'Checking...'}
                        </span>
                      </div>
                      <span className="hub-mode-card-title font-display">
                        Live 3D Voice Call
                      </span>
                      <p className="hub-mode-card-desc font-sans">
                        Real-time voice interview with the 3D Digital Twin
                      </p>
                      <span className="hub-mode-card-cta font-sans">
                        <span>Start 3D Call</span>
                        <ArrowRight className="hub-mode-card-arrow" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => selectMode('chat')}
                      className="hub-mode-card"
                    >
                      <div className="hub-mode-card-top">
                        <span className="hub-mode-card-icon" aria-hidden="true">
                          <MessageSquare className="w-5 h-5" strokeWidth={1.75} />
                        </span>
                        <span
                          className={`hub-mode-card-meta font-mono ${
                            isTwinPaused ? 'hub-mode-card-meta--muted' : ''
                          }`}
                        >
                          {isTwinPaused ? 'Paused' : 'Instant text'}
                        </span>
                      </div>
                      <span className="hub-mode-card-title font-display">
                        Public Chat
                      </span>
                      <p className="hub-mode-card-desc font-sans">
                        Ask resume-grounded questions via instant text chat
                      </p>
                      <span className="hub-mode-card-cta font-sans">
                        <span>Open Chat</span>
                        <ArrowRight className="hub-mode-card-arrow" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => selectMode('a2a')}
                      className="hub-mode-card"
                    >
                      <div className="hub-mode-card-top">
                        <span className="hub-mode-card-icon" aria-hidden="true">
                          <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                        </span>
                        <span
                          className={`hub-mode-card-meta font-mono ${
                            isTwinPaused ? 'hub-mode-card-meta--muted' : ''
                          }`}
                        >
                          {isTwinPaused ? 'Paused' : 'ES256 signed'}
                        </span>
                      </div>
                      <span className="hub-mode-card-title font-display">
                        A2A Agent Connect
                      </span>
                      <p className="hub-mode-card-desc font-sans">
                        Connect your recruiting AI agent via verified Agent Card
                      </p>
                      <span className="hub-mode-card-cta font-sans">
                        <span>Inspect Card</span>
                        <ArrowRight className="hub-mode-card-arrow" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                    </button>
                  </div>

                  <p className="hub-chooser-footer font-mono">
                    No sign-in required for recruiters &middot; Grounded in verified resume credentials
                  </p>
                </div>
              </div>
            ) : activeMode === 'voice' ? (
              <div className="hub-voice-shell" role="region" aria-label="Live 3D Voice Call">
                <div className="hub-voice-inner">
                  {isTwinPaused ? (
                    <div className="hub-state-card">
                      <span className="hub-state-icon" aria-hidden="true">
                        <Pause className="w-5 h-5" strokeWidth={1.75} />
                      </span>
                      <h2 className="hub-panel-title font-display">Voice Call Paused</h2>
                      <p className="hub-panel-desc font-sans">
                        This Digital Twin link is currently paused and not accepting live voice interviews.
                      </p>
                      <div className="hub-state-actions">
                        <button
                          type="button"
                          onClick={() => selectMode('chat')}
                          className="hub-fallback-btn hub-fallback-btn--outline"
                        >
                          <MessageSquare className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Open Public Chat</span>
                        </button>
                      </div>
                    </div>
                  ) : !voiceStatusLoaded ? (
                    <div className="hub-state-card" role="status" aria-live="polite">
                      <span className="hub-state-icon" aria-hidden="true">
                        <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} />
                      </span>
                      <h2 className="hub-panel-title font-display">Checking Voice Availability</h2>
                      <p className="hub-panel-desc font-sans">
                        Verifying the live 3D voice gateway for {twinData?.name || 'this candidate'}...
                      </p>
                    </div>
                  ) : !voiceEnabled ? (
                    <div className="hub-state-card">
                      <span className="hub-state-icon" aria-hidden="true">
                        <MicOff className="w-5 h-5" strokeWidth={1.75} />
                      </span>
                      <h2 className="hub-panel-title font-display">Voice Interview Unavailable</h2>
                      <p className="hub-panel-desc font-sans">
                        Real-time 3D voice is currently offline or disabled for this Digital Twin. You can retry or continue with instant Public Chat or A2A Agent discovery.
                      </p>
                      <div className="hub-state-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setVoiceStatusState({ slug: '', enabled: false });
                            setVoiceRetryTick((prev) => prev + 1);
                          }}
                          className="hub-fallback-btn hub-fallback-btn--primary"
                        >
                          <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Retry Voice Check</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMode('chat')}
                          className="hub-fallback-btn hub-fallback-btn--outline"
                        >
                          <MessageSquare className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Open Public Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMode('a2a')}
                          className="hub-fallback-btn hub-fallback-btn--outline"
                        >
                          <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>A2A Agent</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <Suspense
                      fallback={
                        <div className="hub-state-card" role="status" aria-live="polite">
                          <span className="hub-state-icon" aria-hidden="true">
                            <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} />
                          </span>
                          <p className="hub-panel-desc font-sans">
                            Loading 3D voice stage...
                          </p>
                        </div>
                      }
                    >
                      <VoiceCallModal
                        embedded
                        isOpen
                        slug={resolvedPublicSlug}
                        twinName={twinData?.name}
                        twinTitle={twinData?.title}
                        visitorName={visitorName}
                      />
                    </Suspense>
                  )}
                </div>
              </div>
            ) : activeMode === 'a2a' ? (
              <div className="hub-panel-scroll" role="region" aria-label="A2A Agent Connect">
                <div className="hub-panel-inner">
                  {isTwinPaused ? (
                    <div className="hub-state-card">
                      <span className="hub-state-icon" aria-hidden="true">
                        <Pause className="w-5 h-5" strokeWidth={1.75} />
                      </span>
                      <h2 className="hub-panel-title font-display">A2A Discovery Paused</h2>
                      <p className="hub-panel-desc font-sans">
                        The public Agent Card and A2A RPC endpoint are temporarily paused while this Digital Twin link is inactive.
                      </p>
                      <div className="hub-state-actions">
                        <button
                          type="button"
                          onClick={() => selectMode(null)}
                          className="hub-fallback-btn hub-fallback-btn--outline"
                        >
                          <span>Back to Hub</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="hub-panel-card">
                      <div className="hub-panel-head">
                        <span className="hub-panel-eyebrow font-mono">
                          A2A Agent Connect
                        </span>
                        <h2 className="hub-panel-title font-display">
                          {twinData?.name ? `${twinData.name} — Agent Card` : 'Signed Agent Card'}
                        </h2>
                        <p className="hub-panel-desc font-sans">
                          Copy the verified discovery URL below to connect any A2A-compatible recruiting agent directly, or run a live simulation.
                        </p>
                      </div>
                      <Suspense
                        fallback={
                          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center" role="status" aria-live="polite">
                            <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                            <p className="text-sm font-sans text-[#4E536B] dark:text-[#A3A9C2]">
                              Loading Agent Card inspector...
                            </p>
                          </div>
                        }
                      >
                        <AgentCardModal
                          embedded
                          isOpen
                          slug={resolvedPublicSlug}
                          twinName={twinData?.name}
                          onOpenSimulator={() => setIsA2ASimulatorOpen(true)}
                        />
                      </Suspense>
                    </div>
                  )}
                </div>
              </div>
            ) : (
            <div className="flex-1 min-h-0 flex flex-col" role="region" aria-label="Public Chat">
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                ref={messagesContainerRef}
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                aria-label="Conversation history"
                onScroll={handleChatScroll}
                className="flex-1 overflow-y-auto scroll-smooth space-y-5 px-4 sm:px-6 py-4"
              >
                <div className="pb-2.5 border-b border-[#E2E5F0] dark:border-[#23293D] text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] truncate">
                  RESUME-GROUNDED SESSION &middot; ANSWERS CITED FROM VERIFIED DOCUMENT
                </div>
                <AnimatePresence initial={false}>
                  {messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={
                          shouldReduceMotion
                            ? { opacity: 0 }
                            : {
                                opacity: 0,
                                x: isUser ? 12 : -12,
                                y: 10,
                                scale: 0.98
                              }
                        }
                        animate={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : {
                                opacity: 1,
                                x: 0,
                                y: 0,
                                scale: 1
                              }
                        }
                        transition={
                          shouldReduceMotion
                            ? { duration: 0.15 }
                            : {
                                type: 'spring',
                                stiffness: 380,
                                damping: 30,
                                mass: 0.8
                              }
                        }
                        className={`flex w-full ${
                          isUser ? 'justify-end' : 'justify-start items-start gap-2.5 sm:gap-3'
                        }`}
                      >
                        {isUser && (
                          <div className="bg-[#2D295E] text-white dark:bg-[#8DB9F0] dark:text-[#0B0E17] rounded-xl rounded-br-sm px-4 py-3 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.2)] max-w-[85%] sm:max-w-[75%] min-w-0">
                            <p className="font-sans text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                              {msg.text}
                            </p>
                            <span className="text-[10px] opacity-75 font-mono block mt-1.5 text-right">
                              {msg.timestamp}
                            </span>
                          </div>
                        )}

                        {!isUser && (
                          <>
                            <div aria-hidden="true" className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-display font-bold text-xs bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] tracking-tight select-none mt-0.5 shadow-xs">
                              {getInitials(twinData?.name)}
                            </div>
                            <div
                              className={`bg-white dark:bg-[#131724] border text-[#111322] dark:text-[#F4F6FB] rounded-xl rounded-bl-sm px-4 py-3 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.08)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.5)] max-w-[85%] sm:max-w-[75%] min-w-0 ${
                                msg.isError
                                  ? 'border-rose-200 dark:border-rose-800/60'
                                  : 'border-[#E2E5F0] dark:border-[#23293D]'
                              }`}
                            >
                              <div
                                className={`flex flex-wrap items-center justify-between gap-2 ${
                                  msg.isError
                                    ? 'mb-2 pb-1.5 border-b border-[#E2E5F0] dark:border-[#23293D]'
                                    : 'mb-1'
                                }`}
                              >
                                {msg.isError ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 font-mono font-bold text-[10px] uppercase tracking-widest text-rose-700 dark:text-rose-300">
                                    <AlertCircle className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                    {msg.errorStatus === 429
                                      ? 'Rate Limited'
                                      : msg.errorStatus === 504
                                        ? 'Request Timeout'
                                        : 'Delivery Paused'}
                                  </span>
                                ) : (
                                  <span className="text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] truncate">
                                    {twinData?.name || 'Digital Twin'}
                                  </span>
                                )}
                                <span className="text-[10px] text-[#6E748F] dark:text-[#7A819E] font-mono shrink-0">
                                  {msg.timestamp}
                                </span>
                              </div>
                              <p className="font-sans text-sm text-[#111322] dark:text-[#F4F6FB] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                {msg.text}
                              </p>
                              {msg.isError && msg.failedQuery && msg.errorStatus !== 403 && !isTwinPaused && (
                                <div className="mt-3 pt-2.5 border-t border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-start">
                                  <button
                                    type="button"
                                    disabled={isTyping || chatCooldownSeconds > 0}
                                    onClick={() =>
                                      sendChatMessage(msg.failedQuery, {
                                        isRetry: true,
                                        retryErrorId: msg.id,
                                      })
                                    }
                                    className="bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                    <span>
                                      {chatCooldownSeconds > 0
                                        ? `Retry in ${formatCooldownTime(chatCooldownSeconds)}`
                                        : 'Retry Question'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                <AnimatePresence>
                  {isTyping && (
                    <motion.div
                      key="typing-indicator"
                      role="status"
                      aria-live="polite"
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: -12, y: 10, scale: 0.98 }
                      }
                      animate={
                        shouldReduceMotion
                          ? { opacity: 1 }
                          : { opacity: 1, x: 0, y: 0, scale: 1 }
                      }
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.95, transition: { duration: 0.15 } }
                      }
                      transition={
                        shouldReduceMotion
                          ? { duration: 0.15 }
                          : {
                              type: 'spring',
                              stiffness: 380,
                              damping: 30,
                              mass: 0.8
                            }
                      }
                      className="flex items-start gap-2.5 sm:gap-3 w-full justify-start"
                    >
                      <div aria-hidden="true" className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-display font-bold text-xs bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] tracking-tight select-none mt-0.5 shadow-xs">
                        {getInitials(twinData?.name)}
                      </div>
                      <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] rounded-xl rounded-bl-sm px-4 py-3 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.08)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.5)] max-w-[85%] sm:max-w-md space-y-1.5">
                        <span className="block text-xs font-sans font-medium text-[#4E536B] dark:text-[#A3A9C2] truncate">
                          {twinData?.name || 'Digital Twin'}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-[#4E536B] dark:text-[#A3A9C2]">
                          <div className="inline-flex items-center gap-1 pt-1.5 pb-0.5 shrink-0" aria-hidden="true">
                            {['typing-dot-delay-1', 'typing-dot-delay-2', 'typing-dot-delay-3'].map((delayClass) => (
                              <span
                                key={delayClass}
                                className={`w-1.5 h-1.5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] typing-dot-wave ${delayClass}`}
                              />
                            ))}
                          </div>
                          <span className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2]">
                            Reviewing verified resume details...
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div ref={messagesEndRef} />
              </div>

              <AnimatePresence>
                {showScrollBottom && (
                  <motion.button
                    type="button"
                    onClick={() => scrollToBottom(true)}
                    initial={{ opacity: 0, scale: 0.8, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 10 }}
                    transition={{ duration: 0.2 }}
                    aria-label="Scroll to latest messages"
                    className="absolute right-4 sm:right-6 bottom-4 z-20 w-11 h-11 rounded-full bg-white dark:bg-[#131724] text-[#2D295E] dark:text-[#8DB9F0] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-10px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.6)] flex items-center justify-center hover:bg-[#EEF0F8] hover:border-[#CFD4E6] dark:hover:bg-[#1B2032] dark:hover:border-[#323A54] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div role="region" aria-label="Message composer" className="shrink-0 overflow-visible border-t border-[#E2E5F0] dark:border-[#23293D] px-4 sm:px-6 pt-3 pb-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-2">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#6E748F] dark:text-[#7A819E] uppercase tracking-widest">
                    Suggested Recruiter Inquiries
                  </span>

                  {isVisitorNameOpen || visitorName.trim() ? (
                    <div className="dt-input-shell dt-input-soft inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] px-2.5 py-1 max-w-full">
                      <User className="w-3 h-3 text-[#6E748F] dark:text-[#7A819E] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <input
                        type="text"
                        maxLength={80}
                        value={visitorName}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setVisitorName(nextVal);
                          safeSetSessionStorageItem(VISITOR_NAME_STORAGE_KEY, nextVal.trim());
                        }}
                        aria-label="Your name or company (optional)"
                        placeholder="Your name or company (optional)"
                        className="dt-input-inner composer-input w-44 sm:w-52 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 text-[11px] font-sans text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVisitorName('');
                          safeSetSessionStorageItem(VISITOR_NAME_STORAGE_KEY, '');
                          setIsVisitorNameOpen(false);
                        }}
                        aria-label="Clear or hide optional visitor name"
                        className="text-[#6E748F] hover:text-[#111322] dark:text-[#7A819E] dark:hover:text-[#F4F6FB] cursor-pointer"
                      >
                        <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsVisitorNameOpen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-sans font-medium text-[#6E748F] hover:text-[#2D295E] dark:text-[#7A819E] dark:hover:text-[#8DB9F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
                    >
                      <User className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Optional: Add your name or company</span>
                    </button>
                  )}
                </div>

                <div
                  className="relative w-full"
                  style={{
                    maskImage: chipMaskImage,
                    WebkitMaskImage: chipMaskImage,
                  }}
                >
                  <div
                    ref={scrollRef}
                    onScroll={handleScroll}
                    onMouseDown={handleMouseDown}
                    onMouseLeave={handleMouseLeave}
                    onMouseUp={handleMouseUp}
                    onMouseMove={handleMouseMove}
                    className={`flex flex-nowrap overflow-x-auto scroll-smooth snap-x snap-mandatory w-full gap-2 items-center [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-1.5 px-1 -mx-1 pr-6 ${
                      isDragging ? 'cursor-grabbing select-none scroll-auto' : 'cursor-grab'
                    }`}
                  >
                    {suggestedQuestions.map((q, idx) => (
                      <button
                        key={q}
                        type="button"
                        title={q}
                        disabled={isTyping || chatCooldownSeconds > 0 || isTwinPaused}
                        onClick={() => {
                          if (hasDraggedRef.current || isSendingRef.current || isTyping || chatCooldownSeconds > 0 || isTwinPaused) return;
                          sendChatMessage(q);
                        }}
                        className="group shrink-0 snap-start whitespace-nowrap inline-flex items-center gap-2 min-h-[40px] sm:min-h-[36px] max-w-[260px] min-[400px]:max-w-[300px] sm:max-w-none bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] disabled:opacity-50 disabled:cursor-not-allowed border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#2D295E] dark:hover:border-[#8DB9F0] transition-colors rounded-lg px-3 py-1.5 text-xs font-sans shadow-xs active:scale-[0.98] cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                      >
                        <span className="font-mono text-[10px] font-semibold text-[#6E748F] dark:text-[#7A819E] tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="block truncate min-w-0">{q}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSendMessage} aria-busy={isTyping} className="relative">
                <div className="dt-input-shell flex items-center gap-2 rounded-2xl p-1.5 bg-white border border-[#E2E5F0] shadow-[0_4px_16px_-8px_rgba(17,19,34,0.08)] dark:bg-[#131724] dark:border-[#23293D]">
                  <textarea
                    rows={1}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    aria-label="Ask a question about this candidate"
                    placeholder={
                      isTwinPaused
                        ? 'Resume public link above to send messages...'
                        : isTyping
                          ? 'Reviewing verified details...'
                          : 'Ask your Twin...'
                    }
                    disabled={isTyping || isTwinPaused}
                    className="dt-input-inner composer-input flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 text-sm leading-snug font-sans text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] px-3 py-2.5 resize-none max-h-28 overflow-y-auto disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                  <button
                    type="submit"
                    disabled={isTyping || chatCooldownSeconds > 0 || isTwinPaused || !inputMessage.trim()}
                    aria-busy={isTyping}
                    aria-label={
                      chatCooldownSeconds > 0
                        ? `Rate limited. Wait ${formatCooldownTime(chatCooldownSeconds)}`
                        : 'Send message'
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-sans font-semibold transition-all duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] shadow-xs active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 disabled:cursor-not-allowed"
                  >
                    {isTyping ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Send className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {chatCooldownSeconds > 0 ? (
                      <span>Wait {formatCooldownTime(chatCooldownSeconds)}</span>
                    ) : (
                      <span className="hidden sm:inline">{isTyping ? 'Reviewing...' : 'Send'}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
            </div>
            )}
          </div>
        )}
      </main>

      <AnimatePresence>
        {isCredentialsOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsCredentialsOpen(false)}
              className="fixed inset-0 bg-[#111322]/45 dark:bg-[#0B0E17]/75"
              aria-hidden="true"
            />
            <motion.div
              ref={credentialsDrawerRef}
              id="verified-credentials-drawer"
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="credentials-drawer-title"
              initial={shouldReduceMotion ? { opacity: 0 } : { x: '100%' }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: '100%' }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.15 }
                  : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
              }
              className="fixed top-0 right-0 z-50 h-[100dvh] w-full max-w-[92vw] sm:max-w-md bg-white dark:bg-[#131724] border-l border-[#E2E5F0] dark:border-[#23293D] shadow-[0_20px_50px_-16px_rgba(17,19,34,0.2)] dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.7)] flex flex-col outline-none"
            >
              <div className="px-5 py-4 border-b border-[#E2E5F0] dark:border-[#23293D] flex items-center justify-between gap-3 bg-white dark:bg-[#131724]">
                <div className="flex items-center gap-3 min-w-0">
                  <div aria-hidden="true" className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-display font-bold text-xs bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] tracking-tight select-none shadow-xs">
                    {getInitials(twinData?.name)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
                      Verified Credentials
                    </span>
                    <h2
                      id="credentials-drawer-title"
                      className="text-base font-display font-bold text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate"
                    >
                      {twinData?.name || 'Digital Twin'}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCredentialsOpen(false)}
                  aria-label="Close verified credentials"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-all duration-150 active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                <div className="py-4">
                  <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2">
                    Executive Persona Bio
                  </span>
                  <p className="font-sans text-sm leading-relaxed text-[#111322] dark:text-[#F4F6FB] whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {twinData?.bio || 'No candidate bio information has been provided for this persona.'}
                  </p>
                </div>
                {(twinData?.title || twinData?.tone) && (
                  <div className="py-4 space-y-3">
                    {twinData?.title && (
                      <div>
                        <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1">
                          Professional Title
                        </span>
                        <p className="font-sans text-sm font-medium text-[#111322] dark:text-[#F4F6FB] break-words [overflow-wrap:anywhere]">
                          {twinData.title}
                        </p>
                      </div>
                    )}
                    {twinData?.tone && (
                      <div>
                        <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1.5">
                          Persona Speaking Tone
                        </span>
                        <span className="inline-flex items-center max-w-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 text-xs font-mono font-medium px-2.5 py-1 rounded-md break-words [overflow-wrap:anywhere]">
                          {twinData.tone} Tone
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {skillsList.length > 0 && (
                  <div className="py-4">
                    <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5">
                      Verified Technical Competencies ({skillsList.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {skillsList.map((skill) => (
                        <span
                          key={skill}
                          className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] text-xs font-sans px-2.5 py-1 rounded-md max-w-full break-words [overflow-wrap:anywhere]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {verifiedExperience.length > 0 && (
                  <div className="py-4">
                    <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-3">
                      Experience ({verifiedExperience.length})
                    </span>
                    <div className="pl-3.5 border-l border-[#E2E5F0] dark:border-[#23293D] space-y-4">
                      {verifiedExperience.map((exp, idx) => (
                        <div key={`${exp.role || exp.title || 'exp'}-${idx}`} className="relative min-w-0">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[19px] top-1.5 w-2 h-2 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                            <p className="font-display font-semibold text-xs sm:text-sm text-[#111322] dark:text-[#F4F6FB] leading-snug tracking-tight min-w-0 break-words [overflow-wrap:anywhere]">
                              {exp.role || exp.title || 'Experience Role'}
                            </p>
                            {exp.duration && (
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                                {exp.duration}
                              </span>
                            )}
                          </div>
                          {exp.company && (
                            <p className="font-sans text-xs font-medium text-[#2D295E] dark:text-[#8DB9F0] mt-0.5 break-words [overflow-wrap:anywhere]">
                              {exp.company}
                            </p>
                          )}
                          {exp.description && (
                            <p className="font-sans text-xs leading-relaxed text-[#4E536B] dark:text-[#A3A9C2] mt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {verifiedEducation.length > 0 && (
                  <div className="py-4">
                    <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-2.5">
                      Education ({verifiedEducation.length})
                    </span>
                    <div className="divide-y divide-[#E2E5F0] dark:divide-[#23293D]">
                      {verifiedEducation.map((edu, idx) => (
                        <div
                          key={`${edu.degree || 'edu'}-${idx}`}
                          className="py-3 first:pt-0 last:pb-0 min-w-0"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                            <p className="font-display font-bold text-xs sm:text-sm text-[#111322] dark:text-[#F4F6FB] leading-snug tracking-tight min-w-0 break-words [overflow-wrap:anywhere]">
                              {edu.degree || 'Academic Credential'}
                            </p>
                            {edu.year && (
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border border-[#E2E5F0] dark:border-[#23293D] shrink-0">
                                {edu.year}
                              </span>
                            )}
                          </div>
                          {edu.institution && (
                            <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] mt-0.5 break-words [overflow-wrap:anywhere]">
                              {edu.institution}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="px-5 py-3.5 border-t border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E748F] dark:text-[#7A819E]">
                <span className="truncate font-sans min-w-0">Grounded in Verified Candidate Resume</span>
                {twinData?.publicSlug && (
                  <span className="font-mono text-[10px] text-[#2D295E] dark:text-[#8DB9F0] break-all min-w-0">
                    {twinData.publicSlug}
                  </span>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {isA2ASimulatorOpen && !twinError && twinData && !isTwinPaused && (
        <Suspense fallback={null}>
          <RecruiterAgentSimulatorModal
            isOpen={isA2ASimulatorOpen}
            onClose={() => setIsA2ASimulatorOpen(false)}
            slug={resolvedPublicSlug}
            twinName={twinData?.name}
          />
        </Suspense>
      )}
    </div>
  );
}
