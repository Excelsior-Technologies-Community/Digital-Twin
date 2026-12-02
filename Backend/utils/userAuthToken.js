const crypto = require('crypto');
const jwt = require('jsonwebtoken');

let hasWarnedDevSecret = false;
let cachedDevSecret = null;

const getJwtSecret = () => {
  const configured = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  if (configured) {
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

const signUserAuthToken = (user) => {
  if (!user || !user.id || !user.email) {
    throw new Error('User id and email are required to sign an authentication token.');
  }

  const expiresIn =
    typeof process.env.JWT_EXPIRES_IN === 'string' && process.env.JWT_EXPIRES_IN.trim()
      ? process.env.JWT_EXPIRES_IN.trim()
      : '7d';

  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      name: user.name || '',
      scope: 'user:auth',
    },
    getJwtSecret(),
    {
      expiresIn,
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
  signUserAuthToken,
  verifyUserAuthToken,
};
