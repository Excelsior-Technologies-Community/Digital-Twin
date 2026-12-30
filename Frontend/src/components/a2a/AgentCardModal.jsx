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

export default function AgentCardModal({
  isOpen,
  onClose,
  slug,
  twinName,
  onOpenSimulator,
}) {
  const modalRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState({
    status: 'idle',
    card: null,
    jwks: null,
    verification: null,
    error: null,
  });
  const [copiedKey, setCopiedKey] = useState(null);
  const [isRawOpen, setIsRawOpen] = useState(false);

  useFocusTrap(isOpen, modalRef, onClose);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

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
        jwks: null,
        verification: null,
        error: null,
      });

      try {
        const [card, jwks] = await Promise.all([
          fetchTwinAgentCard(slug, controller.signal),
          fetchJwks(controller.signal),
        ]);
        const { verification, jwks: resolvedJwks } = await verifyAgentCardWithJwksRefresh(
          card,
          jwks,
          controller.signal
        );
        if (!active || controller.signal.aborted) return;
        setLoadState({
          status: 'ready',
          card,
          jwks: resolvedJwks,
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
          jwks: null,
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

  const endpoints = useMemo(() => {
    const origin = resolveA2APublicBaseUrl();
    const encodedSlug = encodeURIComponent(slug || '');
    const cardUrl = `${origin}/a2a/${encodedSlug}/.well-known/agent-card.json`;
    const rpcUrl = `${origin}/a2a/${encodedSlug}`;
    const jwksUrl = `${origin}/.well-known/jwks.json`;
    const curlSnippet = `curl -sS -X POST "${rpcUrl}" -H "Content-Type: application/json" -H "A2A-Version: 0.3.0" -d '{"jsonrpc":"2.0","id":"demo-1","method":"message/send","params":{"message":{"role":"user","parts":[{"kind":"text","text":"Verify candidate credentials and core skills."}]},"metadata":{"skillId":"credential-verification","callerAgentName":"CLI Probe"}}}'`;
    return { cardUrl, rpcUrl, jwksUrl, curlSnippet };
  }, [slug]);

  const handleCopy = async (key, text) => {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey(null);
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const { status, card, verification, error } = loadState;
  const isVerified = Boolean(verification?.verified);
  const capabilities = [];
  if (card?.preferredTransport === 'JSONRPC') capabilities.push('JSON-RPC 2.0');
  if (card?.capabilities?.streaming) capabilities.push('SSE Streaming');
  if (card?.capabilities?.stateTransitionHistory) capabilities.push('State History');
  const skills = Array.isArray(card?.skills) ? card.skills : [];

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
              A2A Protocol Discovery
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
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="a2a-modal-body space-y-4">
          {status === 'loading' || status === 'idle' ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2
                className="w-6 h-6 animate-spin motion-reduce:animate-none text-[#2D295E] dark:text-[#8DB9F0]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-sm font-sans text-[#4E536B] dark:text-[#A3A9C2]">
                Fetching Agent Card and verifying ES256 signature via Web Crypto...
              </p>
            </div>
          ) : status === 'error' ? (
            <div className="a2a-trust-banner a2a-trust-banner--warning flex-col items-start gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Failed to verify Agent Card</p>
                  <p className="text-xs leading-relaxed">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReloadTick((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Retry Verification</span>
              </button>
            </div>
          ) : (
            <>
              <div
                className={`a2a-trust-banner ${
                  isVerified ? 'a2a-trust-banner--verified' : 'a2a-trust-banner--warning'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isVerified ? (
                    <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold">
                      {isVerified
                        ? 'Verified (ES256)'
                        : verification?.unavailable
                          ? 'Browser Verification Unavailable'
                          : 'Signature Verification Warning'}
                    </p>
                    <p className="text-xs leading-relaxed">
                      {isVerified
                        ? 'Detached JWS signature matched the live JWKS EC P-256 public key in your browser.'
                        : verification?.reason || 'Signature could not be verified.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <span className="a2a-badge">
                    <KeyRound className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                    <span>{verification?.kid || 'unknown-kid'}</span>
                  </span>
                  <span className="a2a-badge">{verification?.alg || 'ES256'}</span>
                  <span className="a2a-badge">v{card?.protocolVersion || '0.3.0'}</span>
                  {!isVerified && (
                    <button
                      type="button"
                      onClick={() => setReloadTick((prev) => prev + 1)}
                      className="inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-full bg-white dark:bg-[#131724] border border-current text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="a2a-surface p-4 space-y-3">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                    Agent Identity
                  </span>
                  <h3 className="font-display text-base font-bold text-[#111322] dark:text-[#F4F6FB]">
                    {card?.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                    {card?.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {capabilities.map((cap) => (
                    <span key={cap} className="a2a-badge">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                  Advertised Skills ({skills.length})
                </span>
                <div className="grid grid-cols-1 gap-2.5">
                  {skills.map((skill) => (
                    <div key={skill.id} className="a2a-skill-card space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-[#111322] dark:text-[#F4F6FB]">
                          {skill.name}
                        </h4>
                        <span className="a2a-badge">{skill.id}</span>
                      </div>
                      <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                        {skill.description}
                      </p>
                      {Array.isArray(skill.tags) && skill.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {skill.tags.slice(0, 8).map((tag) => (
                            <span key={`${skill.id}-${tag}`} className="a2a-chip">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block">
                  Protocol Endpoints
                </span>
                <div className="space-y-2">
                  {[
                    { key: 'card', label: 'Agent Card URL', value: card?.url ? `${card.url}/.well-known/agent-card.json` : endpoints.cardUrl },
                    { key: 'rpc', label: 'JSON-RPC Endpoint', value: card?.url || endpoints.rpcUrl },
                    { key: 'jwks', label: 'JWKS URI', value: card?.extensions?.jwksUri || endpoints.jwksUrl },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="a2a-surface p-2.5 flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                          {item.label}
                        </span>
                        <span className="font-mono text-xs text-[#2D295E] dark:text-[#8DB9F0] break-all">
                          {item.value}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.key, item.value)}
                        className="shrink-0 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-medium text-[#111322] dark:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === item.key ? (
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
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                    Quick Test Snippet (cURL)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('curl', endpoints.curlSnippet)}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-medium text-[#111322] dark:text-[#F4F6FB] cursor-pointer"
                  >
                    {copiedKey === 'curl' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                        <span className="text-[#059669] dark:text-[#34D399]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Copy cURL</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="a2a-code-block">{endpoints.curlSnippet}</pre>
              </div>

              <div className="a2a-surface overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsRawOpen((prev) => !prev)}
                  aria-expanded={isRawOpen}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {isRawOpen ? (
                      <ChevronDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Raw Signed Agent Card JSON</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E]">
                    signatures[0]
                  </span>
                </button>
                {isRawOpen && (
                  <div className="p-3 border-t border-[#E2E5F0] dark:border-[#23293D]">
                    <pre className="a2a-code-block">
                      {JSON.stringify(card, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="a2a-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] cursor-pointer"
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
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold disabled:opacity-50 cursor-pointer"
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
