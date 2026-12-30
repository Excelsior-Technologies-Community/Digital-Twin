const { rateLimit } = require('express-rate-limit');
const { logSecurityEvent } = require('../utils/securityLogger');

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

const buildLimiter = ({ windowMs, limit, message, errorMessage = message, keyGenerator, code }) => {
  const options = {
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, _next, limiterOptions) => {
      const retryAfterSeconds = resolveRetryAfterSeconds(req, res, limiterOptions.windowMs);
      if (!res.getHeader('Retry-After')) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
      }
      logSecurityEvent({
        event: 'rate_limit_exceeded',
        code: code || 'RATE_LIMIT_EXCEEDED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        slug: req.params?.slug ? String(req.params.slug).trim().toLowerCase() : undefined,
        reason: 'limit_exceeded',
      });
      const body = {
        success: false,
        message,
        error: errorMessage,
        retryAfterSeconds,
      };
      if (code) {
        body.code = code;
      }
      return res.status(limiterOptions.statusCode || 429).json(body);
    },
  };

  if (typeof keyGenerator === 'function') {
    options.keyGenerator = keyGenerator;
  }

  return rateLimit(options);
};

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

const chatSlugDailyLimiter = buildLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 120,
  code: 'SLUG_CHAT_LIMIT_REACHED',
  keyGenerator: (req) => String(req.params.slug || '').trim().toLowerCase(),
  message:
    'This Digital Twin has reached its daily public chat limit. Please try again tomorrow.',
  errorMessage: 'Daily public chat limit reached for this twin.',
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

const mcpRequestLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, _next, limiterOptions) => {
    const retryAfterSeconds = resolveRetryAfterSeconds(req, res, limiterOptions.windowMs);
    if (!res.getHeader('Retry-After')) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
    }
    logSecurityEvent({
      event: 'rate_limit_exceeded',
      code: 'MCP_RATE_LIMIT_EXCEEDED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'limit_exceeded',
    });
    return res.status(limiterOptions.statusCode || 429).json({
      jsonrpc: '2.0',
      error: {
        code: -32029,
        message: 'Too many MCP requests. Please retry shortly.',
      },
      id: null,
    });
  },
});

const a2aDiscoveryLimiter = buildLimiter({
  windowMs: 60 * 1000,
  limit: 120,
  code: 'A2A_RATE_LIMIT_EXCEEDED',
  message: 'Too many A2A discovery requests. Please retry shortly.',
});

const a2aRpcLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, _next, limiterOptions) => {
    const retryAfterSeconds = resolveRetryAfterSeconds(req, res, limiterOptions.windowMs);
    if (!res.getHeader('Retry-After')) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
    }
    logSecurityEvent({
      event: 'rate_limit_exceeded',
      code: 'A2A_RPC_RATE_LIMIT_EXCEEDED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      slug: req.params?.slug ? String(req.params.slug).trim().toLowerCase() : undefined,
      reason: 'limit_exceeded',
    });
    const rpcId =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body) && req.body.id !== undefined
        ? req.body.id
        : null;
    return res.status(limiterOptions.statusCode || 429).json({
      jsonrpc: '2.0',
      error: {
        code: -32029,
        message: 'Too many A2A RPC requests. Please retry shortly.',
        data: { retryAfterSeconds },
      },
      id: rpcId,
    });
  },
});

module.exports = {
  createTwinLimiter,
  chatTwinLimiter,
  chatSlugDailyLimiter,
  standardReadLimiter,
  updateTwinLimiter,
  authOtpLimiter,
  authVerifyLimiter,
  authLoginLimiter,
  mcpRequestLimiter,
  a2aDiscoveryLimiter,
  a2aRpcLimiter,
};
