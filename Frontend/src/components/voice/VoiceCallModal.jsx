import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Mic, MicOff, PhoneOff, Subtitles, X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useVoiceTwinSession } from '../../hooks/useVoiceTwinSession';
import VoiceTwinStage3D from './VoiceTwinStage3D';
import './voice.css';

const STATUS_LABELS = {
  idle: 'Ready',
  connecting: 'Connecting',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  ended: 'Ended',
  error: 'Unavailable',
};

const STARTER_PROMPTS = [
  'Introduce yourself',
  'Walk me through your best project',
  'What are your core strengths?',
];

const formatCountdown = (seconds) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getInitials = (fullName) => {
  if (typeof fullName !== 'string' || !fullName.trim()) return 'DT';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export default function VoiceCallModal({
  isOpen,
  onClose,
  slug,
  twinName,
  twinTitle,
  visitorName,
  embedded = false,
}) {
  const modalRef = useRef(null);
  const captionsEndRef = useRef(null);
  const [showCaptions, setShowCaptions] = useState(true);

  const {
    status,
    isMuted,
    twinMeta,
    remainingSeconds,
    warningMessage,
    errorMessage,
    transcripts,
    startSession,
    endSession,
    toggleMute,
    sendTextTurn,
    getAudioMetrics,
  } = useVoiceTwinSession({ slug, visitorName });

  const displayName =
    (typeof twinMeta?.name === 'string' && twinMeta.name.trim()) ||
    (typeof twinName === 'string' && twinName.trim()) ||
    'Digital Twin';
  const displayTitle =
    (typeof twinMeta?.title === 'string' && twinMeta.title.trim()) ||
    (typeof twinTitle === 'string' && twinTitle.trim()) ||
    'Verified Candidate Profile';

  const isCallActive =
    status === 'connecting' ||
    status === 'listening' ||
    status === 'thinking' ||
    status === 'speaking';
  const canDismissOnBackdrop =
    status === 'idle' || status === 'ended' || status === 'error';

  const handleClose = useCallback(() => {
    endSession();
    onClose?.();
  }, [endSession, onClose]);

  useFocusTrap(Boolean(isOpen && !embedded), modalRef, handleClose);

  useEffect(() => {
    if (!isOpen || embedded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, embedded]);

  useEffect(() => {
    if (!showCaptions) return;
    captionsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcripts, showCaptions]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const dynamicPrompt = (() => {
    if (status === 'idle') {
      return `Click Start Voice Call to speak directly with ${displayName}.`;
    }
    if (status === 'connecting') {
      return `Connecting securely to ${displayName}...`;
    }
    if (status === 'listening') {
      return isMuted
        ? 'Microphone is muted. Unmute or select a starter prompt below.'
        : 'Speak naturally — you can interrupt anytime.';
    }
    if (status === 'thinking') {
      return `Reviewing verified career details for ${displayName}...`;
    }
    if (status === 'speaking') {
      return `${displayName} is speaking — speak anytime to interrupt.`;
    }
    if (status === 'ended') {
      return 'Voice session ended. Start again whenever you are ready.';
    }
    return 'Unable to continue this voice session right now.';
  })();

  const statusPillModifier =
    status === 'listening'
      ? 'voice-status-pill--listening'
      : status === 'speaking'
        ? 'voice-status-pill--speaking'
        : status === 'connecting' || status === 'thinking'
          ? 'voice-status-pill--connecting'
          : status === 'error'
            ? 'voice-status-pill--error'
            : '';

  const showStarterPrompts = isCallActive && status !== 'connecting' && transcripts.length === 0;

  let latestUserText = '';
  let latestModelText = '';
  for (let i = transcripts.length - 1; i >= 0; i -= 1) {
    const entry = transcripts[i];
    if (!latestUserText && entry?.role === 'user' && typeof entry.text === 'string') {
      latestUserText = entry.text;
    }
    if (!latestModelText && entry?.role === 'model' && typeof entry.text === 'string') {
      latestModelText = entry.text;
    }
    if (latestUserText && latestModelText) break;
  }

  const modalContent = (
    <div
      ref={modalRef}
      role={embedded ? 'region' : 'dialog'}
      aria-modal={embedded ? undefined : 'true'}
      aria-labelledby="voice-call-modal-title"
      tabIndex={embedded ? undefined : -1}
      className={embedded ? 'voice-modal voice-modal--embedded' : 'voice-modal'}
    >
      <div className="voice-topbar">
        <div className="voice-identity">
          <div className="voice-avatar" aria-hidden="true">
            {getInitials(displayName)}
          </div>
          <div className="voice-identity-text">
            <h2 id="voice-call-modal-title" className="voice-candidate-name">
              {displayName}
            </h2>
            <p className="voice-candidate-title">{displayTitle}</p>
          </div>
        </div>

        <div className="voice-topbar-actions">
          <span
            role="status"
            aria-live="polite"
            className={`voice-status-pill ${statusPillModifier}`}
          >
            {STATUS_LABELS[status] || 'Ready'}
          </span>

          {isCallActive && (
            <span
              aria-label="Remaining call time"
              className={`voice-timer ${remainingSeconds <= 30 ? 'voice-timer--warn' : ''}`}
            >
              {formatCountdown(remainingSeconds)}
            </span>
          )}

          {!embedded && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close voice call modal"
              className="voice-close-btn"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="voice-body">
        <div className="voice-stage-wrap">
          <VoiceTwinStage3D
            status={status}
            getAudioMetrics={getAudioMetrics}
            twinName={displayName}
            latestUserText={latestUserText}
            latestModelText={latestModelText}
          />
        </div>

        <p className="voice-prompt-line">{dynamicPrompt}</p>

        {warningMessage && isCallActive && (
          <div role="status" className="voice-banner voice-banner--warn">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{warningMessage}</span>
          </div>
        )}

        {status === 'error' && errorMessage && (
          <div role="alert" className="voice-banner voice-banner--error">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {showStarterPrompts && (
          <div className="voice-starters" aria-label="Quick voice prompts">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendTextTurn(prompt)}
                className="voice-starter-chip"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {showCaptions && (
          <div
            className="voice-captions"
            role="log"
            aria-live="polite"
            aria-label="Live captions"
          >
            {transcripts.length === 0 ? (
              <p className="voice-captions-empty">
                Live captions appear here once the conversation begins.
              </p>
            ) : (
              transcripts.map((entry) => (
                <div key={entry.id} className="voice-caption-row">
                  <span
                    className={`voice-caption-speaker ${
                      entry.role === 'user' ? 'voice-caption-speaker--user' : ''
                    }`}
                  >
                    {entry.role === 'user' ? 'You' : displayName}
                  </span>
                  <p className="voice-caption-text">{entry.text}</p>
                </div>
              ))
            )}
            <div ref={captionsEndRef} />
          </div>
        )}
      </div>

      <div className="voice-footer">
        {isCallActive ? (
          <div className="voice-dock">
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={isMuted}
              className={`voice-btn ${isMuted ? 'voice-btn--muted' : 'voice-btn--neutral'}`}
            >
              {isMuted ? (
                <>
                  <MicOff className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Unmute</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Mute</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowCaptions((prev) => !prev)}
              aria-pressed={showCaptions}
              className="voice-btn voice-btn--neutral"
            >
              <Subtitles className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{showCaptions ? 'Hide Captions' : 'Show Captions'}</span>
            </button>

            <button
              type="button"
              onClick={endSession}
              className="voice-btn voice-btn--danger"
            >
              <PhoneOff className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>End Call</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startSession}
            className="voice-btn voice-btn--primary"
          >
            <Mic className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {status === 'ended' || status === 'error' ? 'Reconnect Call' : 'Start Voice Call'}
            </span>
          </button>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return modalContent;
  }

  return createPortal(
    <div
      className="voice-backdrop"
      onClick={(event) => {
        if (canDismissOnBackdrop && event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      {modalContent}
    </div>,
    document.body
  );
}
