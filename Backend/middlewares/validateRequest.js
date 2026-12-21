const { z } = require('zod');
const {
  ResumeSecurityError,
  detectResumeFileType,
  logSecurityRejection,
} = require('../utils/resumeSecurity');

const ALLOWED_TONES = [
  'Professional',
  'Direct & Technical',
  'Confident & Executive',
  'Friendly & Conversational',
];

const CANONICAL_TONE_MAP = new Map(
  ALLOWED_TONES.map((tone) => [tone.toLowerCase(), tone])
);

const PDF_SIGNATURE = Buffer.from('%PDF-');

const sendValidationError = (res, message) =>
  res.status(400).json({
    success: false,
    message,
    error: message,
  });

const getFirstIssueMessage = (error, fallback = 'Invalid request payload.') => {
  const firstIssue = error?.issues?.[0];
  return firstIssue?.message || fallback;
};

const isRecordObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const hasControlCharacters = (value) => {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
};

const hasValidPdfSignature = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 5 &&
  buffer.subarray(0, 1024).includes(PDF_SIGNATURE);

const optionalTrimmedString = (maxLength, label) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      if (typeof val === 'string' && val.trim() === '') return undefined;
      return val;
    },
    z
      .string(`${label} must be a string.`)
      .trim()
      .max(maxLength, `${label} must be ${maxLength} characters or fewer.`)
      .optional()
  );

const createTwinSchema = z.object({
  name: z
    .string('Candidate name is required.')
    .trim()
    .min(1, 'Candidate name is required.')
    .max(120, 'Candidate name must be 120 characters or fewer.'),
  tone: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      if (typeof val !== 'string') return val;
      const trimmed = val.trim();
      if (!trimmed) return undefined;
      return CANONICAL_TONE_MAP.get(trimmed.toLowerCase()) || trimmed;
    },
    z
      .enum(ALLOWED_TONES, {
        error: `Tone must be one of: ${ALLOWED_TONES.join(', ')}.`,
      })
      .optional()
      .default('Professional')
  ),
  resumeId: optionalTrimmedString(120, 'Resume ID'),
  bio: optionalTrimmedString(15000, 'Candidate bio'),
});

const historyItemSchema = z.object({
  role: z.enum(['user', 'model'], {
    error: 'Each history item role must be either "user" or "model".',
  }),
  text: z
    .string('Each history item text must be a string.')
    .trim()
    .max(4000, 'History message exceeds maximum allowed length.')
    .transform((text) => text.slice(0, 2000)),
});

const sanitizeVisitorName = (val) => {
  if (typeof val !== 'string') {
    return 'Anonymous Recruiter';
  }
  let sanitized = '';
  for (let i = 0; i < val.length; i += 1) {
    const code = val.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      sanitized += val[i];
    }
  }
  const normalized = sanitized.replace(/\s+/g, ' ').trim().slice(0, 80);
  return normalized || 'Anonymous Recruiter';
};

const chatRequestSchema = z.object({
  message: z
    .string('Message is required.')
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(1000, 'Message must be 1000 characters or fewer.'),
  visitorName: z
    .string('Visitor name must be a string.')
    .nullable()
    .transform(sanitizeVisitorName)
    .optional()
    .default('Anonymous Recruiter'),
  history: z
    .array(historyItemSchema, 'Conversation history must be an array.')
    .max(50, 'Conversation history cannot exceed 50 messages.')
    .nullable()
    .transform((val) => (Array.isArray(val) ? val : []))
    .optional()
    .default([]),
});

const updateTwinSchema = z.object({
  bio: z
    .string('Executive summary must be a string.')
    .trim()
    .min(1, 'Executive summary cannot be empty.')
    .max(15000, 'Executive summary must be 15000 characters or fewer.')
    .optional(),
  title: z
    .string('Professional title must be a string.')
    .trim()
    .max(120, 'Professional title must be 120 characters or fewer.')
    .optional(),
  tone: z.preprocess(
    (val) => {
      if (val === undefined) return undefined;
      if (typeof val !== 'string') return val;
      const trimmed = val.trim();
      return CANONICAL_TONE_MAP.get(trimmed.toLowerCase()) || trimmed;
    },
    z
      .enum(ALLOWED_TONES, {
        error: `Tone must be one of: ${ALLOWED_TONES.join(', ')}.`,
      })
      .optional()
  ),
  skills: z
    .array(
      z
        .string('Each skill must be a string.')
        .trim()
        .min(1, 'Skill entries cannot be empty.')
        .max(80, 'Each skill must be 80 characters or fewer.'),
      'Skills must be an array of strings.'
    )
    .max(40, 'A maximum of 40 skills is allowed.')
    .transform((items) => {
      const seen = new Set();
      const deduped = [];
      for (const skill of items) {
        const lower = skill.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          deduped.push(skill);
        }
      }
      return deduped;
    })
    .optional(),
  isIndexable: z
    .boolean({ error: 'isIndexable must be a boolean value.' })
    .optional(),
  isActive: z
    .boolean({ error: 'isActive must be a boolean value.' })
    .optional(),
});

const twinStatusSchema = z.object({
  isActive: z.boolean({ error: 'isActive must be a boolean value.' }),
});

const validateCreateTwin = (req, res, next) => {
  const rawBody = req.body === undefined ? {} : req.body;
  if (!isRecordObject(rawBody)) {
    return sendValidationError(res, 'Request body must be a valid key-value object.');
  }

  const parsed = createTwinSchema.safeParse(rawBody);
  if (!parsed.success) {
    return sendValidationError(res, getFirstIssueMessage(parsed.error, 'Invalid twin payload.'));
  }

  if (req.file) {
    try {
      req.resumeFileType = detectResumeFileType(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
    } catch (err) {
      if (err instanceof ResumeSecurityError) {
        logSecurityRejection({
          code: err.code,
          ip: req.ip,
          filename: req.file.originalname,
          size: req.file.size,
          mime: req.file.mimetype,
          reason: err.message,
        });
        return res.status(err.statusCode).json({
          success: false,
          code: err.code,
          message: err.message,
          error: err.message,
        });
      }
      throw err;
    }
  }

  if (!req.file && !parsed.data.bio) {
    return sendValidationError(
      res,
      'Please upload a PDF or DOCX resume or provide candidate bio text.'
    );
  }

  req.body = {
    ...rawBody,
    name: parsed.data.name,
    tone: parsed.data.tone,
  };

  if (parsed.data.resumeId !== undefined) {
    req.body.resumeId = parsed.data.resumeId;
  } else {
    delete req.body.resumeId;
  }

  if (parsed.data.bio !== undefined) {
    req.body.bio = parsed.data.bio;
  } else {
    delete req.body.bio;
  }

  return next();
};

const validateChatRequest = (req, res, next) => {
  if (!isRecordObject(req.body)) {
    return sendValidationError(res, 'Request body must be a valid JSON object.');
  }

  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendValidationError(res, getFirstIssueMessage(parsed.error, 'Invalid chat payload.'));
  }

  req.body = {
    message: parsed.data.message,
    visitorName: parsed.data.visitorName,
    history: parsed.data.history,
  };

  return next();
};

const validateUpdateTwin = (req, res, next) => {
  if (!isRecordObject(req.body)) {
    return sendValidationError(res, 'Request body must be a valid JSON object.');
  }

  const parsed = updateTwinSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendValidationError(res, getFirstIssueMessage(parsed.error, 'Invalid update payload.'));
  }

  const sanitizedUpdates = {};
  for (const field of ['bio', 'skills', 'title', 'tone', 'isIndexable', 'isActive']) {
    if (parsed.data[field] !== undefined) {
      sanitizedUpdates[field] = parsed.data[field];
    }
  }

  if (Object.keys(sanitizedUpdates).length === 0) {
    return sendValidationError(
      res,
      'Provide at least one field (bio, skills, title, tone, isIndexable, or isActive) to update.'
    );
  }

  req.body = sanitizedUpdates;
  return next();
};

const emailSchema = z
  .string('Email address is required.')
  .trim()
  .min(1, 'Email address is required.')
  .max(190, 'Email address must be 190 characters or fewer.')
  .toLowerCase()
  .email('Please enter a valid email address.');

const otpSchema = z
  .string('Verification code is required.')
  .trim()
  .regex(/^\d{6}$/, 'Verification code must be a 6-digit number.');

const buildStrongPasswordSchema = (label) =>
  z
    .string(`${label} is required.`)
    .min(8, `${label} must be at least 8 characters.`)
    .max(72, `${label} must be 72 characters or fewer.`)
    .refine((val) => /[A-Z]/.test(val), `${label} must include at least one uppercase letter.`)
    .refine((val) => /[a-z]/.test(val), `${label} must include at least one lowercase letter.`)
    .refine((val) => /\d/.test(val), `${label} must include at least one number.`);

const phoneSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().replace(/\s+/g, ' ') : val),
  z
    .string('Phone number is required.')
    .min(7, 'Phone number must be between 7 and 20 characters.')
    .max(20, 'Phone number must be 20 characters or fewer.')
    .regex(/^[+\d][\d\s\-()]{6,19}$/, 'Please enter a valid phone number.')
);

const registerSchema = z.object({
  name: z
    .string('Full name is required.')
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be 120 characters or fewer.'),
  phone: phoneSchema,
  email: emailSchema,
  password: buildStrongPasswordSchema('Password'),
});

const verifySignupOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
});

const resendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(['SIGNUP', 'RESET_PASSWORD'], {
    error: 'Invalid verification purpose.',
  }),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string('Password is required.')
    .min(1, 'Password is required.')
    .max(72, 'Password must be 72 characters or fewer.'),
});

const googleAuthSchema = z.object({
  code: z
    .string('Google authorization code is required.')
    .trim()
    .min(10, 'Invalid Google authorization code.')
    .max(2048, 'Invalid Google authorization code.'),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  newPassword: buildStrongPasswordSchema('New password'),
});

const createBodyValidator = (schema, fallbackMessage) => (req, res, next) => {
  if (!isRecordObject(req.body)) {
    return sendValidationError(res, 'Request body must be a valid JSON object.');
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return sendValidationError(res, getFirstIssueMessage(parsed.error, fallbackMessage));
  }

  req.body = parsed.data;
  return next();
};

const validateCreateTwinStatus = createBodyValidator(
  twinStatusSchema,
  'Invalid twin status payload.'
);
const validateRegister = createBodyValidator(registerSchema, 'Invalid registration payload.');
const validateVerifySignupOtp = createBodyValidator(
  verifySignupOtpSchema,
  'Invalid verification payload.'
);
const validateResendOtp = createBodyValidator(resendOtpSchema, 'Invalid resend OTP payload.');
const validateLogin = createBodyValidator(loginSchema, 'Invalid sign-in payload.');
const validateGoogleAuth = createBodyValidator(googleAuthSchema, 'Invalid Google sign-in payload.');
const validateForgotPassword = createBodyValidator(
  forgotPasswordSchema,
  'Invalid password reset request payload.'
);
const validateResetPassword = createBodyValidator(
  resetPasswordSchema,
  'Invalid password reset payload.'
);

const validateSlugParam = (req, res, next) => {
  const paramKeys = ['slug', 'resumeId'].filter((key) =>
    Object.prototype.hasOwnProperty.call(req.params, key)
  );

  for (const key of paramKeys) {
    const rawValue = req.params[key];
    if (typeof rawValue !== 'string') {
      return sendValidationError(res, `Invalid ${key} parameter.`);
    }
    const trimmed = rawValue.trim();
    if (!trimmed || trimmed.length > 160 || hasControlCharacters(trimmed)) {
      return sendValidationError(
        res,
        `Parameter "${key}" must be a non-empty string of 160 characters or fewer without control characters.`
      );
    }
    req.params[key] = trimmed;
  }

  return next();
};

module.exports = {
  hasValidPdfSignature,
  validateCreateTwin,
  validateChatRequest,
  validateUpdateTwin,
  validateTwinStatus: validateCreateTwinStatus,
  validateSlugParam,
  validateRegister,
  validateVerifySignupOtp,
  validateResendOtp,
  validateLogin,
  validateGoogleAuth,
  validateForgotPassword,
  validateResetPassword,
};
