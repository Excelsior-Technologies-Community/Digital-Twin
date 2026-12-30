const Twin = require('../models/Twin');
const twinCache = require('../utils/twinCache');
const { redactContactPiiForPublicChat, stripXmlFenceTags } = require('../utils/chatSafety');
const { signAgentCard } = require('../utils/a2aSigning');

const SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;

class A2ACardError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'A2ACardError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const trimTrailingSlashes = (value) => String(value || '').trim().replace(/\/+$/, '');

const resolveA2AApiBaseUrl = (req) => {
  const configured = trimTrailingSlashes(process.env.A2A_PUBLIC_BASE_URL);
  if (configured) {
    return configured;
  }

  const host = req && typeof req.get === 'function' ? req.get('host') : '';
  if (host) {
    return trimTrailingSlashes(`${req.protocol || 'http'}://${host}`);
  }

  return (
    trimTrailingSlashes(
      process.env.PUBLIC_SITE_URL ||
        process.env.API_PUBLIC_URL ||
        process.env.FRONTEND_URL ||
        'http://localhost:5000'
    ) || 'http://localhost:5000'
  );
};

const resolvePublicSiteBaseUrl = (req) => {
  const configured = trimTrailingSlashes(
    process.env.PUBLIC_SITE_URL || process.env.FRONTEND_URL
  );
  if (configured) {
    return configured;
  }
  return resolveA2AApiBaseUrl(req);
};

const isTwinActiveValue = (twinRecord) =>
  Boolean(twinRecord && twinRecord.isActive !== false && twinRecord.isActive !== 0);

const normalizeSlug = (rawSlug) => {
  if (typeof rawSlug !== 'string') {
    throw new A2ACardError('INVALID_SLUG', 'A valid Digital Twin slug is required.', 400);
  }
  const normalized = rawSlug.trim().toLowerCase();
  if (!normalized || !SLUG_PATTERN.test(normalized)) {
    throw new A2ACardError(
      'INVALID_SLUG',
      'Slug must contain only lowercase letters, numbers, and hyphens (max 120 characters).',
      400
    );
  }
  return normalized;
};

const sanitizeText = (value) => {
  if (value === null || value === undefined) return '';
  return stripXmlFenceTags(redactContactPiiForPublicChat(String(value)))
    .replace(/\s+/g, ' ')
    .trim();
};

const truncateText = (value, maxLength = 260) => {
  const cleaned = sanitizeText(value);
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
};

const parseSkillTags = (rawSkills, maxItems = 12) => {
  let list = [];
  if (Array.isArray(rawSkills)) {
    list = rawSkills;
  } else if (typeof rawSkills === 'string') {
    try {
      const parsed = JSON.parse(rawSkills);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch {
      list = [];
    }
  }

  const seen = new Set();
  const output = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const cleaned = sanitizeText(item);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(cleaned);
    if (output.length >= maxItems) {
      break;
    }
  }
  return output;
};

const buildPlatformAgentCard = async (req) => {
  const apiBaseUrl = resolveA2AApiBaseUrl(req);
  const siteBaseUrl = resolvePublicSiteBaseUrl(req);
  const indexableTwinCount = await Twin.count({
    where: {
      isActive: true,
      isIndexable: true,
    },
  });

  const unsignedCard = {
    protocolVersion: '0.3.0',
    version: '1.0.0',
    name: 'Digital Twin Directory Agent',
    description:
      'Public directory agent for discovering indexable candidate Digital Twin agents and routing agent-to-agent interviews.',
    url: `${apiBaseUrl}/a2a`,
    documentationUrl: `${siteBaseUrl}/how-it-works`,
    provider: {
      organization: 'Digital Twin',
      url: siteBaseUrl,
    },
    preferredTransport: 'JSONRPC',
    defaultInputModes: ['text/plain', 'application/json'],
    defaultOutputModes: ['text/plain', 'application/json'],
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: true,
    },
    skills: [
      {
        id: 'discover-candidates',
        name: 'Discover Candidates',
        description:
          'Search and list publicly indexable candidate Digital Twins by role keywords or verified skills without exposing private contact PII.',
        tags: ['directory', 'recruitment', 'discovery', 'candidates'],
        examples: [
          'Find backend engineers experienced with Node.js and MySQL',
          'List publicly available Digital Twin candidates matching React',
        ],
      },
    ],
    extensions: {
      jwksUri: `${apiBaseUrl}/.well-known/jwks.json`,
      mcpEndpoint: `${apiBaseUrl}/mcp`,
      indexableTwinCount,
    },
  };

  return signAgentCard(unsignedCard);
};

const loadTwinBySlug = async (normalizedSlug) => {
  const cachedTwin = twinCache.getBySlug(normalizedSlug);
  if (cachedTwin) {
    return cachedTwin;
  }

  const twin = await Twin.findOne({
    where: { publicSlug: normalizedSlug },
    attributes: { exclude: ['rawResumeText'] },
  });

  if (!twin) {
    return null;
  }

  const twinData = twin.toJSON();
  twinCache.set(twinData);
  return twinData;
};

const buildTwinAgentCard = async (slug, req) => {
  const normalizedSlug = normalizeSlug(slug);
  const twinData = await loadTwinBySlug(normalizedSlug);

  if (!twinData) {
    throw new A2ACardError('TWIN_NOT_FOUND', 'Digital Twin not found.', 404);
  }

  if (!isTwinActiveValue(twinData)) {
    throw new A2ACardError(
      'TWIN_PAUSED',
      'This Digital Twin is currently paused by the candidate.',
      403
    );
  }

  const apiBaseUrl = resolveA2AApiBaseUrl(req);
  const siteBaseUrl = resolvePublicSiteBaseUrl(req);
  const safeSlug = String(twinData.publicSlug || normalizedSlug);
  const encodedSlug = encodeURIComponent(safeSlug);
  const safeName = sanitizeText(twinData.name) || 'Candidate';
  const safeTitle = sanitizeText(twinData.title) || 'Candidate Digital Twin';
  const safeBio = truncateText(
    twinData.bio,
    260
  ) || `Interactive A2A Digital Twin representing ${safeName}.`;
  const safeTone = sanitizeText(twinData.tone) || 'Professional';
  const skillTags = parseSkillTags(twinData.skills, 12);
  const mergedTags = skillTags.length > 0 ? skillTags : ['candidate', 'digital-twin'];

  const unsignedCard = {
    protocolVersion: '0.3.0',
    version: '1.0.0',
    name: `${safeName} — Digital Twin`,
    description: `${safeTitle}. ${safeBio}`,
    url: `${apiBaseUrl}/a2a/${encodedSlug}`,
    documentationUrl: `${siteBaseUrl}/twin/${encodedSlug}`,
    provider: {
      organization: 'Digital Twin',
      url: siteBaseUrl,
    },
    preferredTransport: 'JSONRPC',
    defaultInputModes: ['text/plain', 'application/json'],
    defaultOutputModes: ['text/plain', 'application/json'],
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: true,
    },
    skills: [
      {
        id: 'technical-interview',
        name: 'Technical Interview',
        description:
          'Answer grounded recruiter questions about verified projects, technical architecture, and career outcomes in the candidate persona.',
        tags: mergedTags,
        examples: [
          'Walk through your most impactful engineering project',
          'How did you handle scalability or performance bottlenecks?',
        ],
      },
      {
        id: 'role-fit-evaluation',
        name: 'Role Fit Evaluation',
        description:
          'Evaluate alignment between a target job description or required skill list and the candidate verified profile.',
        tags: ['role-fit', 'matching', ...mergedTags.slice(0, 6)],
        examples: [
          'Evaluate fit for a Senior Full-Stack Engineer role requiring React and MySQL',
        ],
      },
      {
        id: 'credential-verification',
        name: 'Credential Verification',
        description:
          'Provide structured, PII-redacted summaries of verified skills, experience timeline, and education entries.',
        tags: ['credentials', 'skills', 'experience', 'education'],
        examples: [
          'Summarize verified experience and core education credentials',
        ],
      },
    ],
    extensions: {
      jwksUri: `${apiBaseUrl}/.well-known/jwks.json`,
      mcpEndpoint: `${apiBaseUrl}/mcp`,
      publicSlug: safeSlug,
      tone: safeTone,
      isIndexable: Boolean(twinData.isIndexable),
    },
  };

  return signAgentCard(unsignedCard);
};

module.exports = {
  A2ACardError,
  resolveA2AApiBaseUrl,
  resolvePublicSiteBaseUrl,
  buildPlatformAgentCard,
  buildTwinAgentCard,
};
