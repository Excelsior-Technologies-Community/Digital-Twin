import api from './api';

const BASE64_ENCODE_CHUNK_SIZE = 0x8000;

export const fetchTwinVoiceStatus = async (slug, signal) => {
  const config = signal ? { signal } : {};
  const response = await api.get(
    `/twins/${encodeURIComponent(slug)}/voice-status`,
    config
  );
  const data = response?.data || {};
  return {
    enabled: Boolean(data.enabled),
    active: Boolean(data.active),
    maxDurationSeconds:
      typeof data.maxDurationSeconds === 'number' && data.maxDurationSeconds > 0
        ? data.maxDurationSeconds
        : 300,
    voiceName: typeof data.voiceName === 'string' && data.voiceName ? data.voiceName : 'Kore',
  };
};

const toWsOrigin = (originString) => {
  const parsed = new URL(originString);
  const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${parsed.host}`;
};

export const resolveVoiceWsUrl = (slug, visitorName) => {
  const rawBase = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  let wsOrigin = '';

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (!rawBase || rawBase.startsWith('/')) {
      wsOrigin = toWsOrigin(window.location.origin);
    } else {
      try {
        const parsed = new URL(rawBase, window.location.origin);
        wsOrigin =
          parsed.origin === window.location.origin
            ? toWsOrigin(window.location.origin)
            : toWsOrigin(parsed.origin);
      } catch {
        wsOrigin = toWsOrigin(window.location.origin);
      }
    }
  } else if (rawBase) {
    try {
      wsOrigin = toWsOrigin(rawBase);
    } catch {
      wsOrigin = 'ws://localhost:5000';
    }
  } else {
    wsOrigin = 'ws://localhost:5000';
  }

  const url = `${wsOrigin}/ws/voice/${encodeURIComponent(slug || '')}`;
  const cleanVisitor = typeof visitorName === 'string' ? visitorName.trim().slice(0, 80) : '';
  if (!cleanVisitor) {
    return url;
  }
  return `${url}?visitorName=${encodeURIComponent(cleanVisitor)}`;
};

export const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += BASE64_ENCODE_CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + BASE64_ENCODE_CHUNK_SIZE);
    chunks.push(String.fromCharCode.apply(null, slice));
  }
  return btoa(chunks.join(''));
};

export const base64ToInt16Array = (base64) => {
  if (typeof base64 !== 'string' || !base64) {
    return new Int16Array(0);
  }
  const binary = atob(base64);
  const evenLength = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(evenLength);
  for (let i = 0; i < evenLength; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = evenLength / 2;
  const output = new Int16Array(sampleCount);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < sampleCount; i += 1) {
    output[i] = view.getInt16(i * 2, true);
  }
  return output;
};
