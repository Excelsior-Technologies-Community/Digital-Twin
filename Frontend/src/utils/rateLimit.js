const parsePositiveSeconds = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return Math.max(1, Math.ceil(num));
};

const readHeaderValue = (headers, headerName) => {
  if (!headers) {
    return null;
  }
  if (typeof headers.get === 'function') {
    const val = headers.get(headerName);
    if (val !== undefined && val !== null) {
      return val;
    }
  }
  const lowerTarget = headerName.toLowerCase();
  if (typeof headers === 'object') {
    for (const [key, val] of Object.entries(headers)) {
      if (String(key).toLowerCase() === lowerTarget && val !== undefined && val !== null) {
        return val;
      }
    }
  }
  return null;
};

const parseRetryAfterHeader = (rawValue) => {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }
  const text = String(Array.isArray(rawValue) ? rawValue[0] : rawValue).trim();
  if (!text) {
    return null;
  }

  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return parsePositiveSeconds(text);
  }

  const targetMs = Date.parse(text);
  if (Number.isFinite(targetMs)) {
    const deltaSeconds = (targetMs - Date.now()) / 1000;
    if (deltaSeconds > 0) {
      return Math.max(1, Math.ceil(deltaSeconds));
    }
  }

  return null;
};

const parseDraft7RateLimitSeconds = (rawValue) => {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }
  const text = String(Array.isArray(rawValue) ? rawValue[0] : rawValue);
  const tMatch = /\bt=(\d+)\b/i.exec(text);
  if (tMatch && tMatch[1]) {
    return parsePositiveSeconds(tMatch[1]);
  }
  const resetMatch = /\breset=(\d+)\b/i.exec(text);
  if (resetMatch && resetMatch[1]) {
    return parsePositiveSeconds(resetMatch[1]);
  }
  return null;
};

export const isRateLimitError = (error) => error?.response?.status === 429;

export const extractRetryAfterSeconds = (error) => {
  const bodySeconds = parsePositiveSeconds(error?.response?.data?.retryAfterSeconds);

  if (error?.response?.status !== 429) {
    return bodySeconds;
  }

  const normalizedSeconds = parsePositiveSeconds(error?.retryAfterSeconds);
  if (normalizedSeconds !== null) {
    return normalizedSeconds;
  }

  if (bodySeconds !== null) {
    return bodySeconds;
  }

  const headers = error?.response?.headers;
  const retryAfterSeconds = parseRetryAfterHeader(readHeaderValue(headers, 'retry-after'));
  if (retryAfterSeconds !== null) {
    return retryAfterSeconds;
  }

  return parseDraft7RateLimitSeconds(readHeaderValue(headers, 'ratelimit'));
};

export const formatCooldownTime = (seconds) => {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (safe < 60) {
    return `${safe}s`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

export const getRateLimitMessage = (error, actionLabel = 'try again') => {
  const seconds = extractRetryAfterSeconds(error);
  if (seconds !== null) {
    return `Too many requests. Please wait ${formatCooldownTime(seconds)} before you ${actionLabel}.`;
  }

  const backendMessage = error?.response?.data?.error || error?.response?.data?.message;
  const trimmed = typeof backendMessage === 'string' ? backendMessage.trim() : '';
  return trimmed || `Too many requests right now. Please wait a moment before you ${actionLabel}.`;
};
