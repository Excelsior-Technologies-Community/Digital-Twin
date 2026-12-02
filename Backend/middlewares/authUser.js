const { verifyUserAuthToken } = require('../utils/userAuthToken');
const User = require('../models/User');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') {
    return null;
  }

  const match = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim());
  return match && match[1] ? match[1] : null;
};

const sendUnauthorized = (res, message) =>
  res.status(401).json({
    success: false,
    message,
    error: message,
  });

const requireAuthUser = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return sendUnauthorized(res, 'Authentication token is required.');
  }

  try {
    const decoded = verifyUserAuthToken(token);
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['passwordHash'] },
    });

    if (!user) {
      return sendUnauthorized(res, 'Account no longer exists. Please sign in again.');
    }

    if (user.isVerified !== true) {
      return sendUnauthorized(res, 'Please verify your email address before continuing.');
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.message === 'JWT_SECRET environment variable is required in production.') {
      return next(err);
    }
    if (err?.name && err.name.startsWith('Sequelize')) {
      return next(err);
    }
    return sendUnauthorized(res, 'Invalid or expired authentication token.');
  }
};

const optionalAuthUser = async (req, res, next) => {
  req.user = null;

  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    const decoded = verifyUserAuthToken(token);
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['passwordHash'] },
    });

    if (user && user.isVerified === true) {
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
