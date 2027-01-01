import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import {
  fetchJwks,
  fetchTwinAgentCard,
  resolveA2APublicBaseUrl,
  verifyAgentCardWithJwksRefresh,
} from '../../services/a2aApi';
import './a2a.css';

const SKILL_COPY = {
  'technical-interview': {
    title: 'Technical Interview',
    description: 'Answers screening questions grounded directly in verified career projects and experience.',
  },
  'role-fit-evaluation': {
    title: 'Role-Fit Evaluation',
    description: 'Compares a target job description against verified skills to generate a structured fit scorecard.',
  },
  'credential-verification': {
    title: 'Credential Verification',
    description: 'Returns a contact-redacted snapshot of verified skills, roles, and education entries.',
  },
};

export default function AgentCardModal({
  isOpen,
  onClose,
  slug,
  twinName,
  onOpenSimulator,
  embedded = false,
}) {
  const modalRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState({
    status: 'idle',
    card: null,
    verification: null,
    error: null,
  });
  const [copied, setCopied] = useState(false);
  const [isRawOpen, setIsRawOpen] = useState(false);

  useFocusTrap(Boolean(isOpen && !embedded), modalRef, onClose);

  useEffect(() => {
    if (!isOpen || embedded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, embedded]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !slug) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    const load = async () => {
      await Promise.resolve();
      if (!active || controller.signal.aborted) return;
      setLoadState({
        status: 'loading',
        card: null,
        verification: null,
        error: null,
      });

      try {
        const [card, jwks] = await Promise.all([
          fetchTwinAgentCard(slug, controller.signal),
          fetchJwks(controller.signal),
        ]);
        const { verification } = await verifyAgentCardWithJwksRefresh(
          card,
          jwks,
          controller.signal
        );
        if (!active || controller.signal.aborted) return;
        setLoadState({
          status: 'ready',
          card,
          verification,
          error: null,
        });
      } catch (err) {
        if (controller.signal.aborted || err?.name === 'AbortError') {
          return;
        }
        if (!active) return;
        setLoadState({
          status: 'error',
          card: null,
          verification: null,
          error: err?.message || 'Unable to load Agent Card right now.',
        });
      }
    };

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [isOpen, slug, reloadTick]);

  const fallbackCardUrl = useMemo(() => {
    const origin = resolveA2APublicBaseUrl();
    return `${origin}/a2a/${encodeURIComponent(slug || '')}/.well-known/agent-card.json`;
  }, [slug]);

  const handleCopyCardUrl = async (urlToCopy) => {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const { status, card, verification, error } = loadState;
  const isVerified = Boolean(verification?.verified);
  const skills = Array.isArray(card?.skills) ? card.skills : [];
  const agentCardUrl = card?.url
    ? `${card.url}/.well-known/agent-card.json`
    : fallbackCardUrl;

  const cardContent = (
    <div className="space-y-5">
      {status === 'loading' || status === 'idle' ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2
            className="w-6 h-6 animate-spin motion-reduce:animate-none text-[#2D295E] dark:text-[#8DB9F0]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-sm font-sans text-[#4E536B] dark:text-[#A3A9C2]">
            Verifying cryptographic signature in your browser...
          </p>
        </div>
      ) : status === 'error' ? (
        <div className="a2a-trust-banner a2a-trust-banner--warning flex-col items-start gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Unable to verify Agent Card</p>
              <p className="text-xs leading-relaxed">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((prev) => prev + 1)}
            className="a2a-btn a2a-btn--primary"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <div
            className={`a2a-trust-banner ${
              isVerified ? 'a2a-trust-banner--verified' : 'a2a-trust-banner--warning'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isVerified ? (
                <ShieldCheck className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold leading-snug">
                  {isVerified
                    ? 'Verified (ES256)'
                    : verification?.unavailable
                      ? 'Verification Unavailable'
                      : 'Verification Warning'}
                </p>
                <p className="text-xs opacity-90 truncate">
                  {isVerified
                    ? 'Signature matched the published public key in your browser.'
                    : verification?.reason || 'Signature could not be verified.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="a2a-badge">{verification?.alg || 'ES256'}</span>
              <span className="a2a-badge">
                <KeyRound className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>{verification?.kid || 'unknown-kid'}</span>
              </span>
              {!isVerified && (
                <button
                  type="button"
                  onClick={() => setReloadTick((prev) => prev + 1)}
                  className="a2a-badge a2a-badge--warn cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className="a2a-section-label">
              Advertised Skills ({skills.length})
            </span>
            <div className="a2a-skill-list">
              {skills.map((skill) => {
                const copy = SKILL_COPY[skill.id];
                return (
                  <div key={skill.id} className="a2a-skill-row">
                    <h3 className="font-display text-sm font-bold text-[#111322] dark:text-[#F4F6FB]">
                      {copy?.title || skill.name}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                      {copy?.description || skill.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="a2a-section-label">Agent Card URL</span>
            <div className="a2a-endpoint-row">
              <span className="font-mono text-xs text-[#2D295E] dark:text-[#8DB9F0] break-all min-w-0 flex-1">
                {agentCardUrl}
              </span>
              <button
                type="button"
                onClick={() => handleCopyCardUrl(agentCardUrl)}
                className="a2a-btn a2a-btn--outline shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-[#059669] dark:text-[#34D399]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="a2a-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setIsRawOpen((prev) => !prev)}
              aria-expanded={isRawOpen}
              className="a2a-disclosure-btn"
            >
              <span className="inline-flex items-center gap-1.5">
                {isRawOpen ? (
                  <ChevronDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>Raw Signed Agent Card JSON</span>
              </span>
            </button>
            {isRawOpen && (
              <div className="p-3 border-t border-[#E2E5F0] dark:border-[#23293D]">
                <pre className="a2a-raw-code">
                  {JSON.stringify(card, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </>
      )}

      {embedded && onOpenSimulator && (
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onOpenSimulator()}
            disabled={!slug}
            className="a2a-btn a2a-btn--primary"
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Open Simulate Agent</span>
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return cardContent;
  }

  return createPortal(
    <div
      className="a2a-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="a2a-card-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="a2a-modal a2a-modal--card"
      >
        <div className="a2a-modal-header">
          <div className="min-w-0 space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
              A2A Discovery Card
            </span>
            <h2
              id="a2a-card-modal-title"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate"
            >
              {twinName ? `${twinName} — Agent Card` : 'Signed Agent Card'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Agent Card inspector"
            className="a2a-icon-close shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="a2a-modal-body">
          {cardContent}
        </div>

        <div className="a2a-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="a2a-btn a2a-btn--outline"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSimulator?.();
            }}
            disabled={!slug}
            className="a2a-btn a2a-btn--primary"
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Simulate Recruiter Agent</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
