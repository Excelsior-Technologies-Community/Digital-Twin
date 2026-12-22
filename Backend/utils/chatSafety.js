const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_CANDIDATE_PATTERN =
  /(?<![A-Za-z0-9/])(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?|\d{2,5}[\s.-]?){2,4}\d{3,4}(?![A-Za-z0-9/%])/g;
const YEAR_MONTH_RANGE_PATTERN = /^\d{4}[\s./-]\d{1,2}\s*[-–—]\s*\d{4}(?:[\s./-]\d{1,2})?$/;
const XML_FENCE_TAG_PATTERN =
  /<\/?\s*(?:candidate_data|untrusted_resume_excerpt|recruiter_question)\b[^>]*>/gi;

const redactContactPiiForPublicChat = (input) => {
  if (typeof input !== 'string' || !input) {
    return '';
  }

  const withoutEmails = input.replace(EMAIL_PATTERN, '[REDACTED_EMAIL]');

  return withoutEmails.replace(PHONE_CANDIDATE_PATTERN, (match) => {
    const trimmed = match.trim();
    if (!trimmed || YEAR_MONTH_RANGE_PATTERN.test(trimmed)) {
      return match;
    }

    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return match;
    }

    return '[REDACTED_PHONE]';
  });
};

const stripXmlFenceTags = (input) => {
  if (typeof input !== 'string' || !input) {
    return '';
  }

  let current = input;
  for (let pass = 0; pass < 5; pass += 1) {
    const next = current.replace(XML_FENCE_TAG_PATTERN, '');
    if (next === current) {
      break;
    }
    current = next;
  }

  return current;
};

const sanitizePromptText = (input) => stripXmlFenceTags(redactContactPiiForPublicChat(input));

const buildFencedRecruiterQuestion = (message) => {
  const sanitized = stripXmlFenceTags(String(message || '').trim());
  return `<recruiter_question>\n${sanitized}\n</recruiter_question>`;
};

module.exports = {
  redactContactPiiForPublicChat,
  stripXmlFenceTags,
  sanitizePromptText,
  buildFencedRecruiterQuestion,
};
