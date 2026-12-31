import { arrayBufferToBase64, base64ToInt16Array } from './voiceApi';

const PLAYBACK_SAMPLE_RATE = 24000;
const INITIAL_SCHEDULE_LEAD_SECONDS = 0.015;
const SPEECH_RMS_THRESHOLD = 0.025;
const SPEECH_DEBOUNCE_MS = 350;

const EMPTY_METRICS = {
  userLevel: 0,
  twinLevel: 0,
  activeLevel: 0,
  bass: 0,
  mid: 0,
  treble: 0,
  isTwinPlaying: false,
};

export const checkVoiceBrowserSupport = () => {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      reason: 'Voice calls are only available in a browser environment.',
    };
  }
  if (!window.WebSocket) {
    return {
      supported: false,
      reason: 'Your browser does not support WebSocket connections.',
    };
  }
  if (!window.isSecureContext) {
    return {
      supported: false,
      reason: 'Microphone access requires HTTPS or localhost.',
    };
  }
  if (!navigator?.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    return {
      supported: false,
      reason: 'Microphone access requires HTTPS or localhost and a supported browser.',
    };
  }
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) {
    return {
      supported: false,
      reason: 'Web Audio API is not supported in this browser.',
    };
  }
  if (
    typeof window.AudioWorkletNode !== 'function' &&
    !('audioWorklet' in AudioContextCtor.prototype)
  ) {
    return {
      supported: false,
      reason: 'AudioWorklet is not supported in this browser.',
    };
  }
  return { supported: true };
};

const mapMicrophoneError = (err) => {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return new Error('Microphone permission was denied. Please allow microphone access to start a voice call.');
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return new Error('No microphone was found on this device.');
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return new Error('Your microphone is currently busy or unavailable in another application.');
  }
  if (name === 'SecurityError') {
    return new Error('Microphone access was blocked by browser security settings. Use HTTPS or localhost.');
  }
  return new Error(err?.message || 'Unable to access microphone.');
};

const computeAverageRange = (bytes, start, end) => {
  if (!bytes || bytes.length === 0) return 0;
  const safeStart = Math.max(0, start);
  const safeEnd = Math.min(bytes.length, end);
  if (safeEnd <= safeStart) return 0;
  let sum = 0;
  for (let i = safeStart; i < safeEnd; i += 1) {
    sum += bytes[i];
  }
  return sum / ((safeEnd - safeStart) * 255);
};

export const createVoiceAudioEngine = ({
  onMicChunk,
  onSpeechStart,
  onPlaybackIdle,
} = {}) => {
  let audioContext = null;
  let mediaStream = null;
  let sourceNode = null;
  let inputAnalyser = null;
  let workletNode = null;
  let silentGainNode = null;
  let outputGainNode = null;
  let outputAnalyser = null;

  let nextPlaybackTime = 0;
  let isMuted = false;
  let disposed = false;
  let lastSpeechTriggerMs = 0;
  const activeSources = new Set();

  let inputFreqBuffer = new Uint8Array(128);
  let outputFreqBuffer = new Uint8Array(128);
  let timeDomainBuffer = new Uint8Array(256);

  const ensureOutputChain = (ctx) => {
    if (outputGainNode && outputAnalyser) {
      return;
    }
    outputGainNode = ctx.createGain();
    outputGainNode.gain.value = 1;
    outputAnalyser = ctx.createAnalyser();
    outputAnalyser.fftSize = 256;
    outputAnalyser.smoothingTimeConstant = 0.75;
    outputGainNode.connect(outputAnalyser);
    outputAnalyser.connect(ctx.destination);
    outputFreqBuffer = new Uint8Array(outputAnalyser.frequencyBinCount);
  };

  const clearPlayback = () => {
    for (const source of activeSources) {
      try {
        source.onended = null;
        source.stop();
      } catch {}
      try {
        source.disconnect();
      } catch {}
    }
    activeSources.clear();
    nextPlaybackTime = 0;
  };

  const setMuted = (muted) => {
    isMuted = Boolean(muted);
    if (mediaStream) {
      for (const track of mediaStream.getAudioTracks()) {
        track.enabled = !isMuted;
      }
    }
    if (workletNode?.port) {
      try {
        workletNode.port.postMessage({ type: 'set_muted', muted: isMuted });
      } catch {}
    }
  };

  const startMicrophone = async () => {
    if (disposed) {
      throw new Error('Voice audio engine has been disposed.');
    }

    const support = checkVoiceBrowserSupport();
    if (!support.supported) {
      throw new Error(support.reason);
    }

    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextCtor();
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    ensureOutputChain(audioContext);

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      dispose();
      throw mapMicrophoneError(err);
    }

    if (disposed) {
      dispose();
      return;
    }

    try {
      await audioContext.audioWorklet.addModule('/worklets/pcm-capture-processor.js');
    } catch {
      dispose();
      throw new Error('Unable to initialize browser audio capture module.');
    }

    if (disposed) {
      dispose();
      return;
    }

    sourceNode = audioContext.createMediaStreamSource(mediaStream);
    inputAnalyser = audioContext.createAnalyser();
    inputAnalyser.fftSize = 256;
    inputAnalyser.smoothingTimeConstant = 0.75;
    inputFreqBuffer = new Uint8Array(inputAnalyser.frequencyBinCount);
    timeDomainBuffer = new Uint8Array(inputAnalyser.fftSize);

    workletNode = new AudioWorkletNode(audioContext, 'pcm-capture-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    silentGainNode = audioContext.createGain();
    silentGainNode.gain.value = 0;

    workletNode.port.onmessage = (event) => {
      if (disposed || isMuted) return;
      const buffer = event?.data?.buffer;
      if (!buffer || buffer.byteLength === 0) return;

      if (typeof onSpeechStart === 'function') {
        const samples = new Int16Array(buffer);
        if (samples.length > 0) {
          let sumSq = 0;
          for (let i = 0; i < samples.length; i += 1) {
            const norm = samples[i] / 32768;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / samples.length);
          const now = Date.now();
          if (rms >= SPEECH_RMS_THRESHOLD && now - lastSpeechTriggerMs >= SPEECH_DEBOUNCE_MS) {
            lastSpeechTriggerMs = now;
            onSpeechStart();
          }
        }
      }

      if (typeof onMicChunk === 'function') {
        onMicChunk(arrayBufferToBase64(buffer));
      }
    };

    sourceNode.connect(inputAnalyser);
    inputAnalyser.connect(workletNode);
    workletNode.connect(silentGainNode);
    silentGainNode.connect(audioContext.destination);

    setMuted(isMuted);
  };

  const enqueuePcmChunk = (base64Pcm) => {
    if (disposed || !audioContext || !outputGainNode) {
      return;
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }

    const int16 = base64ToInt16Array(base64Pcm);
    if (int16.length === 0) {
      return;
    }

    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i += 1) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = audioContext.createBuffer(1, float32.length, PLAYBACK_SAMPLE_RATE);
    audioBuffer.copyToChannel(float32, 0);

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputGainNode);

    const startTime = Math.max(
      audioContext.currentTime + INITIAL_SCHEDULE_LEAD_SECONDS,
      nextPlaybackTime
    );
    nextPlaybackTime = startTime + audioBuffer.duration;

    activeSources.add(source);
    source.onended = () => {
      activeSources.delete(source);
      try {
        source.disconnect();
      } catch {}
      if (activeSources.size === 0) {
        nextPlaybackTime = 0;
        if (!disposed && typeof onPlaybackIdle === 'function') {
          onPlaybackIdle();
        }
      }
    };

    source.start(startTime);
  };

  const getAudioMetrics = () => {
    if (disposed || !audioContext) {
      return EMPTY_METRICS;
    }

    let userLevel = 0;
    if (inputAnalyser && !isMuted) {
      inputAnalyser.getByteTimeDomainData(timeDomainBuffer);
      let sumSq = 0;
      for (let i = 0; i < timeDomainBuffer.length; i += 1) {
        const centered = (timeDomainBuffer[i] - 128) / 128;
        sumSq += centered * centered;
      }
      userLevel = Math.min(1, Math.sqrt(sumSq / timeDomainBuffer.length) * 3.2);
      inputAnalyser.getByteFrequencyData(inputFreqBuffer);
    }

    let twinLevel = 0;
    let bass = 0;
    let mid = 0;
    let treble = 0;
    const isTwinPlaying = activeSources.size > 0;

    if (outputAnalyser && isTwinPlaying) {
      outputAnalyser.getByteFrequencyData(outputFreqBuffer);
      bass = computeAverageRange(outputFreqBuffer, 0, 12);
      mid = computeAverageRange(outputFreqBuffer, 12, 48);
      treble = computeAverageRange(outputFreqBuffer, 48, 96);
      twinLevel = Math.min(1, Math.max(bass * 0.5 + mid * 0.35 + treble * 0.15, bass * 0.9));
    } else if (inputAnalyser && !isMuted) {
      bass = computeAverageRange(inputFreqBuffer, 0, 12);
      mid = computeAverageRange(inputFreqBuffer, 12, 48);
      treble = computeAverageRange(inputFreqBuffer, 48, 96);
    }

    return {
      userLevel,
      twinLevel,
      activeLevel: Math.max(userLevel, twinLevel),
      bass,
      mid,
      treble,
      isTwinPlaying,
    };
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearPlayback();

    if (workletNode) {
      try {
        workletNode.port.onmessage = null;
        workletNode.disconnect();
      } catch {}
      workletNode = null;
    }

    if (silentGainNode) {
      try {
        silentGainNode.disconnect();
      } catch {}
      silentGainNode = null;
    }

    if (inputAnalyser) {
      try {
        inputAnalyser.disconnect();
      } catch {}
      inputAnalyser = null;
    }

    if (sourceNode) {
      try {
        sourceNode.disconnect();
      } catch {}
      sourceNode = null;
    }

    if (outputGainNode) {
      try {
        outputGainNode.disconnect();
      } catch {}
      outputGainNode = null;
    }

    if (outputAnalyser) {
      try {
        outputAnalyser.disconnect();
      } catch {}
      outputAnalyser = null;
    }

    if (mediaStream) {
      for (const track of mediaStream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      mediaStream = null;
    }

    if (audioContext) {
      const ctxToClose = audioContext;
      audioContext = null;
      ctxToClose.close().catch(() => {});
    }
  };

  return {
    startMicrophone,
    enqueuePcmChunk,
    clearPlayback,
    setMuted,
    getAudioMetrics,
    dispose,
  };
};
