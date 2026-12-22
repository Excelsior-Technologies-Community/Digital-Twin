const stripControlChars = (value, maxLength = 120) => {
  const input = typeof value === 'string' ? value : String(value ?? '');
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += input[i];
    }
  }
  return cleaned.trim().slice(0, maxLength);
};

const sanitizePathForLog = (rawPath) => {
  const input = typeof rawPath === 'string' ? rawPath : '';
  const withoutQuery = input.split('?')[0].split('#')[0];
  return stripControlChars(withoutQuery, 160) || 'unknown';
};

const ALLOWED_SEVERITIES = new Set(['info', 'warn', 'error']);

const logSecurityEvent = ({
  event,
  severity = 'warn',
  code,
  ip,
  method,
  path,
  userId,
  slug,
  reason,
} = {}) => {
  const normalizedSeverity = ALLOWED_SEVERITIES.has(String(severity || '').toLowerCase())
    ? String(severity).toLowerCase()
    : 'warn';

  const entry = {
    timestamp: new Date().toISOString(),
    event: stripControlChars(event || 'security_event', 64),
    severity: normalizedSeverity,
    code: stripControlChars(code || 'SECURITY_EVENT', 64),
    ip: stripControlChars(ip || 'unknown', 64),
  };

  if (method) {
    entry.method = stripControlChars(String(method).toUpperCase(), 16);
  }
  if (path) {
    entry.path = sanitizePathForLog(path);
  }
  if (userId !== undefined && userId !== null && Number.isFinite(Number(userId))) {
    entry.userId = Number(userId);
  }
  if (slug) {
    entry.slug = stripControlChars(slug, 120);
  }
  if (reason) {
    entry.reason = stripControlChars(reason, 160);
  }

  console.warn('[Security]', JSON.stringify(entry));
};

module.exports = {
  logSecurityEvent,
};
