const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const AUTH_COOKIE_NAME = 'dt_auth';
const DEFAULT_TOKEN_TTL = '7d';
const DEFAULT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_SAME_SITE = new Set(['lax', 'strict', 'none']);

let hasWarnedDevSecret = false;
let hasWarnedShortSecret = false;
let cachedDevSecret = null;

const getJwtSecret = () => {
  const configured = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  if (configured) {
    if (configured.length < 32) {
      if (process.env.NODE_ENV === 'production') {
        const err = new Error('JWT_SECRET must be at least 32 characters in production.');
        err.statusCode = 500;
        throw err;
      }
      if (!hasWarnedShortSecret) {
        hasWarnedShortSecret = true;
        console.warn('JWT_SECRET is shorter than 32 characters; use a stronger secret outside local development.');
      }
    }
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    const err = new Error('JWT_SECRET environment variable is required in production.');
    err.statusCode = 500;
    throw err;
  }

  if (!hasWarnedDevSecret) {
    hasWarnedDevSecret = true;
    console.warn('JWT_SECRET is not set; using a derived development secret.');
  }

  if (!cachedDevSecret) {
    cachedDevSecret = crypto
      .createHash('sha256')
      .update(process.env.DB_NAME || 'digital-twin-dev-secret')
      .digest('hex');
  }

  return cachedDevSecret;
};

const resolveTokenExpiresIn = () =>
  typeof process.env.JWT_EXPIRES_IN === 'string' && process.env.JWT_EXPIRES_IN.trim()
    ? process.env.JWT_EXPIRES_IN.trim()
    : DEFAULT_TOKEN_TTL;

const parseDurationToMs = (rawDuration) => {
  if (typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0) {
    return rawDuration * 1000;
  }
  const value = String(rawDuration || '').trim();
  const match = /^(\d+)(s|m|h|d)?$/i.exec(value);
  if (!match) {
    return DEFAULT_TOKEN_TTL_MS;
  }
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) {
    return DEFAULT_TOKEN_TTL_MS;
  }
  const unit = (match[2] || 's').toLowerCase();
  const unitMs =
    unit === 'd'
      ? 24 * 60 * 60 * 1000
      : unit === 'h'
        ? 60 * 60 * 1000
        : unit === 'm'
          ? 60 * 1000
          : 1000;
  return amount * unitMs;
};

const resolveCookieSameSite = () => {
  const raw = String(process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
  return ALLOWED_SAME_SITE.has(raw) ? raw : 'lax';
};

const resolveCookieSecure = (sameSite) => {
  if (sameSite === 'none') {
    return true;
  }
  const raw = String(process.env.COOKIE_SECURE || '').trim().toLowerCase();
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim().toLowerCase();
  if (frontendUrl) {
    return frontendUrl.startsWith('https://');
  }
  return process.env.NODE_ENV === 'production';
};

const getAuthCookieOptions = () => {
  const sameSite = resolveCookieSameSite();
  const secure = resolveCookieSecure(sameSite);
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: parseDurationToMs(resolveTokenExpiresIn()),
  };
};

const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
};

const clearAuthCookie = (res) => {
  const { httpOnly, secure, sameSite, path } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly,
    secure,
    sameSite,
    path,
  });
};

const signUserAuthToken = (user) => {
  if (!user || !user.id || !user.email) {
    throw new Error('User id and email are required to sign an authentication token.');
  }

  return jwt.sign(
    {
      sub: String(user.id),
      userId: user.id,
      email: user.email,
      name: user.name || '',
      tv: Number(user.tokenVersion ?? 0),
      scope: 'user:auth',
    },
    getJwtSecret(),
    {
      expiresIn: resolveTokenExpiresIn(),
      algorithm: 'HS256',
    }
  );
};

const verifyUserAuthToken = (token) => {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });

  if (
    !decoded ||
    typeof decoded !== 'object' ||
    decoded.scope !== 'user:auth' ||
    !decoded.userId ||
    !decoded.email
  ) {
    throw new Error('Invalid user authentication token claims.');
  }

  return decoded;
};

module.exports = {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  setAuthCookie,
  clearAuthCookie,
  signUserAuthToken,
  verifyUserAuthToken,
};
