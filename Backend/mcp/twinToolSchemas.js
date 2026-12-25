const { z } = require('zod');

const GEMINI_TYPE_MAP = {
  object: 'OBJECT',
  string: 'STRING',
  number: 'NUMBER',
  integer: 'INTEGER',
  boolean: 'BOOLEAN',
  array: 'ARRAY',
};

const convertJsonSchemaNodeToGemini = (node) => {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return { type: 'STRING' };
  }

  let workingNode = node;
  let nullable = Boolean(node.nullable);

  if (Array.isArray(node.anyOf) || Array.isArray(node.oneOf)) {
    const branches = Array.isArray(node.anyOf) ? node.anyOf : node.oneOf;
    const nonNullBranches = branches.filter(
      (branch) => branch && typeof branch === 'object' && branch.type !== 'null'
    );
    if (nonNullBranches.length < branches.length) {
      nullable = true;
    }
    if (nonNullBranches.length > 0) {
      workingNode = {
        ...nonNullBranches[0],
        ...(typeof node.description === 'string' && !nonNullBranches[0].description
          ? { description: node.description }
          : {}),
      };
    }
  }

  let rawType = workingNode.type;
  if (Array.isArray(rawType)) {
    if (rawType.includes('null')) {
      nullable = true;
    }
    rawType = rawType.find((entry) => entry !== 'null') || 'string';
  }

  const mappedType = GEMINI_TYPE_MAP[String(rawType || '').toLowerCase()] || 'STRING';
  const result = { type: mappedType };

  if (nullable) {
    result.nullable = true;
  }

  if (typeof workingNode.description === 'string' && workingNode.description.trim()) {
    result.description = workingNode.description.trim();
  }

  if (Array.isArray(workingNode.enum) && workingNode.enum.length > 0) {
    result.enum = workingNode.enum.filter((val) => val !== null && val !== undefined);
  }

  if (mappedType === 'OBJECT' && workingNode.properties && typeof workingNode.properties === 'object') {
    const convertedProps = {};
    for (const [key, propSchema] of Object.entries(workingNode.properties)) {
      convertedProps[key] = convertJsonSchemaNodeToGemini(propSchema);
    }
    result.properties = convertedProps;

    if (Array.isArray(workingNode.required)) {
      const validRequired = workingNode.required.filter((key) =>
        Object.prototype.hasOwnProperty.call(convertedProps, key)
      );
      if (validRequired.length > 0) {
        result.required = validRequired;
      }
    }
  }

  if (mappedType === 'ARRAY' && workingNode.items) {
    const itemSchema = Array.isArray(workingNode.items) ? workingNode.items[0] : workingNode.items;
    result.items = convertJsonSchemaNodeToGemini(itemSchema);
  }

  return result;
};

const toGeminiFunctionDeclaration = ({ name, description, schema }) => {
  const rawJsonSchema = z.toJSONSchema(schema);
  const parameters = convertJsonSchemaNodeToGemini(rawJsonSchema);
  return {
    name,
    description,
    parameters,
  };
};

const experienceItemSchema = z.object({
  role: z.string().describe('Job title, role, or position name from the resume.'),
  company: z.string().describe('Company, organization, or project team name from the resume.'),
  duration: z.string().describe('Date range or duration explicitly stated in the resume.'),
  description: z
    .string()
    .describe('Concise summary of verified responsibilities and quantified outcomes without inventing metrics.'),
});

const educationItemSchema = z.object({
  degree: z.string().describe('Degree, program, or certification title from the resume.'),
  institution: z.string().describe('University, college, or issuing institution name.'),
  year: z.string().describe('Graduation year or date range from the resume.'),
});

const extractDigitalTwinProfileSchema = z.object({
  isResume: z
    .boolean()
    .describe(
      'True only when the document is genuinely a personal resume or CV (including fresher, student, academic, or creative resumes); false for non-resume documents such as invoices, project reports, exam papers, ID cards, legal contracts, or code dumps.'
    ),
  documentType: z
    .string()
    .min(1)
    .describe(
      'Concise snake_case category of the uploaded document (for example: "resume", "invoice", "project_report", "exam_paper", "bank_statement", "id_card", "book_chapter", "legal_contract", "article", or "other").'
    ),
  rejectionReason: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Polite 1-sentence explanation instructing the user to upload a valid PDF or DOCX resume when isResume is false; null when isResume is true.'
    ),
  name: z
    .string()
    .describe('Candidate full name extracted directly from the resume. Empty string when isResume is false.'),
  title: z
    .string()
    .describe('Professional headline or current role extracted from the resume. Empty string if absent or isResume is false.'),
  email: z
    .string()
    .describe('Candidate email address explicitly listed in the resume. Empty string if absent or isResume is false.'),
  phone: z
    .string()
    .describe('Candidate phone number explicitly listed in the resume. Empty string if absent or isResume is false.'),
  bio: z
    .string()
    .describe('Concise 3-4 sentence professional executive summary strictly grounded in the resume without inventing facts. Empty string when isResume is false.'),
  skills: z
    .array(z.string())
    .describe('Array of clean, deduplicated skill strings explicitly present in the resume. Empty array when isResume is false.'),
  experience: z
    .array(experienceItemSchema)
    .describe('Structured work or project experience entries explicitly listed in the resume. Empty array when isResume is false.'),
  education: z
    .array(educationItemSchema)
    .describe('Structured education entries explicitly listed in the resume. Empty array when isResume is false.'),
});

const composeTwinChatReplySchema = z.object({
  reply: z
    .string()
    .min(1)
    .describe(
      'First-person, concise, recruiter-ready prose answer strictly grounded in the verified candidate dossier, with no markdown headers, bullet lists, asterisks, or private contact PII (email, phone, address, or internal IDs).'
    ),
  isGroundedInResume: z
    .boolean()
    .describe(
      'True when factual claims come directly from the verified candidate profile; false when acknowledging that the requested detail is absent.'
    ),
  confidence: z
    .enum(['high', 'medium', 'low'])
    .describe('Confidence level of the grounded answer based strictly on available profile evidence.'),
});

const EXTRACT_DIGITAL_TWIN_PROFILE_TOOL = toGeminiFunctionDeclaration({
  name: 'extract_digital_twin_profile',
  description:
    'Verify whether an uploaded document is a personal resume/CV and extract its structured Digital Twin profile fields without inventing any facts.',
  schema: extractDigitalTwinProfileSchema,
});

const COMPOSE_TWIN_CHAT_REPLY_TOOL = toGeminiFunctionDeclaration({
  name: 'compose_twin_chat_reply',
  description:
    'Compose a grounded first-person Digital Twin reply to a recruiter question with grounding and confidence metadata, strictly excluding private contact PII.',
  schema: composeTwinChatReplySchema,
});

module.exports = {
  extractDigitalTwinProfileSchema,
  composeTwinChatReplySchema,
  toGeminiFunctionDeclaration,
  EXTRACT_DIGITAL_TWIN_PROFILE_TOOL,
  COMPOSE_TWIN_CHAT_REPLY_TOOL,
};
