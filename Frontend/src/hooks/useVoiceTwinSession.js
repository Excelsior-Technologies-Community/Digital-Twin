import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveVoiceWsUrl } from '../services/voiceApi';
import {
  checkVoiceBrowserSupport,
  createVoiceAudioEngine,
} from '../services/voiceAudioEngine';

const EMPTY_AUDIO_METRICS = {
  userLevel: 0,
  twinLevel: 0,
  activeLevel: 0,
  bass: 0,
  mid: 0,
  treble: 0,
  isTwinPlaying: false,
};

const CLOSE_CODE_MESSAGES = {
  4003: 'This Digital Twin is currently paused and not accepting voice calls.',
  4004: 'Digital Twin not found.',
  4029: 'Daily voice quota or connection limit reached. Please try again later.',
  4502: 'Unable to connect to the live voice engine right now. Please retry.',
  4503: 'Real-time voice is currently unavailable on this server.',
};

const mergeTranscriptChunk = (existingText, incomingText) => {
  if (!existingText) return incomingText;
  if (!incomingText) return existingText;
  if (incomingText.startsWith(existingText)) {
    return incomingText;
  }
  if (existingText.endsWith(incomingText)) {
    return existingText;
  }
  const needsSpace =
    !/\s$/.test(existingText) &&
    !/^[\s.,!?;:'"’)\]-]/.test(incomingText);
  return needsSpace ? `${existingText} ${incomingText}` : `${existingText}${incomingText}`;
};

const formatNowTime = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function useVoiceTwinSession({ slug, visitorName } = {}) {
  const [status, setStatus] = useState('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [twinMeta, setTwinMeta] = useState(null);
  const [voiceName, setVoiceName] = useState(null);
  const [modelName, setModelName] = useState(null);
  const [maxDurationSeconds, setMaxDurationSeconds] = useState(300);
  const [remainingSeconds, setRemainingSeconds] = useState(300);
  const [warningMessage, setWarningMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [transcripts, setTranscripts] = useState([]);

  const wsRef = useRef(null);
  const engineRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const isMutedRef = useRef(false);
  const statusRef = useRef('idle');
  const turnCompletePendingRef = useRef(false);
  const manualEndRef = useRef(false);
  const activeTurnIdsRef = useRef({ user: null, model: null });
  const transcriptSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const updateStatus = useCallback((nextStatus) => {
    statusRef.current = nextStatus;
    if (mountedRef.current) {
      setStatus(nextStatus);
    }
  }, []);

  const stopCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const startCountdown = useCallback(
    (durationSeconds) => {
      stopCountdown();
      const safeDuration = Math.max(1, Math.round(durationSeconds || 300));
      if (mountedRef.current) {
        setRemainingSeconds(safeDuration);
      }
      countdownTimerRef.current = setInterval(() => {
        if (!mountedRef.current) {
          stopCountdown();
          return;
        }
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            stopCountdown();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [stopCountdown]
  );

  const teardownResources = useCallback(
    ({ sendEndFrame = false, closeCode = 1000, closeReason = 'Session ended' } = {}) => {
      stopCountdown();
      turnCompletePendingRef.current = false;
      activeTurnIdsRef.current = { user: null, model: null };

      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        try {
          if (sendEndFrame && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'end_session' }));
          }
        } catch {}
        try {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close(closeCode, closeReason);
          }
        } catch {}
      }

      const engine = engineRef.current;
      engineRef.current = null;
      if (engine) {
        engine.dispose();
      }
    },
    [stopCountdown]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      manualEndRef.current = true;
      teardownResources({ sendEndFrame: true });
    };
  }, [teardownResources]);

  const appendOrMergeTranscript = useCallback((role, rawText, isFinal = false) => {
    const text = typeof rawText === 'string' ? rawText : '';
    if (!text) return;
    const timestamp = formatNowTime();

    setTranscripts((prev) => {
      const activeId = activeTurnIdsRef.current[role];
      if (activeId) {
        const idx = prev.findIndex((item) => item.id === activeId);
        if (idx !== -1) {
          const updated = prev.slice();
          const current = updated[idx];
          updated[idx] = {
            ...current,
            text: mergeTranscriptChunk(current.text, text),
            final: Boolean(isFinal),
          };
          if (isFinal) {
            activeTurnIdsRef.current[role] = null;
          }
          return updated;
        }
      }

      transcriptSeqRef.current += 1;
      const newId = `vt-${role}-${Date.now()}-${transcriptSeqRef.current}`;
      activeTurnIdsRef.current[role] = isFinal ? null : newId;
      return [
        ...prev,
        {
          id: newId,
          role,
          text,
          final: Boolean(isFinal),
          timestamp,
        },
      ];
    });
  }, []);

  const finalizeActiveRoleTranscript = useCallback((role) => {
    const activeId = activeTurnIdsRef.current[role];
    if (!activeId) return;
    activeTurnIdsRef.current[role] = null;
    setTranscripts((prev) =>
      prev.map((item) => (item.id === activeId ? { ...item, final: true } : item))
    );
  }, []);

  const endSession = useCallback(() => {
    manualEndRef.current = true;
    teardownResources({ sendEndFrame: true, closeCode: 1000, closeReason: 'Session ended by user' });
    if (mountedRef.current) {
      setWarningMessage(null);
      updateStatus('ended');
    }
  }, [teardownResources, updateStatus]);

  const startSession = useCallback(async () => {
    if (!slug) {
      setErrorMessage('A valid Digital Twin identifier is required for voice calls.');
      updateStatus('error');
      return;
    }

    if (
      statusRef.current === 'connecting' ||
      statusRef.current === 'listening' ||
      statusRef.current === 'thinking' ||
      statusRef.current === 'speaking'
    ) {
      return;
    }

    const support = checkVoiceBrowserSupport();
    if (!support.supported) {
      setErrorMessage(support.reason);
      updateStatus('error');
      return;
    }

    manualEndRef.current = false;
    isMutedRef.current = false;
    turnCompletePendingRef.current = false;
    activeTurnIdsRef.current = { user: null, model: null };

    setIsMuted(false);
    setErrorMessage(null);
    setWarningMessage(null);
    setTwinMeta(null);
    setVoiceName(null);
    setModelName(null);
    setTranscripts([]);
    updateStatus('connecting');

    const engine = createVoiceAudioEngine({
      onMicChunk: (base64Pcm) => {
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN || isMutedRef.current) {
          return;
        }
        try {
          ws.send(
            JSON.stringify({
              type: 'audio_chunk',
              mimeType: 'audio/pcm;rate=16000',
              data: base64Pcm,
            })
          );
        } catch {}
      },
      onPlaybackIdle: () => {
        if (!mountedRef.current) return;
        if (
          turnCompletePendingRef.current ||
          statusRef.current === 'speaking'
        ) {
          turnCompletePendingRef.current = false;
          if (statusRef.current !== 'ended' && statusRef.current !== 'error' && statusRef.current !== 'idle') {
            updateStatus('listening');
          }
        }
      },
    });
    engineRef.current = engine;

    try {
      await engine.startMicrophone();
    } catch (micErr) {
      teardownResources();
      if (mountedRef.current) {
        setErrorMessage(micErr?.message || 'Unable to access microphone.');
        updateStatus('error');
      }
      return;
    }

    if (!mountedRef.current || manualEndRef.current) {
      teardownResources();
      return;
    }

    let ws;
    try {
      ws = new WebSocket(resolveVoiceWsUrl(slug, visitorName));
    } catch {
      teardownResources();
      if (mountedRef.current) {
        setErrorMessage('Unable to open voice WebSocket connection.');
        updateStatus('error');
      }
      return;
    }
    wsRef.current = ws;

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      let msg;
      try {
        msg = JSON.parse(String(event.data || ''));
      } catch {
        return;
      }

      if (msg.type === 'session_ready') {
        const duration =
          typeof msg.maxDurationSeconds === 'number' && msg.maxDurationSeconds > 0
            ? msg.maxDurationSeconds
            : 300;
        setTwinMeta(msg.twin || null);
        setVoiceName(msg.voiceName || null);
        setModelName(msg.model || null);
        setMaxDurationSeconds(duration);
        startCountdown(duration);
        updateStatus('listening');
        return;
      }

      if (msg.type === 'audio_chunk') {
        turnCompletePendingRef.current = false;
        engineRef.current?.enqueuePcmChunk(msg.data);
        if (statusRef.current !== 'speaking') {
          updateStatus('speaking');
        }
        return;
      }

      if (msg.type === 'transcript') {
        const role = msg.role === 'user' ? 'user' : 'model';
        if (role === 'user') {
          activeTurnIdsRef.current.model = null;
        } else {
          finalizeActiveRoleTranscript('user');
        }
        appendOrMergeTranscript(role, msg.text, Boolean(msg.final));
        return;
      }

      if (msg.type === 'interrupted') {
        turnCompletePendingRef.current = false;
        engineRef.current?.clearPlayback();
        finalizeActiveRoleTranscript('model');
        updateStatus('listening');
        return;
      }

      if (msg.type === 'turn_complete') {
        finalizeActiveRoleTranscript('user');
        finalizeActiveRoleTranscript('model');
        const metrics = engineRef.current?.getAudioMetrics();
        if (metrics && metrics.isTwinPlaying) {
          turnCompletePendingRef.current = true;
        } else {
          turnCompletePendingRef.current = false;
          if (statusRef.current !== 'ended' && statusRef.current !== 'error') {
            updateStatus('listening');
          }
        }
        return;
      }

      if (msg.type === 'session_warning') {
        const secs = Number(msg.remainingSeconds);
        if (Number.isFinite(secs) && secs > 0) {
          setRemainingSeconds(Math.round(secs));
          setWarningMessage(`${Math.round(secs)} seconds remaining in this voice session.`);
        } else {
          setRemainingSeconds(0);
          setWarningMessage('Session time limit reached.');
        }
        return;
      }

      if (msg.type === 'error') {
        const friendly = msg.message || 'Voice session encountered an error.';
        setErrorMessage(friendly);
        if (
          msg.code === 'TWIN_NOT_FOUND' ||
          msg.code === 'TWIN_PAUSED' ||
          msg.code === 'QUOTA_EXCEEDED' ||
          msg.code === 'VOICE_UNAVAILABLE' ||
          msg.code === 'LIVE_CONNECT_FAILED' ||
          msg.code === 'LIVE_RATE_LIMITED' ||
          msg.code === 'LIVE_UPSTREAM_ERROR' ||
          msg.code === 'IDLE_TIMEOUT'
        ) {
          teardownResources();
          updateStatus(msg.code === 'IDLE_TIMEOUT' ? 'ended' : 'error');
        }
      }
    };

    ws.onerror = () => {
      if (!mountedRef.current || manualEndRef.current) return;
      setErrorMessage((prev) => prev || 'Voice connection error. Please try again.');
    };

    ws.onclose = (event) => {
      if (!mountedRef.current) return;
      teardownResources();
      if (manualEndRef.current) {
        updateStatus('ended');
        return;
      }
      if (event.code === 1000) {
        updateStatus('ended');
        return;
      }
      const mappedMessage = CLOSE_CODE_MESSAGES[event.code];
      if (mappedMessage) {
        setErrorMessage(mappedMessage);
        updateStatus('error');
        return;
      }
      setErrorMessage((prev) => prev || 'Voice connection closed unexpectedly. Please retry.');
      updateStatus('error');
    };
  }, [
    slug,
    visitorName,
    updateStatus,
    teardownResources,
    startCountdown,
    appendOrMergeTranscript,
    finalizeActiveRoleTranscript,
  ]);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    engineRef.current?.setMuted(nextMuted);
    if (nextMuted) {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'audio_stream_end' }));
        } catch {}
      }
    }
  }, []);

  const sendTextTurn = useCallback(
    (rawText) => {
      const text = typeof rawText === 'string' ? rawText.trim() : '';
      if (!text || text.length > 1000) {
        return false;
      }
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }
      try {
        finalizeActiveRoleTranscript('user');
        appendOrMergeTranscript('user', text, true);
        ws.send(JSON.stringify({ type: 'text_turn', text }));
        updateStatus('thinking');
        return true;
      } catch {
        return false;
      }
    },
    [appendOrMergeTranscript, finalizeActiveRoleTranscript, updateStatus]
  );

  const getAudioMetrics = useCallback(() => {
    if (!engineRef.current) {
      return EMPTY_AUDIO_METRICS;
    }
    return engineRef.current.getAudioMetrics();
  }, []);

  return {
    status,
    isMuted,
    twinMeta,
    voiceName,
    modelName,
    maxDurationSeconds,
    remainingSeconds,
    warningMessage,
    errorMessage,
    transcripts,
    startSession,
    endSession,
    toggleMute,
    sendTextTurn,
    getAudioMetrics,
  };
}

export default useVoiceTwinSession;
