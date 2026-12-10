const { rateLimit } = require('express-rate-limit');

const resolveRetryAfterSeconds = (req, res, windowMs) => {
  const headerValue = Number.parseInt(String(res.getHeader('Retry-After') || ''), 10);
  if (Number.isFinite(headerValue) && headerValue > 0) {
    return headerValue;
  }

  const resetTime = req?.rateLimit?.resetTime;
  if (resetTime instanceof Date) {
    const remainingMs = resetTime.getTime() - Date.now();
    if (Number.isFinite(remainingMs) && remainingMs > 0) {
      return Math.max(1, Math.ceil(remainingMs / 1000));
    }
  }

  const parsedWindowMs = Number(windowMs);
  if (Number.isFinite(parsedWindowMs) && parsedWindowMs > 0) {
    return Math.max(1, Math.ceil(parsedWindowMs / 1000));
  }

  return 1;
};

const buildLimiter = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, _next, options) => {
      const retryAfterSeconds = resolveRetryAfterSeconds(req, res, options.windowMs);
      if (!res.getHeader('Retry-After')) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
      }
      return res.status(options.statusCode || 429).json({
        success: false,
        message,
        error: message,
        retryAfterSeconds,
      });
    },
  });

const createTwinLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  message:
    'Too many resume uploads from this IP. Please wait a few minutes before creating another Digital Twin.',
});

const chatTwinLimiter = buildLimiter({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  message: 'Too many chat messages sent too quickly. Please pause briefly and try again.',
});

const standardReadLimiter = buildLimiter({
  windowMs: 60 * 1000,
  limit: 120,
  message: 'Too many requests. Please slow down and try again shortly.',
});

const updateTwinLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Too many profile update requests. Please wait a few minutes and try again.',
});

const authOtpLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  message:
    'Too many verification code requests from this IP. Please wait a few minutes and try again.',
});

const authVerifyLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many verification attempts. Please wait a few minutes and try again.',
});

const authLoginLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  message: 'Too many sign-in attempts from this IP. Please wait a few minutes and try again.',
});

module.exports = {
  createTwinLimiter,
  chatTwinLimiter,
  standardReadLimiter,
  updateTwinLimiter,
  authOtpLimiter,
  authVerifyLimiter,
  authLoginLimiter,
};
