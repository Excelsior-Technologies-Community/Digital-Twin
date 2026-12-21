const path = require('path');
const zlib = require('zlib');
const pdfParse = require('pdf-parse');

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_RESUME_PAGES = 10;
const MAX_ZIP_ENTRIES = 150;
const MAX_ZIP_TOTAL_UNCOMPRESSED = 25 * 1024 * 1024;
const MAX_ZIP_SINGLE_ENTRY = 10 * 1024 * 1024;
const MAX_ZIP_COMPRESSION_RATIO = 100;
const MIN_EXTRACTED_TEXT_CHARS = 30;

const PDF_SIGNATURE = Buffer.from('%PDF-');
const OLE2_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP_LOCAL_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const ZIP_EOCD_SIGNATURE = 0x06054b50;
const ZIP_CD_SIGNATURE = 0x02014b50;
const ZIP_LFH_SIGNATURE = 0x04034b50;

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const BLOCKED_LEGACY_EXTENSIONS = new Set(['.docm', '.dotm', '.dot', '.rtf']);
const DANGEROUS_ZIP_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.js',
  '.msi',
  '.scr',
  '.dll',
  '.sh',
  '.com',
  '.pif',
]);

const FORBIDDEN_DOCX_PATHS = [
  'vbaproject.bin',
  'vbadata.xml',
  'word/activex/',
  'word/embeddings/',
  'oleobject',
];

const DANGEROUS_PDF_TOKEN_REGEX =
  /\/(?:JavaScript|Launch|EmbeddedFiles?|RichMedia|XFA|SubmitForm|ImportData|GoToE)\b|\/JS(?![A-Za-z0-9_])/;

const DANGEROUS_PDF_ACTION_REGEX =
  /\/S\s*\/(?:JavaScript|JS|Launch|SubmitForm|ImportData|URI)\b/;

class ResumeSecurityError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'ResumeSecurityError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const stripControlChars = (value, maxLength = 120) => {
  const input = typeof value === 'string' ? value : String(value ?? '');
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += input[i];
    }
  }
  return cleaned.trim().slice(0, maxLength);
};

const logSecurityRejection = ({ code, ip, filename, size, mime, reason }) => {
  const numericSize = Number(size);
  const entry = {
    timestamp: new Date().toISOString(),
    code: stripControlChars(code || 'SECURITY_REJECTED', 64),
    ip: stripControlChars(ip || 'unknown', 64),
    filename: stripControlChars(filename || 'unknown', 120),
    size: Number.isFinite(numericSize) ? numericSize : null,
    mime: stripControlChars(mime || 'unknown', 120),
    reason: stripControlChars(reason || 'Rejected upload.', 240),
  };
  console.warn('[Upload Security]', JSON.stringify(entry));
};

const hasValidPdfMagic = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 5 &&
  buffer.subarray(0, 1024).includes(PDF_SIGNATURE);

const hasValidDocxMagic = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 4 &&
  buffer.subarray(0, 4).equals(ZIP_LOCAL_SIGNATURE);

const hasOle2Magic = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 8 &&
  buffer.subarray(0, 8).equals(OLE2_SIGNATURE);

const detectResumeFileType = (buffer, originalname = '', mimetype = '') => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ResumeSecurityError(
      400,
      'NO_TEXT_CONTENT',
      'The uploaded file is empty. Please upload a valid PDF or DOCX resume.'
    );
  }

  if (buffer.length > MAX_RESUME_BYTES) {
    throw new ResumeSecurityError(
      413,
      'FILE_TOO_LARGE',
      'Resume file exceeds the 5 MB limit.'
    );
  }

  const ext = path.extname(String(originalname || '')).toLowerCase();
  const mime = String(mimetype || '').split(';')[0].trim().toLowerCase();

  if (hasOle2Magic(buffer) || ext === '.doc') {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'Legacy .doc files are not supported for security reasons. Please save your resume as .docx or .pdf.'
    );
  }

  if (BLOCKED_LEGACY_EXTENSIONS.has(ext)) {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'Macro-enabled or legacy Word formats are not allowed. Please upload a standard .pdf or .docx resume.'
    );
  }

  let expectedType = null;
  if (ext === '.pdf') {
    expectedType = 'pdf';
  } else if (ext === '.docx') {
    expectedType = 'docx';
  } else if (!ext) {
    if (mime === 'application/pdf') {
      expectedType = 'pdf';
    } else if (mime === DOCX_MIME) {
      expectedType = 'docx';
    }
  }

  if (!expectedType) {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'Unsupported file format. Please upload a standard .pdf or .docx resume.'
    );
  }

  if (expectedType === 'pdf' && hasValidPdfMagic(buffer)) {
    return 'pdf';
  }

  if (expectedType === 'docx' && hasValidDocxMagic(buffer)) {
    return 'docx';
  }

  throw new ResumeSecurityError(
    400,
    'UNSUPPORTED_FORMAT',
    'File content does not match a valid PDF or DOCX document.'
  );
};

const stripPdfStreams = (rawLatin1) => {
  const parts = [];
  let cursor = 0;

  while (cursor < rawLatin1.length) {
    const idx = rawLatin1.indexOf('stream', cursor);
    if (idx === -1) {
      parts.push(rawLatin1.slice(cursor));
      break;
    }

    const prevChar = idx > 0 ? rawLatin1[idx - 1] : ' ';
    const afterIdx = idx + 6;
    const isPrevIdent = /[A-Za-z0-9_]/.test(prevChar);
    const nextChar = rawLatin1[afterIdx];
    const nextTwo = rawLatin1.slice(afterIdx, afterIdx + 2);
    const hasLineBreak = nextTwo === '\r\n' || nextChar === '\n' || nextChar === '\r';

    if (isPrevIdent || !hasLineBreak) {
      parts.push(rawLatin1.slice(cursor, afterIdx));
      cursor = afterIdx;
      continue;
    }

    parts.push(rawLatin1.slice(cursor, idx));
    const endIdx = rawLatin1.indexOf('endstream', afterIdx);
    if (endIdx === -1) {
      parts.push(' ');
      break;
    }
    parts.push(' ');
    cursor = endIdx + 9;
  }

  return parts.join('');
};

const decodePdfNameEscapes = (structure) =>
  structure.replace(/\/[A-Za-z0-9_#]+/g, (token) =>
    token.replace(/#([0-9a-fA-F]{2})/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
  );

const stripPdfUriStringValues = (structure) => {
  const parts = [];
  let cursor = 0;

  while (cursor < structure.length) {
    const matchIdx = structure.indexOf('/URI', cursor);
    if (matchIdx === -1) {
      parts.push(structure.slice(cursor));
      break;
    }

    const afterUri = matchIdx + 4;
    const nextChar = structure[afterUri] || '';
    if (/[A-Za-z0-9_]/.test(nextChar)) {
      parts.push(structure.slice(cursor, afterUri));
      cursor = afterUri;
      continue;
    }

    let pos = afterUri;
    while (pos < structure.length && /\s/.test(structure[pos])) {
      pos += 1;
    }

    if (structure[pos] !== '(') {
      parts.push(structure.slice(cursor, pos));
      cursor = pos;
      continue;
    }

    parts.push(structure.slice(cursor, pos));
    parts.push('()');
    pos += 1;
    let depth = 1;
    while (pos < structure.length && depth > 0) {
      const ch = structure[pos];
      if (ch === '\\') {
        pos += 2;
        continue;
      }
      if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
      }
      pos += 1;
    }
    cursor = pos;
  }

  return parts.join('');
};

const readPdfDictFromIndex = (text, startIndex) => {
  if (text.slice(startIndex, startIndex + 2) !== '<<') {
    return '';
  }
  let depth = 0;
  let pos = startIndex;
  while (pos < text.length - 1) {
    const pair = text.slice(pos, pos + 2);
    if (pair === '<<') {
      depth += 1;
      pos += 2;
      continue;
    }
    if (pair === '>>') {
      depth -= 1;
      pos += 2;
      if (depth === 0) {
        return text.slice(startIndex, pos);
      }
      continue;
    }
    pos += 1;
  }
  return text.slice(startIndex);
};

const findPdfObjectBody = (text, objNum, genNum) => {
  const regex = new RegExp(`(?:^|[\\r\\n\\s])${objNum}\\s+${genNum}\\s+obj\\b([\\s\\S]*?)\\bendobj\\b`);
  const match = regex.exec(text);
  return match ? match[1] : '';
};

const hasDangerousPdfTriggerAction = (normalizedStructure, keyRegex) => {
  const globalRegex = new RegExp(keyRegex.source, 'g');
  let match = globalRegex.exec(normalizedStructure);

  while (match !== null) {
    let pos = match.index + match[0].length;
    while (pos < normalizedStructure.length && /\s/.test(normalizedStructure[pos])) {
      pos += 1;
    }

    if (normalizedStructure.slice(pos, pos + 2) === '<<') {
      const dict = readPdfDictFromIndex(normalizedStructure, pos);
      if (DANGEROUS_PDF_ACTION_REGEX.test(dict)) {
        return true;
      }
    } else {
      const refMatch = /^(\d+)\s+(\d+)\s+R\b/.exec(normalizedStructure.slice(pos, pos + 32));
      if (refMatch) {
        const referencedBody = findPdfObjectBody(normalizedStructure, refMatch[1], refMatch[2]);
        if (DANGEROUS_PDF_ACTION_REGEX.test(referencedBody)) {
          return true;
        }
      }
    }

    match = globalRegex.exec(normalizedStructure);
  }

  return false;
};

const scanPdfSecurity = (buffer) => {
  const rawLatin1 = buffer.toString('latin1');
  const rawStructure = stripPdfStreams(rawLatin1);
  const withoutUriValues = stripPdfUriStringValues(rawStructure);
  const normalizedStructure = decodePdfNameEscapes(withoutUriValues);

  if (DANGEROUS_PDF_TOKEN_REGEX.test(normalizedStructure)) {
    throw new ResumeSecurityError(
      400,
      'SECURITY_REJECTED',
      'Security check failed: files containing embedded scripts, macros, or active payloads are not allowed.'
    );
  }

  if (
    hasDangerousPdfTriggerAction(normalizedStructure, /\/OpenAction\b/) ||
    hasDangerousPdfTriggerAction(normalizedStructure, /\/AA\b/)
  ) {
    throw new ResumeSecurityError(
      400,
      'SECURITY_REJECTED',
      'Security check failed: files containing embedded scripts, macros, or active payloads are not allowed.'
    );
  }
};

const extractPdfText = async (buffer) => {
  scanPdfSecurity(buffer);

  let pdfData;
  try {
    pdfData = await pdfParse(buffer, { max: MAX_RESUME_PAGES + 1 });
  } catch (err) {
    if (
      err?.name === 'PasswordException' ||
      /password/i.test(String(err?.message || ''))
    ) {
      throw new ResumeSecurityError(
        400,
        'ENCRYPTED_FILE',
        'This PDF is password-protected. Please upload an unlocked PDF or DOCX resume.'
      );
    }
    throw new ResumeSecurityError(
      400,
      'PARSE_FAILED',
      'Could not read the uploaded PDF. Please upload a valid, non-corrupted PDF with selectable text.'
    );
  }

  const pageCount = Number(pdfData?.numpages || 0);
  if (pageCount > MAX_RESUME_PAGES) {
    throw new ResumeSecurityError(
      400,
      'PAGE_LIMIT_EXCEEDED',
      'Resumes must be 10 pages or fewer. Please upload a concise resume document.'
    );
  }

  return {
    text: String(pdfData?.text || ''),
    pageCount,
    fileType: 'pdf',
  };
};

const findZipEocdOffset = (buffer) => {
  if (buffer.length < 22) {
    return -1;
  }
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let offset = buffer.length - 22; offset >= minOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === ZIP_EOCD_SIGNATURE) {
      const commentLen = buffer.readUInt16LE(offset + 20);
      if (offset + 22 + commentLen <= buffer.length) {
        return offset;
      }
    }
  }
  return -1;
};

const isUnsafeZipEntryName = (rawName) => {
  if (!rawName || rawName.includes('\0')) {
    return true;
  }
  if (rawName.startsWith('/') || rawName.startsWith('\\') || /^[A-Za-z]:/.test(rawName)) {
    return true;
  }
  const segments = rawName.replace(/\\/g, '/').split('/');
  return segments.some((seg) => seg === '..');
};

const isForbiddenDocxEntry = (normalizedLowerName) => {
  if (FORBIDDEN_DOCX_PATHS.some((pattern) => normalizedLowerName.includes(pattern))) {
    return true;
  }
  const ext = path.extname(normalizedLowerName);
  return DANGEROUS_ZIP_EXTENSIONS.has(ext);
};

const isRatioWithinLimit = (compressedSize, uncompressedSize) => {
  if (compressedSize <= 0) {
    return uncompressedSize === 0;
  }
  return uncompressedSize / compressedSize <= MAX_ZIP_COMPRESSION_RATIO;
};

const parseZipCentralDirectory = (buffer) => {
  const eocdOffset = findZipEocdOffset(buffer);
  if (eocdOffset === -1) {
    throw new ResumeSecurityError(
      400,
      'PARSE_FAILED',
      'Could not read the uploaded DOCX archive. Please upload a valid, non-corrupted DOCX resume.'
    );
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (totalEntries === 0xffff || centralDirOffset === 0xffffffff || centralDirSize === 0xffffffff) {
    throw new ResumeSecurityError(
      400,
      'ARCHIVE_LIMIT_EXCEEDED',
      'This DOCX archive exceeds supported safety limits.'
    );
  }

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new ResumeSecurityError(
      400,
      'ARCHIVE_LIMIT_EXCEEDED',
      'This DOCX archive contains too many embedded files.'
    );
  }

  const centralDirEnd = centralDirOffset + centralDirSize;
  if (centralDirOffset > eocdOffset || centralDirEnd > eocdOffset) {
    throw new ResumeSecurityError(
      400,
      'PARSE_FAILED',
      'Could not read the uploaded DOCX archive. Please upload a valid, non-corrupted DOCX resume.'
    );
  }

  const entries = [];
  let offset = centralDirOffset;
  let declaredTotalUncompressed = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (offset + 46 > centralDirEnd || buffer.readUInt32LE(offset) !== ZIP_CD_SIGNATURE) {
      throw new ResumeSecurityError(
        400,
        'PARSE_FAILED',
        'Could not read the uploaded DOCX archive. Please upload a valid, non-corrupted DOCX resume.'
      );
    }

    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);

    const recordEnd = offset + 46 + nameLen + extraLen + commentLen;
    if (recordEnd > centralDirEnd) {
      throw new ResumeSecurityError(
        400,
        'PARSE_FAILED',
        'Could not read the uploaded DOCX archive. Please upload a valid, non-corrupted DOCX resume.'
      );
    }

    if ((flags & 0x01) !== 0) {
      throw new ResumeSecurityError(
        400,
        'ENCRYPTED_FILE',
        'This DOCX file is password-protected or encrypted. Please upload an unlocked PDF or DOCX resume.'
      );
    }

    const rawName = buffer.toString('utf8', offset + 46, offset + 46 + nameLen);
    if (isUnsafeZipEntryName(rawName)) {
      throw new ResumeSecurityError(
        400,
        'SECURITY_REJECTED',
        'Security check failed: files containing unsafe archive paths are not allowed.'
      );
    }

    const normalizedName = rawName.replace(/\\/g, '/');
    const lowerName = normalizedName.toLowerCase();

    if (isForbiddenDocxEntry(lowerName)) {
      throw new ResumeSecurityError(
        400,
        'SECURITY_REJECTED',
        'Security check failed: files containing embedded scripts, macros, or active payloads are not allowed.'
      );
    }

    if (method !== 0 && method !== 8) {
      throw new ResumeSecurityError(
        400,
        'PARSE_FAILED',
        'Unsupported compression method inside DOCX archive.'
      );
    }

    if (uncompressedSize > MAX_ZIP_SINGLE_ENTRY) {
      throw new ResumeSecurityError(
        400,
        'ARCHIVE_LIMIT_EXCEEDED',
        'An embedded file inside this DOCX exceeds the maximum allowed uncompressed size.'
      );
    }

    declaredTotalUncompressed += uncompressedSize;
    if (declaredTotalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED) {
      throw new ResumeSecurityError(
        400,
        'ARCHIVE_LIMIT_EXCEEDED',
        'This DOCX archive expands beyond the allowed safety limit.'
      );
    }

    if (!isRatioWithinLimit(compressedSize, uncompressedSize)) {
      throw new ResumeSecurityError(
        400,
        'ARCHIVE_LIMIT_EXCEEDED',
        'This DOCX archive failed compression safety checks.'
      );
    }

    entries.push({
      name: normalizedName,
      lowerName,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    offset = recordEnd;
  }

  return entries;
};

const inflateZipEntry = (buffer, entry, state) => {
  const { localHeaderOffset, compressedSize, method } = entry;
  if (
    localHeaderOffset + 30 > buffer.length ||
    buffer.readUInt32LE(localHeaderOffset) !== ZIP_LFH_SIGNATURE
  ) {
    throw new ResumeSecurityError(
      400,
      'PARSE_FAILED',
      'Could not read an entry from the uploaded DOCX archive.'
    );
  }

  const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
  const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + compressedSize;

  if (dataStart < localHeaderOffset || dataEnd > buffer.length) {
    throw new ResumeSecurityError(
      400,
      'PARSE_FAILED',
      'Could not read an entry from the uploaded DOCX archive.'
    );
  }

  const compressedSlice = buffer.subarray(dataStart, dataEnd);
  let inflated;

  if (method === 0) {
    inflated = compressedSlice;
  } else {
    try {
      inflated = zlib.inflateRawSync(compressedSlice, {
        maxOutputLength: MAX_ZIP_SINGLE_ENTRY,
      });
    } catch (err) {
      if (err?.code === 'ERR_BUFFER_TOO_LARGE' || err instanceof RangeError) {
        throw new ResumeSecurityError(
          400,
          'ARCHIVE_LIMIT_EXCEEDED',
          'This DOCX archive expands beyond the allowed safety limit.'
        );
      }
      throw new ResumeSecurityError(
        400,
        'PARSE_FAILED',
        'Could not decompress the uploaded DOCX archive.'
      );
    }
  }

  if (inflated.length > MAX_ZIP_SINGLE_ENTRY) {
    throw new ResumeSecurityError(
      400,
      'ARCHIVE_LIMIT_EXCEEDED',
      'An embedded file inside this DOCX exceeds the maximum allowed uncompressed size.'
    );
  }

  if (!isRatioWithinLimit(compressedSize, inflated.length)) {
    throw new ResumeSecurityError(
      400,
      'ARCHIVE_LIMIT_EXCEEDED',
      'This DOCX archive failed compression safety checks.'
    );
  }

  state.actualTotalUncompressed += inflated.length;
  if (state.actualTotalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED) {
    throw new ResumeSecurityError(
      400,
      'ARCHIVE_LIMIT_EXCEEDED',
      'This DOCX archive expands beyond the allowed safety limit.'
    );
  }

  return inflated.toString('utf8');
};

const decodeXmlEntities = (value) =>
  value.replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,
    (match, entity) => {
      if (entity === 'amp') return '&';
      if (entity === 'lt') return '<';
      if (entity === 'gt') return '>';
      if (entity === 'quot') return '"';
      if (entity === 'apos') return "'";
      if (entity.startsWith('#x')) {
        const codePoint = Number.parseInt(entity.slice(2), 16);
        if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
          return String.fromCodePoint(codePoint);
        }
        return match;
      }
      if (entity.startsWith('#')) {
        const codePoint = Number.parseInt(entity.slice(1), 10);
        if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
          return String.fromCodePoint(codePoint);
        }
        return match;
      }
      return match;
    }
  );

const readXmlAttribute = (tag, attrName) => {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = regex.exec(tag);
  if (!match) {
    return '';
  }
  return decodeXmlEntities(match[1] ?? match[2] ?? '');
};

const validateDocxRelationships = (relsXml) => {
  const tagRegex = /<Relationship\b[^>]*>/gi;
  let match = tagRegex.exec(relsXml);

  while (match !== null) {
    const tag = match[0];
    const targetMode = readXmlAttribute(tag, 'TargetMode').trim().toLowerCase();

    if (targetMode === 'external') {
      const relType = readXmlAttribute(tag, 'Type').trim().toLowerCase();
      const target = readXmlAttribute(tag, 'Target').trim();
      const isAllowedHyperlink =
        relType.includes('/hyperlink') && /^(?:https?:\/\/|mailto:)/i.test(target);

      if (!isAllowedHyperlink) {
        throw new ResumeSecurityError(
          400,
          'SECURITY_REJECTED',
          'Security check failed: files containing external templates, objects, or unsafe links are not allowed.'
        );
      }
    }

    match = tagRegex.exec(relsXml);
  }
};

const extractTextFromWordXml = (xml) => {
  const structured = xml
    .replace(/<w:tab\b[^>]*\/>/gi, '\t')
    .replace(/<w:br\b[^>]*\/>/gi, '\n')
    .replace(/<w:cr\b[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<\/w:tc>/gi, ' | ')
    .replace(/<[^>]+>/g, '');

  const decoded = decodeXmlEntities(structured);
  return decoded
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]*\n[ \t]*\|[ \t]*/g, ' | ')
    .replace(/[ \t]+\|/g, ' |')
    .replace(/\|[ \t]+\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const shouldInflateDocxEntry = (lowerName) =>
  lowerName === '[content_types].xml' ||
  lowerName === 'word/document.xml' ||
  /^word\/header\d*\.xml$/.test(lowerName) ||
  /^word\/footer\d*\.xml$/.test(lowerName) ||
  lowerName.endsWith('.rels');

const extractDocxText = (buffer) => {
  const entries = parseZipCentralDirectory(buffer);
  const inflateState = { actualTotalUncompressed: 0 };
  const inflatedFiles = new Map();

  for (const entry of entries) {
    if (shouldInflateDocxEntry(entry.lowerName)) {
      inflatedFiles.set(entry.lowerName, inflateZipEntry(buffer, entry, inflateState));
    }
  }

  const contentTypesXml = inflatedFiles.get('[content_types].xml');
  if (!contentTypesXml) {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'File content does not match a valid PDF or DOCX document.'
    );
  }

  for (const [, xmlContent] of inflatedFiles) {
    if (/<!DOCTYPE\b|<!ENTITY\b/i.test(xmlContent)) {
      throw new ResumeSecurityError(
        400,
        'SECURITY_REJECTED',
        'Security check failed: unsafe XML declarations are not allowed.'
      );
    }
  }

  if (/macroenabled/i.test(contentTypesXml)) {
    throw new ResumeSecurityError(
      400,
      'SECURITY_REJECTED',
      'Security check failed: macro-enabled Word documents are not allowed.'
    );
  }

  if (!contentTypesXml.toLowerCase().includes('wordprocessingml.document.main+xml')) {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'File content does not match a valid PDF or DOCX document.'
    );
  }

  const documentXml = inflatedFiles.get('word/document.xml');
  if (!documentXml) {
    throw new ResumeSecurityError(
      400,
      'UNSUPPORTED_FORMAT',
      'File content does not match a valid PDF or DOCX document.'
    );
  }

  for (const [lowerName, xmlContent] of inflatedFiles) {
    if (lowerName.endsWith('.rels')) {
      validateDocxRelationships(xmlContent);
    }
  }

  const headerKeys = [...inflatedFiles.keys()]
    .filter((name) => /^word\/header\d*\.xml$/.test(name))
    .sort();
  const footerKeys = [...inflatedFiles.keys()]
    .filter((name) => /^word\/footer\d*\.xml$/.test(name))
    .sort();

  const sections = [];
  for (const key of headerKeys) {
    const headerText = extractTextFromWordXml(inflatedFiles.get(key));
    if (headerText) sections.push(headerText);
  }

  const bodyText = extractTextFromWordXml(documentXml);
  if (bodyText) sections.push(bodyText);

  for (const key of footerKeys) {
    const footerText = extractTextFromWordXml(inflatedFiles.get(key));
    if (footerText) sections.push(footerText);
  }

  return {
    text: sections.join('\n\n'),
    pageCount: null,
    fileType: 'docx',
  };
};

const extractAndValidateResumeDocument = async (file, { ip } = {}) => {
  try {
    const fileType = detectResumeFileType(file?.buffer, file?.originalname, file?.mimetype);
    const extracted =
      fileType === 'pdf'
        ? await extractPdfText(file.buffer)
        : extractDocxText(file.buffer);

    const collapsedLength = extracted.text.replace(/\s+/g, ' ').trim().length;
    if (collapsedLength < MIN_EXTRACTED_TEXT_CHARS) {
      throw new ResumeSecurityError(
        400,
        'NO_TEXT_CONTENT',
        'We could not extract enough readable text from this file. Please upload a text-based PDF or DOCX resume, not a scanned image.'
      );
    }

    return extracted;
  } catch (err) {
    if (err instanceof ResumeSecurityError) {
      logSecurityRejection({
        code: err.code,
        ip,
        filename: file?.originalname,
        size: file?.size ?? (Buffer.isBuffer(file?.buffer) ? file.buffer.length : null),
        mime: file?.mimetype,
        reason: err.message,
      });
    }
    throw err;
  }
};

module.exports = {
  MAX_RESUME_BYTES,
  MAX_RESUME_PAGES,
  MAX_ZIP_ENTRIES,
  MAX_ZIP_TOTAL_UNCOMPRESSED,
  MAX_ZIP_SINGLE_ENTRY,
  MAX_ZIP_COMPRESSION_RATIO,
  MIN_EXTRACTED_TEXT_CHARS,
  DOCX_MIME,
  BLOCKED_LEGACY_EXTENSIONS,
  ResumeSecurityError,
  logSecurityRejection,
  detectResumeFileType,
  scanPdfSecurity,
  extractPdfText,
  extractDocxText,
  extractAndValidateResumeDocument,
};
