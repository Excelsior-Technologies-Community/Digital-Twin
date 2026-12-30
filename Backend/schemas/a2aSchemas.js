const { z } = require('zod');

const A2A_METHODS = [
  'message/send',
  'message/stream',
  'tasks/get',
  'tasks/cancel',
];

const A2A_SKILL_IDS = [
  'technical-interview',
  'role-fit-evaluation',
  'credential-verification',
  'discover-candidates',
];

const MAX_DATA_PART_JSON_BYTES = 12000;
const MAX_DATA_PART_DEPTH = 6;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_CONTEXT_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const exceedsDepth = (value, maxDepth, currentDepth = 0) => {
  if (currentDepth > maxDepth) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => exceedsDepth(item, maxDepth, currentDepth + 1));
  }
  if (isPlainObject(value)) {
    return Object.values(value).some((item) => exceedsDepth(item, maxDepth, currentDepth + 1));
  }
  return false;
};

const isBoundedPlainObject = (value) => {
  if (!isPlainObject(value)) {
    return false;
  }
  if (exceedsDepth(value, MAX_DATA_PART_DEPTH)) {
    return false;
  }
  try {
    return JSON.stringify(value).length <= MAX_DATA_PART_JSON_BYTES;
  } catch {
    return false;
  }
};

const stripControlChars = (value) => {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += value[i];
    }
  }
  return out;
};

const boundedPlainObjectSchema = z
  .record(z.string(), z.unknown())
  .refine(isBoundedPlainObject, 'Data object must be a plain JSON object within size and depth limits.');

const textContentSchema = z
  .string('Text part content must be a string.')
  .max(4000, 'Text part content must be 4000 characters or fewer.');

const textPartKindSchema = z.object({
  kind: z.literal('text'),
  text: textContentSchema,
  metadata: boundedPlainObjectSchema.optional(),
});

const textPartTypeSchema = z.object({
  type: z.literal('text'),
  text: textContentSchema,
  metadata: boundedPlainObjectSchema.optional(),
});

const dataPartKindSchema = z.object({
  kind: z.literal('data'),
  data: boundedPlainObjectSchema,
  metadata: boundedPlainObjectSchema.optional(),
});

const dataPartTypeSchema = z.object({
  type: z.literal('data'),
  data: boundedPlainObjectSchema,
  metadata: boundedPlainObjectSchema.optional(),
});

const a2aPartSchema = z.union([
  textPartKindSchema,
  textPartTypeSchema,
  dataPartKindSchema,
  dataPartTypeSchema,
]);

const a2aMessageSchema = z.object({
  role: z.enum(['user', 'agent']).optional().default('user'),
  messageId: z
    .string('messageId must be a string.')
    .trim()
    .min(1, 'messageId cannot be empty.')
    .max(128, 'messageId must be 128 characters or fewer.')
    .optional(),
  contextId: z
    .string('contextId must be a string.')
    .trim()
    .min(1, 'contextId cannot be empty.')
    .max(64, 'contextId must be 64 characters or fewer.')
    .regex(SAFE_CONTEXT_ID_PATTERN, 'contextId contains unsupported characters.')
    .optional(),
  parts: z
    .array(a2aPartSchema, 'Message parts must be an array.')
    .min(1, 'Message must include at least one part.')
    .max(10, 'Message cannot contain more than 10 parts.'),
});

const a2aMetadataSchema = z.object({
  skillId: z.enum(A2A_SKILL_IDS).optional(),
  callerAgentName: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      if (typeof val !== 'string') return val;
      const cleaned = stripControlChars(val).replace(/\s+/g, ' ').trim();
      return cleaned || undefined;
    },
    z
      .string('callerAgentName must be a string.')
      .max(120, 'callerAgentName must be 120 characters or fewer.')
      .optional()
      .default('External A2A Agent')
  ),
  jobDescription: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return undefined;
      if (typeof val !== 'string') return val;
      const trimmed = val.trim();
      return trimmed || undefined;
    },
    z
      .string('jobDescription must be a string.')
      .max(4000, 'jobDescription must be 4000 characters or fewer.')
      .optional()
  ),
});

const a2aConfigurationSchema = z.object({
  acceptedOutputModes: z
    .array(z.string().trim().min(1).max(80))
    .max(10)
    .optional(),
  historyLength: z
    .number('historyLength must be a number.')
    .int('historyLength must be an integer.')
    .min(0, 'historyLength must be 0 or greater.')
    .max(50, 'historyLength cannot exceed 50.')
    .optional(),
  blocking: z.boolean().optional(),
});

const messageSendParamsSchema = z.object({
  message: a2aMessageSchema,
  metadata: a2aMetadataSchema.optional().default({ callerAgentName: 'External A2A Agent' }),
  configuration: a2aConfigurationSchema.optional(),
});

const taskIdSchema = z
  .string('Task id must be a string.')
  .trim()
  .max(64, 'Task id must be 64 characters or fewer.')
  .regex(UUID_PATTERN, 'Task id must be a valid UUID.');

const tasksGetParamsSchema = z.object({
  id: taskIdSchema,
  historyLength: z
    .number('historyLength must be a number.')
    .int('historyLength must be an integer.')
    .min(0, 'historyLength must be 0 or greater.')
    .max(50, 'historyLength cannot exceed 50.')
    .optional(),
});

const tasksCancelParamsSchema = z.object({
  id: taskIdSchema,
});

const jsonRpcIdSchema = z.union([
  z.string('JSON-RPC id must be a string or number.').min(1, 'JSON-RPC id cannot be empty.').max(128, 'JSON-RPC id must be 128 characters or fewer.'),
  z.number('JSON-RPC id must be a string or number.').finite('JSON-RPC id must be finite.'),
]);

const jsonRpcEnvelopeSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: jsonRpcIdSchema,
  method: z.string('JSON-RPC method must be a string.').min(1, 'JSON-RPC method is required.').max(64),
  params: z.record(z.string(), z.unknown()),
});

const a2aRoleFitScorecardSchema = z.object({
  fitScore: z.coerce.number().finite(),
  verdict: z.string().optional().default(''),
  summary: z.string().optional().default(''),
  matchedSkills: z.array(z.string()).optional().default([]),
  transferableSkills: z.array(z.string()).optional().default([]),
  gaps: z.array(z.string()).optional().default([]),
  followUpQuestions: z.array(z.string()).optional().default([]),
  evaluationMode: z.enum(['llm', 'fallback']).optional().default('llm'),
});

const formatFirstZodError = (zodError, fallback = 'Invalid parameters.') =>
  zodError?.issues?.[0]?.message || fallback;

module.exports = {
  A2A_METHODS,
  A2A_SKILL_IDS,
  jsonRpcEnvelopeSchema,
  messageSendParamsSchema,
  tasksGetParamsSchema,
  tasksCancelParamsSchema,
  a2aRoleFitScorecardSchema,
  formatFirstZodError,
  stripControlChars,
};
