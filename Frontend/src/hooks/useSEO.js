import { useEffect } from 'react';

const DEFAULT_SITE_NAME = 'Digital Twin';
const DEFAULT_TITLE = 'Digital Twin — AI Resume Analyzer & Interactive Career Proxy';
const DEFAULT_DESCRIPTION =
  'Transform your static 5 MB PDF resume into an interactive 3D skill constellation, a 24/7 resume-grounded AI recruiter chat at /twin/:slug, and a live printable A4 Resume Builder.';
const DEFAULT_OG_IMAGE = '/og-preview.png';

export const getSiteBaseUrl = () => {
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL
      ? String(import.meta.env.VITE_SITE_URL)
      : '';
  const originFallback =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  return (configured || originFallback).replace(/\/+$/, '');
};

const normalizePath = (rawPath) => {
  const fallbackPath =
    typeof window !== 'undefined' && window.location?.pathname
      ? window.location.pathname
      : '/';
  const candidate = String(rawPath || fallbackPath)
    .split('?')[0]
    .split('#')[0]
    .trim();
  if (!candidate || candidate === '/') {
    return '/';
  }
  const withLeadingSlash = candidate.startsWith('/') ? candidate : `/${candidate}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
};

const resolveOgImageUrl = (baseUrl, ogImage) => {
  const target = String(ogImage || DEFAULT_OG_IMAGE).trim() || DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(target)) {
    return target;
  }
  const cleanPath = target.startsWith('/') ? target : `/${target}`;
  return baseUrl ? `${baseUrl}${cleanPath}` : cleanPath;
};

const upsertMeta = (attrName, attrValue, content) => {
  if (typeof document === 'undefined' || !document.head) return;
  const selector = `meta[${attrName}="${attrValue}"]`;
  let tag = document.head.querySelector(selector);
  if (!content) {
    if (tag) tag.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
};

const clearSeoJsonLd = () => {
  if (typeof document === 'undefined' || !document.head) return;
  document.head
    .querySelectorAll('script[type="application/ld+json"][data-seo-jsonld="true"]')
    .forEach((node) => node.remove());
};

const serializeJsonLd = (jsonLd, noindex) => {
  if (!jsonLd || noindex) return '';
  try {
    return JSON.stringify(jsonLd).replace(/</g, '\\u003c');
  } catch {
    return '';
  }
};

export function useSEO({
  title,
  description,
  path,
  noindex = false,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  canonicalPath,
  jsonLd = null,
} = {}) {
  const serializedJsonLd = serializeJsonLd(jsonLd, noindex);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return undefined;

    const resolvedTitle = String(title || DEFAULT_TITLE).trim() || DEFAULT_TITLE;
    const resolvedDescription =
      String(description || DEFAULT_DESCRIPTION).trim() || DEFAULT_DESCRIPTION;
    const baseUrl = getSiteBaseUrl();
    const normalizedRoutePath = normalizePath(path);
    const normalizedCanonicalPath = normalizePath(canonicalPath || normalizedRoutePath);
    const resolvedOgImage = resolveOgImageUrl(baseUrl, ogImage);
    const resolvedOgUrl = baseUrl
      ? `${baseUrl}${noindex ? normalizedRoutePath : normalizedCanonicalPath}`
      : noindex
        ? normalizedRoutePath
        : normalizedCanonicalPath;

    document.title = resolvedTitle;

    upsertMeta('name', 'description', resolvedDescription);
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', DEFAULT_SITE_NAME);
    upsertMeta('property', 'og:title', resolvedTitle);
    upsertMeta('property', 'og:description', resolvedDescription);
    upsertMeta('property', 'og:url', resolvedOgUrl);
    upsertMeta('property', 'og:image', resolvedOgImage);
    upsertMeta('property', 'og:image:alt', resolvedTitle);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', resolvedTitle);
    upsertMeta('name', 'twitter:description', resolvedDescription);
    upsertMeta('name', 'twitter:image', resolvedOgImage);

    const existingCanonical = document.head.querySelector('link[rel="canonical"]');
    if (noindex) {
      if (existingCanonical) {
        existingCanonical.remove();
      }
    } else {
      const canonicalHref = baseUrl
        ? `${baseUrl}${normalizedCanonicalPath}`
        : normalizedCanonicalPath;
      if (existingCanonical) {
        existingCanonical.setAttribute('href', canonicalHref);
      } else {
        const canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        canonicalLink.setAttribute('href', canonicalHref);
        document.head.appendChild(canonicalLink);
      }
    }

    clearSeoJsonLd();
    if (serializedJsonLd && !noindex) {
      const jsonLdScript = document.createElement('script');
      jsonLdScript.type = 'application/ld+json';
      jsonLdScript.setAttribute('data-seo-jsonld', 'true');
      jsonLdScript.textContent = serializedJsonLd;
      document.head.appendChild(jsonLdScript);
    }

    return () => {
      clearSeoJsonLd();
    };
  }, [title, description, path, noindex, ogType, ogImage, canonicalPath, serializedJsonLd]);
}

export default useSEO;
