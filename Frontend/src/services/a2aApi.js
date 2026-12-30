import api from './api';

const A2A_VERSION_HEADER = '0.3.0';

export const resolveA2ABasePath = () => {
  const raw = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  if (!raw || raw.startsWith('/')) {
    return '';
  }
  if (typeof window === 'undefined' || !window.location?.origin) {
    return raw.replace(/\/api\/?$/i, '').replace(/\/+$/, '');
  }
  try {
    const parsed = new URL(raw, window.location.origin);
    if (parsed.origin === window.location.origin) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
};

export const resolveA2APublicBaseUrl = () => {
  const basePath = resolveA2ABasePath();
  if (basePath) {
    return basePath;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
};

const normalizeForCanonicalJson = (value) => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (typeof value.toJSON === 'function') {
    return normalizeForCanonicalJson(value.toJSON());
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : normalizeForCanonicalJson(item)
    );
  }
  const sorted = {};
  const keys = Object.keys(value).sort();
  for (const key of keys) {
    if (value[key] === undefined) {
      continue;
    }
    sorted[key] = normalizeForCanonicalJson(value[key]);
  }
  return sorted;
};

export const canonicalizeJson = (value) =>
  JSON.stringify(normalizeForCanonicalJson(value));

const base64UrlDecodeToBytes = (input) => {
  const normalized = String(input || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const bytesToBase64Url = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const utf8ToBytes = (text) => new TextEncoder().encode(text);

const bytesToUtf8 = (bytes) => new TextDecoder().decode(bytes);

const readJsonSafely = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const extractRpcOrHttpErrorMessage = (httpStatus, payload, fallback) => {
  if (payload?.error?.message) {
    return String(payload.error.message);
  }
  if (payload?.message) {
    return String(payload.message);
  }
  if (typeof payload?.error === 'string' && payload.error.trim()) {
    return payload.error.trim();
  }
  if (httpStatus === 429) {
    return 'Rate limit exceeded for A2A requests. Please wait a moment and try again.';
  }
  return fallback;
};

const buildRequestId = (prefix = 'a2a') => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}`;
};

export const fetchTwinAgentCard = async (slug, signal) => {
  const base = resolveA2ABasePath();
  const url = `${base}/a2a/${encodeURIComponent(slug)}/.well-known/agent-card.json`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  const payload = await readJsonSafely(response);
  if (!response.ok || !payload) {
    const message = extractRpcOrHttpErrorMessage(
      response.status,
      payload,
      'Failed to load Agent Card.'
    );
    const err = new Error(message);
    err.status = response.status;
    err.code = payload?.code || null;
    throw err;
  }
  return payload;
};

export const fetchJwks = async (signal) => {
  const base = resolveA2ABasePath();
  const url = `${base}/.well-known/jwks.json`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  const payload = await readJsonSafely(response);
  if (!response.ok || !payload || !Array.isArray(payload.keys)) {
    const message = extractRpcOrHttpErrorMessage(
      response.status,
      payload,
      'Failed to load public JWKS.'
    );
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return payload;
};

export const verifyAgentCardInBrowser = async (signedCard, jwks) => {
  if (
    typeof window === 'undefined' ||
    !window.crypto ||
    !window.crypto.subtle
  ) {
    return {
      verified: false,
      unavailable: true,
      kid: null,
      alg: null,
      typ: null,
      reason: 'Web Crypto requires localhost or HTTPS',
    };
  }

  try {
    if (!signedCard || typeof signedCard !== 'object' || Array.isArray(signedCard)) {
      return {
        verified: false,
        kid: null,
        alg: null,
        typ: null,
        reason: 'Signed Agent Card payload is invalid.',
      };
    }

    const sigEntry = Array.isArray(signedCard.signatures)
      ? signedCard.signatures[0]
      : null;

    if (
      !sigEntry ||
      typeof sigEntry.protected !== 'string' ||
      typeof sigEntry.signature !== 'string'
    ) {
      return {
        verified: false,
        kid: null,
        alg: null,
        typ: null,
        reason: 'Agent Card does not contain a detached JWS signature.',
      };
    }

    const headerBytes = base64UrlDecodeToBytes(sigEntry.protected);
    const header = JSON.parse(bytesToUtf8(headerBytes));
    const kid = header?.kid || null;
    const alg = header?.alg || null;
    const typ = header?.typ || null;

    if (alg !== 'ES256') {
      return {
        verified: false,
        kid,
        alg,
        typ,
        reason: `Unsupported signing algorithm: ${alg || 'unknown'}.`,
      };
    }

    const keys = Array.isArray(jwks?.keys) ? jwks.keys : [];
    if (kid) {
      const matchedByKid = keys.find((item) => item && item.kid === kid);
      if (!matchedByKid) {
        return {
          verified: false,
          kidMismatch: true,
          kid,
          alg,
          typ,
          reason: 'Signing key rotated on server; refresh JWKS to verify.',
        };
      }
      const cleanCard = { ...signedCard };
      delete cleanCard.signatures;
      const payloadB64 = bytesToBase64Url(utf8ToBytes(canonicalizeJson(cleanCard)));
      const signingInputBytes = utf8ToBytes(`${sigEntry.protected}.${payloadB64}`);
      const signatureBytes = base64UrlDecodeToBytes(sigEntry.signature);
      const cryptoKey = await window.crypto.subtle.importKey(
        'jwk',
        matchedByKid,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify']
      );
      const verified = await window.crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        cryptoKey,
        signatureBytes,
        signingInputBytes
      );
      return {
        verified,
        kid: kid || matchedByKid.kid || null,
        alg,
        typ,
        reason: verified ? null : 'Signature verification failed against JWKS public key.',
      };
    }

    const matchedJwk = keys[0];

    if (!matchedJwk) {
      return {
        verified: false,
        kid,
        alg,
        typ,
        reason: 'No matching public key found in JWKS.',
      };
    }

    const cleanCard = { ...signedCard };
    delete cleanCard.signatures;

    const payloadB64 = bytesToBase64Url(utf8ToBytes(canonicalizeJson(cleanCard)));
    const signingInputBytes = utf8ToBytes(`${sigEntry.protected}.${payloadB64}`);
    const signatureBytes = base64UrlDecodeToBytes(sigEntry.signature);

    const cryptoKey = await window.crypto.subtle.importKey(
      'jwk',
      matchedJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const verified = await window.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      signatureBytes,
      signingInputBytes
    );

    return {
      verified,
      kid: kid || matchedJwk.kid || null,
      alg,
      typ,
      reason: verified ? null : 'Signature verification failed against JWKS public key.',
    };
  } catch (err) {
    return {
      verified: false,
      kid: null,
      alg: null,
      typ: null,
      reason: err?.message || 'Unexpected verification error.',
    };
  }
};

export const verifyAgentCardWithJwksRefresh = async (signedCard, initialJwks, signal) => {
  const initialVerification = await verifyAgentCardInBrowser(signedCard, initialJwks);
  if (!initialVerification.kidMismatch) {
    return {
      verification: initialVerification,
      jwks: initialJwks,
      retriedJwks: false,
    };
  }
  const freshJwks = await fetchJwks(signal);
  const retriedVerification = await verifyAgentCardInBrowser(signedCard, freshJwks);
  return {
    verification: retriedVerification,
    jwks: freshJwks,
    retriedJwks: true,
  };
};

export const sendA2ARpc = async (slug, method, params, signal) => {
  const base = resolveA2ABasePath();
  const url = `${base}/a2a/${encodeURIComponent(slug)}`;
  const rpcRequest = {
    jsonrpc: '2.0',
    id: buildRequestId('rpc'),
    method,
    params,
  };
  const startedAt = performance.now();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'A2A-Version': A2A_VERSION_HEADER,
    },
    body: JSON.stringify(rpcRequest),
    signal,
  });
  const rpcResponse = await readJsonSafely(response);
  const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));

  if (!response.ok || rpcResponse?.error) {
    const message = extractRpcOrHttpErrorMessage(
      response.status,
      rpcResponse,
      `A2A ${method} request failed.`
    );
    const err = new Error(message);
    err.status = response.status;
    err.rpcCode = rpcResponse?.error?.code ?? null;
    err.rpcRequest = rpcRequest;
    err.rpcResponse = rpcResponse;
    err.latencyMs = latencyMs;
    throw err;
  }

  return {
    rpcRequest,
    rpcResponse,
    latencyMs,
    httpStatus: response.status,
  };
};

const parseSseBlock = (rawBlock) => {
  const lines = rawBlock.split(/\r?\n/);
  const dataLines = [];
  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) {
    return null;
  }
  const joined = dataLines.join('\n').trim();
  if (!joined) {
    return null;
  }
  try {
    return JSON.parse(joined);
  } catch {
    return null;
  }
};

export const streamA2AMessage = async (slug, params, { onFrame, signal } = {}) => {
  const base = resolveA2ABasePath();
  const url = `${base}/a2a/${encodeURIComponent(slug)}`;
  const rpcRequest = {
    jsonrpc: '2.0',
    id: buildRequestId('sse'),
    method: 'message/stream',
    params,
  };

  const startedAt = performance.now();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'A2A-Version': A2A_VERSION_HEADER,
    },
    body: JSON.stringify(rpcRequest),
    signal,
  });

  const contentType = String(response.headers.get('content-type') || '').toLowerCase();

  if (!response.ok || contentType.includes('application/json')) {
    const payload = await readJsonSafely(response);
    const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));
    const message = extractRpcOrHttpErrorMessage(
      response.status,
      payload,
      'Streaming request failed.'
    );
    const err = new Error(message);
    err.status = response.status;
    err.rpcCode = payload?.error?.code ?? null;
    err.rpcRequest = rpcRequest;
    err.rpcResponse = payload;
    err.latencyMs = latencyMs;
    throw err;
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    throw new Error('Browser streaming is unavailable for this response.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const frames = [];
  const artifacts = [];
  let finalTaskId = null;
  let finalState = null;

  const consumeBlock = (block) => {
    const parsed = parseSseBlock(block);
    if (!parsed) return;
    frames.push(parsed);
    const result = parsed.result;
    if (result?.taskId) {
      finalTaskId = result.taskId;
    }
    if (result?.kind === 'status-update' && result?.status?.state) {
      finalState = result.status.state;
    }
    if (result?.kind === 'artifact-update' && result?.artifact) {
      artifacts.push(result.artifact);
    }
    if (typeof onFrame === 'function') {
      onFrame(parsed, {
        index: frames.length - 1,
        elapsedMs: Math.max(0, Math.round(performance.now() - startedAt)),
      });
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        const trimmed = block.trim();
        if (trimmed) {
          consumeBlock(trimmed);
        }
      }
    }
    if (buffer.trim()) {
      consumeBlock(buffer.trim());
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {}
  }

  const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));

  return {
    rpcRequest,
    frames,
    finalTaskId,
    finalState,
    artifacts,
    latencyMs,
  };
};

export const fetchOwnerA2ATasks = async (slug, editToken, signal) => {
  const config = {};
  if (signal) {
    config.signal = signal;
  }
  if (typeof editToken === 'string' && editToken.trim()) {
    config.headers = { 'x-edit-token': editToken.trim() };
  }
  const response = await api.get(
    `/twins/${encodeURIComponent(slug)}/a2a-tasks`,
    config
  );
  return Array.isArray(response.data?.tasks) ? response.data.tasks : [];
};
