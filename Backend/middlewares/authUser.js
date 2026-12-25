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

const createRequireAuthUser = ({
  defaultCode = null,
  missingMessage = 'Authentication token is required.',
  missingError = null,
  unverifiedMessage = 'Please verify your email address before continuing.',
  invalidMessage = 'Invalid or expired authentication token.',
  invalidError = null,
} = {}) => async (req, res, next) => {
  const token = extractAuthToken(req);
  if (!token) {
    logSecurityEvent({
      event: 'auth_denied',
      code: defaultCode || 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'missing_auth_token',
    });
    return sendUnauthorized(res, missingMessage, {
      ...(defaultCode ? { code: defaultCode } : {}),
      ...(missingError ? { error: missingError } : {}),
    });
  }

  try {
    const decoded = verifyUserAuthToken(token);
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['passwordHash'] },
    });

    if (!user) {
      logSecurityEvent({
        event: 'auth_denied',
        code: defaultCode || 'UNAUTHORIZED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'account_not_found',
      });
      return sendUnauthorized(res, defaultCode ? missingMessage : 'Account no longer exists. Please sign in again.', {
        ...(defaultCode ? { code: defaultCode } : {}),
        ...(missingError ? { error: missingError } : {}),
      });
    }

    if (user.isVerified !== true) {
      logSecurityEvent({
        event: 'auth_denied',
        code: defaultCode || 'UNAUTHORIZED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'email_unverified',
      });
      return sendUnauthorized(res, unverifiedMessage, {
        ...(defaultCode ? { code: defaultCode } : {}),
        ...(missingError ? { error: missingError } : {}),
      });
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
      code: defaultCode || 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'invalid_or_expired_token',
    });
    return sendUnauthorized(res, invalidMessage, {
      ...(defaultCode ? { code: defaultCode } : {}),
      ...(invalidError ? { error: invalidError } : {}),
    });
  }
};

const requireAuthUser = createRequireAuthUser();

const requireTwinUploadAuth = createRequireAuthUser({
  defaultCode: 'AUTH_REQUIRED',
  missingMessage: 'Please sign in to upload and analyze your resume.',
  missingError: 'Authentication required.',
  unverifiedMessage: 'Please verify your email address and sign in to upload your resume.',
  invalidMessage: 'Please sign in to upload and analyze your resume.',
  invalidError: 'Authentication required.',
});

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
  requireTwinUploadAuth,
  optionalAuthUser,
};
