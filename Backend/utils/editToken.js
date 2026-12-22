const crypto = require('crypto');
const jwt = require('jsonwebtoken');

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

const signEditToken = ({ twinId, resumeId, publicSlug, ownerTokenVersion }) => {
  if (!twinId || !publicSlug) {
    throw new Error('twinId and publicSlug are required to sign an edit token.');
  }

  const payload = {
    twinId,
    resumeId,
    publicSlug,
    scope: 'twin:edit',
  };

  if (ownerTokenVersion !== undefined && ownerTokenVersion !== null) {
    payload.otv = Number(ownerTokenVersion);
  }

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: '7d',
    algorithm: 'HS256',
  });
};

const verifyEditToken = (token) => {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });

  if (
    !decoded ||
    typeof decoded !== 'object' ||
    decoded.scope !== 'twin:edit' ||
    !decoded.twinId ||
    !decoded.publicSlug
  ) {
    throw new Error('Invalid edit token claims.');
  }

  if (decoded.otv !== undefined && decoded.otv !== null) {
    const parsedOtv = Number(decoded.otv);
    if (!Number.isFinite(parsedOtv)) {
      throw new Error('Invalid edit token version claim.');
    }
    decoded.ownerTokenVersion = parsedOtv;
  }

  return decoded;
};

module.exports = {
  signEditToken,
  verifyEditToken,
};
