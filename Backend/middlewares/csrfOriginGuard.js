const { AUTH_COOKIE_NAME } = require('../utils/userAuthToken');
const { logSecurityEvent } = require('../utils/securityLogger');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const extractOriginFromReferer = (referer) => {
  if (typeof referer !== 'string' || !referer.trim()) {
    return null;
  }
  try {
    return new URL(referer.trim()).origin;
  } catch {
    return null;
  }
};

const createCsrfOriginGuard = (allowedOrigins) => {
  const allowSet = new Set(
    Array.isArray(allowedOrigins)
      ? allowedOrigins
          .map((origin) => String(origin || '').trim().replace(/\/+$/, ''))
          .filter(Boolean)
      : []
  );

  return (req, res, next) => {
    const method = String(req.method || 'GET').toUpperCase();
    if (SAFE_METHODS.has(method)) {
      return next();
    }

    const authCookie = req.cookies?.[AUTH_COOKIE_NAME];
    if (!authCookie) {
      return next();
    }

    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const candidateOrigin = rawOrigin
      ? rawOrigin.replace(/\/+$/, '')
      : extractOriginFromReferer(req.headers.referer);

    if (!candidateOrigin || !allowSet.has(candidateOrigin)) {
      logSecurityEvent({
        event: 'csrf_blocked',
        code: 'CSRF_ORIGIN_BLOCKED',
        ip: req.ip,
        method,
        path: req.originalUrl,
        reason: candidateOrigin ? 'disallowed_origin' : 'missing_origin',
      });
      return res.status(403).json({
        success: false,
        code: 'CSRF_ORIGIN_BLOCKED',
        message: 'Cross-site request blocked.',
        error: 'Cross-site request blocked.',
      });
    }

    return next();
  };
};

module.exports = {
  createCsrfOriginGuard,
};
