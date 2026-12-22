const { verifyEditToken } = require('../utils/editToken');
const { logSecurityEvent } = require('../utils/securityLogger');
const Twin = require('../models/Twin');
const User = require('../models/User');

const sendUnauthorized = (res, message, extras = {}) =>
  res.status(401).json({
    success: false,
    message,
    error: extras.error || message,
    ...(extras.code ? { code: extras.code } : {}),
  });

const extractEditToken = (req) => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const match = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim());
    if (match && match[1]) {
      return match[1];
    }
  }

  const headerEditToken = req.headers['x-edit-token'];
  if (typeof headerEditToken === 'string' && headerEditToken.trim()) {
    return headerEditToken.trim();
  }

  return null;
};

const requireEditToken = async (req, res, next) => {
  const token = extractEditToken(req);
  if (!token) {
    logSecurityEvent({
      event: 'edit_token_denied',
      code: 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      slug: req.params?.slug,
      reason: 'missing_edit_token',
    });
    return sendUnauthorized(res, 'Edit authorization token is required.');
  }

  try {
    const decoded = verifyEditToken(token);
    const twin = await Twin.findByPk(decoded.twinId, {
      attributes: ['id', 'userId', 'publicSlug'],
    });

    if (twin && twin.userId) {
      const owner = await User.findByPk(twin.userId, {
        attributes: ['id', 'tokenVersion'],
      });
      if (
        !owner ||
        decoded.ownerTokenVersion === undefined ||
        Number(decoded.ownerTokenVersion) !== Number(owner.tokenVersion ?? 0)
      ) {
        logSecurityEvent({
          event: 'edit_token_revoked',
          code: 'SESSION_REVOKED',
          ip: req.ip,
          method: req.method,
          path: req.originalUrl,
          slug: twin.publicSlug,
          reason: 'edit_token_version_mismatch',
        });
        return sendUnauthorized(res, 'Edit session expired. Please sign in again.', {
          code: 'SESSION_REVOKED',
          error: 'Edit session expired.',
        });
      }
    } else if (twin && !twin.userId && decoded.ownerTokenVersion !== undefined) {
      logSecurityEvent({
        event: 'edit_token_denied',
        code: 'UNAUTHORIZED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        slug: twin.publicSlug,
        reason: 'edit_token_scope_mismatch',
      });
      return sendUnauthorized(res, 'Invalid or expired edit token.');
    }

    req.editAuth = decoded;
    return next();
  } catch (err) {
    if (err?.message && err.message.includes('JWT_SECRET')) {
      return next(err);
    }
    if (err?.name && err.name.startsWith('Sequelize')) {
      return next(err);
    }
    logSecurityEvent({
      event: 'edit_token_denied',
      code: 'UNAUTHORIZED',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      slug: req.params?.slug,
      reason: 'invalid_or_expired_edit_token',
    });
    return sendUnauthorized(res, 'Invalid or expired edit token.');
  }
};

module.exports = {
  requireEditToken,
};
