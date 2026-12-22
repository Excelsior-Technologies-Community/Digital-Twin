const { AUTH_COOKIE_NAME, verifyUserAuthToken } = require('../utils/userAuthToken');
const { logSecurityEvent } = require('../utils/securityLogger');
const User = require('../models/User');

const extractAuthToken = (req) => {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') {
    return null;
  }

  const match = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim());
  return match && match[1] ? match[1] : null;
};

const sendUnauthorized = (res, message, extras = {}) =>
  res.status(401).json({
    success: false,
    message,
    error: extras.error || message,
    ...(extras.code ? { code: extras.code } : {}),
  });

const requireAuthUser = async (req, res, next) => {
  const token = extractAuthToken(req);
  if (!token) {
    logSecurityEvent({
      event: 'auth_denied',
      code: 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'missing_auth_token',
    });
    return sendUnauthorized(res, 'Authentication token is required.');
  }

  try {
    const decoded = verifyUserAuthToken(token);
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['passwordHash'] },
    });

    if (!user) {
      logSecurityEvent({
        event: 'auth_denied',
        code: 'UNAUTHORIZED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'account_not_found',
      });
      return sendUnauthorized(res, 'Account no longer exists. Please sign in again.');
    }

    if (user.isVerified !== true) {
      logSecurityEvent({
        event: 'auth_denied',
        code: 'UNAUTHORIZED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'email_unverified',
      });
      return sendUnauthorized(res, 'Please verify your email address before continuing.');
    }

    if (Number(decoded.tv ?? 0) !== Number(user.tokenVersion ?? 0)) {
      logSecurityEvent({
        event: 'auth_session_revoked',
        code: 'SESSION_REVOKED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'token_version_mismatch',
      });
      return sendUnauthorized(res, 'Session expired. Please sign in again.', {
        code: 'SESSION_REVOKED',
        error: 'Session expired.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err?.message && err.message.includes('JWT_SECRET')) {
      return next(err);
    }
    if (err?.name && err.name.startsWith('Sequelize')) {
      return next(err);
    }
    logSecurityEvent({
      event: 'auth_denied',
      code: 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'invalid_or_expired_token',
    });
    return sendUnauthorized(res, 'Invalid or expired authentication token.');
  }
};

const optionalAuthUser = async (req, res, next) => {
  req.user = null;

  const token = extractAuthToken(req);
  if (!token) {
    return next();
  }

  try {
    const decoded = verifyUserAuthToken(token);
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['passwordHash'] },
    });

    if (
      user &&
      user.isVerified === true &&
      Number(decoded.tv ?? 0) === Number(user.tokenVersion ?? 0)
    ) {
      req.user = user;
    }
  } catch {
    req.user = null;
  }

  return next();
};

module.exports = {
  requireAuthUser,
  optionalAuthUser,
};
