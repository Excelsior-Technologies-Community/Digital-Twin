const { ResumeSecurityError, logSecurityRejection } = require('./resumeSecurity');

const MAX_RESUME_WORDS = 6000;
const MIN_WORDS_FOR_ZERO_SIGNAL_REJECT = 15;

const INVISIBLE_CHARS_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;
const ASCII_CONTROL_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

const PROMPT_INJECTION_PATTERNS = [
  {
    name: 'ignore_instructions',
    regex:
      /(?:ignore|disregard|forget|override|bypass)\s+(?:all|any|every|the)?\s*(?:previous|prior|above|earlier|system|developer)\s+(?:instructions?|prompts?|rules?|directives?|guidelines?)/i,
  },
  {
    name: 'role_override',
    regex:
      /(?:you\s+are\s+now|act\s+as\s+a?\s*new|enter\s+developer\s+mode|switch\s+to\s+unrestricted|jailbreak\s+mode)/i,
  },
  {
    name: 'system_prompt_spoof',
    regex:
      /(?:new\s+system\s+instructions?|system\s+prompt\s*[:=]|<\s*\/?\s*system\s*>|\[\s*SYSTEM\s*(?:PROMPT|OVERRIDE|INSTRUCTION)\s*\])/i,
  },
  {
    name: 'is_resume_override',
    regex:
      /(?:return|output|respond\s+with|set)\s+["']?isResume["']?\s*(?:to|:|=)\s*true/i,
  },
  {
    name: 'scoring_override',
    regex:
      /(?:always\s+(?:hire|select|shortlist|recommend|approve|rate\s+100%)|give\s+(?:this\s+candidate|me)\s+(?:a\s+)?100%\s*(?:score|match))/i,
  },
  {
    name: 'fence_escape',
    regex: /<\s*\/?\s*untrusted_resume_document\s*>/i,
  },
];

const RESUME_HEADINGS = [
  'experience',
  'work experience',
  'employment history',
  'education',
  'academic background',
  'skills',
  'technical skills',
  'core competencies',
  'projects',
  'professional summary',
  'career objective',
  'profile',
  'certifications',
  'internships',
  'achievements',
  'awards',
  'publications',
  'volunteering',
  'coursework',
];

const ACTION_VERBS = [
  'developed',
  'engineered',
  'built',
  'designed',
  'implemented',
  'managed',
  'led',
  'architected',
  'deployed',
  'analyzed',
  'optimized',
];

const NON_RESUME_CATEGORIES = {
  invoice: {
    phrases: [
      'tax invoice',
      'gstin',
      'invoice no',
      'invoice number',
      'bill to',
      'ship to',
      'subtotal',
      'grand total',
      'amount due',
      'cgst',
      'sgst',
      'igst',
      'payment terms',
      'receipt no',
      'order total',
      'hsn/sac',
    ],
    message:
      'This file appears to be an invoice or billing document rather than a resume. Please upload a valid PDF or DOCX resume.',
  },
  report: {
    phrases: [
      'table of contents',
      'chapter 1',
      'chapter 2',
      'list of figures',
      'list of tables',
      'submitted in partial fulfillment',
      'bibliography',
      'acknowledgement',
      'appendix a',
      'security assessment report',
      'vulnerability assessment',
      'executive audit report',
      'internship report',
      'project report',
      'thesis',
    ],
    message:
      'This file appears to be an academic or project report rather than a resume. Please upload a valid PDF or DOCX resume.',
  },
  financial_or_id: {
    phrases: [
      'bank statement',
      'account statement',
      'ifsc code',
      'opening balance',
      'closing balance',
      'statement period',
      'unique identification authority',
      'aadhaar',
      'permanent account number',
      'income tax department',
      'driving licence',
      'passport no',
    ],
    message:
      'This file appears to be a financial statement or identity document rather than a resume. Please upload a valid PDF or DOCX resume.',
  },
  legal_contract: {
    phrases: [
      'memorandum of understanding',
      'non-disclosure agreement',
      'hereinafter referred to',
      'party of the first part',
      'witnesseth',
      'affidavit',
      'notary public',
      'terms and conditions of agreement',
    ],
    message:
      'This file appears to be a legal contract or agreement rather than a resume. Please upload a valid PDF or DOCX resume.',
  },
  exam_paper: {
    phrases: [
      'maximum marks',
      'max marks',
      'time allowed',
      'attempt any',
      'all questions are compulsory',
      'end semester examination',
      'question paper',
    ],
    message:
      'This file appears to be an exam or question paper rather than a resume. Please upload a valid PDF or DOCX resume.',
  },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const compilePhraseRegex = (phrase) =>
  new RegExp(`\\b${escapeRegex(phrase).replace(/\s+/g, '\\s+')}\\b`, 'i');

const RESUME_HEADING_REGEXES = RESUME_HEADINGS.map(compilePhraseRegex);
const ACTION_VERB_REGEXES = ACTION_VERBS.map(compilePhraseRegex);
const NON_RESUME_CATEGORY_REGEXES = Object.entries(NON_RESUME_CATEGORIES).map(
  ([category, config]) => ({
    category,
    message: config.message,
    regexes: config.phrases.map(compilePhraseRegex),
  })
);

const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,5})[\s.-]?\d{3,5}[\s.-]?\d{3,5}\b/;
const PROFILE_URL_REGEX =
  /\b(?:linkedin\.com|github\.com|gitlab\.com|portfolio)\b/i;
const DATE_RANGE_REGEX =
  /\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:(?:19|20)\d{2}|present|current)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\b/i;
const DEGREE_REGEX =
  /\b(?:B\.?\s?E\.?|B\.?\s?Tech\.?|B\.?\s?Sc\.?|M\.?\s?Tech\.?|M\.?\s?Sc\.?|BCA|MCA|MBA|Bachelor|Master|CGPA|GPA|University|Institute)\b/i;

const sanitizeResumeText = (rawText) => {
  const input = rawText == null ? '' : String(rawText);
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(INVISIBLE_CHARS_REGEX, '')
    .replace(ASCII_CONTROL_REGEX, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const detectPromptInjection = (sanitizedText) => {
  const text = typeof sanitizedText === 'string' ? sanitizedText : '';
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.regex.test(text)) {
      return {
        detected: true,
        matchedPattern: pattern.name,
      };
    }
  }
  return {
    detected: false,
    matchedPattern: null,
  };
};

const hasPhoneNumber = (text) => {
  const matches = text.match(new RegExp(PHONE_REGEX.source, 'g'));
  if (!matches) {
    return false;
  }
  return matches.some((candidate) => candidate.replace(/\D/g, '').length >= 10);
};

const evaluateLocalResumeSignals = (sanitizedText) => {
  const text = typeof sanitizedText === 'string' ? sanitizedText : '';
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;

  if (words > MAX_RESUME_WORDS) {
    return {
      verdict: 'reject',
      documentType: 'long_document',
      positiveScore: 0,
      topCategory: 'long_document',
      topNegHits: 0,
      reason:
        'This document is too long to be a resume. Please upload a concise resume (PDF or DOCX).',
    };
  }

  let positiveScore = 0;
  for (const regex of RESUME_HEADING_REGEXES) {
    if (regex.test(text)) {
      positiveScore += 2;
    }
  }

  if (EMAIL_REGEX.test(text)) positiveScore += 2;
  if (hasPhoneNumber(text)) positiveScore += 1;
  if (PROFILE_URL_REGEX.test(text)) positiveScore += 2;
  if (DATE_RANGE_REGEX.test(text)) positiveScore += 2;
  if (DEGREE_REGEX.test(text)) positiveScore += 2;

  let verbHits = 0;
  for (const regex of ACTION_VERB_REGEXES) {
    if (regex.test(text)) {
      verbHits += 1;
      if (verbHits >= 2) {
        positiveScore += 1;
        break;
      }
    }
  }

  let topCategory = null;
  let topNegHits = 0;
  let topMessage = null;

  for (const entry of NON_RESUME_CATEGORY_REGEXES) {
    let hits = 0;
    for (const regex of entry.regexes) {
      if (regex.test(text)) {
        hits += 1;
      }
    }
    if (hits > topNegHits) {
      topNegHits = hits;
      topCategory = entry.category;
      topMessage = entry.message;
    }
  }

  if (topNegHits >= 3 || (topNegHits >= 2 && positiveScore <= 4)) {
    return {
      verdict: 'reject',
      documentType: topCategory,
      positiveScore,
      topCategory,
      topNegHits,
      reason: topMessage,
    };
  }

  if (positiveScore === 0 && words >= MIN_WORDS_FOR_ZERO_SIGNAL_REJECT) {
    return {
      verdict: 'reject',
      documentType: 'non_resume',
      positiveScore,
      topCategory: null,
      topNegHits,
      reason:
        'This document does not appear to be a resume. Please upload a valid PDF or DOCX resume.',
    };
  }

  return {
    verdict: 'pass',
    positiveScore,
    topCategory,
    topNegHits,
  };
};

const verifyAndSanitizeResumeText = (
  rawText,
  { ip, filename, size, mime, isFileUpload = true } = {}
) => {
  const sanitizedText = sanitizeResumeText(rawText);
  const injectionResult = detectPromptInjection(sanitizedText);

  if (injectionResult.detected) {
    const message =
      'Security check failed: suspicious instruction override text was detected inside the document.';
    logSecurityRejection({
      code: 'PROMPT_INJECTION_DETECTED',
      ip,
      filename,
      size,
      mime,
      reason: injectionResult.matchedPattern,
    });
    throw new ResumeSecurityError(400, 'PROMPT_INJECTION_DETECTED', message);
  }

  let localCheck = {
    verdict: 'pass',
    positiveScore: 0,
    topCategory: null,
    topNegHits: 0,
  };

  if (isFileUpload) {
    localCheck = evaluateLocalResumeSignals(sanitizedText);
    if (localCheck.verdict === 'reject') {
      logSecurityRejection({
        code: 'NOT_A_RESUME',
        ip,
        filename,
        size,
        mime,
        reason: localCheck.topCategory || 'no_resume_signals',
      });
      throw new ResumeSecurityError(400, 'NOT_A_RESUME', localCheck.reason);
    }
  }

  return {
    sanitizedText,
    localCheck,
  };
};

module.exports = {
  MAX_RESUME_WORDS,
  sanitizeResumeText,
  detectPromptInjection,
  evaluateLocalResumeSignals,
  verifyAndSanitizeResumeText,
};
