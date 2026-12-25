export const getSafeInternalRedirect = (rawPath) => {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (
    !trimmed ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('\r') ||
    trimmed.includes('\n')
  ) {
    return null;
  }
  return trimmed;
};

