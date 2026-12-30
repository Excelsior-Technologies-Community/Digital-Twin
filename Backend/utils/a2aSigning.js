const crypto = require('crypto');

let cachedSigningState = null;

const normalizeForCanonicalJson = (value) => {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value !== 'object') {
    return value;
  }

  if (typeof value.toJSON === 'function') {
    return normalizeForCanonicalJson(value.toJSON());
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : normalizeForCanonicalJson(item)
    );
  }

  const sorted = {};
  const keys = Object.keys(value).sort();
  for (const key of keys) {
    if (value[key] === undefined) {
      continue;
    }
    sorted[key] = normalizeForCanonicalJson(value[key]);
  }
  return sorted;
};

const canonicalizeJson = (value) => JSON.stringify(normalizeForCanonicalJson(value));

const toBase64Url = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64url');
};

const computeKeyId = (publicJwk) => {
  const configuredKid =
    typeof process.env.A2A_SIGNING_KEY_ID === 'string'
      ? process.env.A2A_SIGNING_KEY_ID.trim()
      : '';
  if (configuredKid) {
    return configuredKid;
  }

  const thumbprintInput = JSON.stringify({
    crv: publicJwk.crv,
    kty: publicJwk.kty,
    x: publicJwk.x,
    y: publicJwk.y,
  });
  const digest = crypto.createHash('sha256').update(thumbprintInput, 'utf8').digest('hex');
  return `dt-a2a-${digest.slice(0, 12)}`;
};

const isEphemeralSigningKey = () => {
  const rawPrivateKey =
    typeof process.env.A2A_SIGNING_PRIVATE_KEY === 'string'
      ? process.env.A2A_SIGNING_PRIVATE_KEY.trim()
      : '';
  return !rawPrivateKey;
};

const getSigningState = () => {
  if (cachedSigningState) {
    return cachedSigningState;
  }

  const rawPrivateKey =
    typeof process.env.A2A_SIGNING_PRIVATE_KEY === 'string'
      ? process.env.A2A_SIGNING_PRIVATE_KEY.trim()
      : '';

  let privateKey;
  let publicKey;

  if (rawPrivateKey) {
    const normalizedPem = rawPrivateKey.replace(/\\n/g, '\n');
    privateKey = crypto.createPrivateKey(normalizedPem);
    publicKey = crypto.createPublicKey(privateKey);
  } else {
    const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    privateKey = pair.privateKey;
    publicKey = pair.publicKey;
  }

  const exportedJwk = publicKey.export({ format: 'jwk' });
  const kid = computeKeyId(exportedJwk);
  const publicJwk = {
    kty: 'EC',
    crv: 'P-256',
    x: exportedJwk.x,
    y: exportedJwk.y,
    alg: 'ES256',
    use: 'sig',
    kid,
  };

  cachedSigningState = {
    privateKey,
    publicKey,
    publicJwk,
    kid,
  };

  return cachedSigningState;
};

const getPublicJwks = () => {
  const { publicJwk } = getSigningState();
  return {
    keys: [{ ...publicJwk }],
  };
};

const signAgentCard = (unsignedCard) => {
  if (!unsignedCard || typeof unsignedCard !== 'object' || Array.isArray(unsignedCard)) {
    throw new Error('unsignedCard must be a plain object.');
  }

  const { privateKey, kid } = getSigningState();
  const cleanCard = { ...unsignedCard };
  delete cleanCard.signatures;

  const protectedHeader = {
    alg: 'ES256',
    kid,
    typ: 'a2a-agent-card+json',
  };

  const protectedB64 = toBase64Url(JSON.stringify(protectedHeader));
  const payloadB64 = toBase64Url(canonicalizeJson(cleanCard));
  const signingInput = `${protectedB64}.${payloadB64}`;

  const signature = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });

  return {
    ...cleanCard,
    signatures: [
      {
        protected: protectedB64,
        signature: toBase64Url(signature),
      },
    ],
  };
};

const verifyAgentCardSignature = (signedCard) => {
  try {
    if (!signedCard || typeof signedCard !== 'object' || Array.isArray(signedCard)) {
      return false;
    }

    const sigEntry = Array.isArray(signedCard.signatures) ? signedCard.signatures[0] : null;
    if (
      !sigEntry ||
      typeof sigEntry.protected !== 'string' ||
      typeof sigEntry.signature !== 'string'
    ) {
      return false;
    }

    const headerJson = Buffer.from(sigEntry.protected, 'base64url').toString('utf8');
    const header = JSON.parse(headerJson);
    if (!header || header.alg !== 'ES256') {
      return false;
    }

    const { publicKey, kid } = getSigningState();
    if (header.kid && header.kid !== kid) {
      return false;
    }

    const cleanCard = { ...signedCard };
    delete cleanCard.signatures;

    const payloadB64 = toBase64Url(canonicalizeJson(cleanCard));
    const signingInput = `${sigEntry.protected}.${payloadB64}`;
    const signatureBuf = Buffer.from(sigEntry.signature, 'base64url');

    return crypto.verify(
      'sha256',
      Buffer.from(signingInput, 'utf8'),
      {
        key: publicKey,
        dsaEncoding: 'ieee-p1363',
      },
      signatureBuf
    );
  } catch {
    return false;
  }
};

module.exports = {
  canonicalizeJson,
  isEphemeralSigningKey,
  getPublicJwks,
  signAgentCard,
  verifyAgentCardSignature,
};
