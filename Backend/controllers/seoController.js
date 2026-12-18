const Twin = require('../models/Twin');

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedSitemapXml = null;
let sitemapCacheExpiresAt = 0;
let inFlightSitemapPromise = null;
let sitemapCacheEpoch = 0;

const resolvePublicSiteBaseUrl = () => {
  const configured =
    process.env.PUBLIC_SITE_URL || process.env.FRONTEND_URL || 'http://localhost:5173';
  return String(configured).trim().replace(/\/+$/, '');
};

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const formatUrlEntry = ({ loc, lastmod, changefreq, priority }) => {
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
  ];
  if (lastmod) {
    lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  }
  if (changefreq) {
    lines.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  }
  if (priority) {
    lines.push(`    <priority>${escapeXml(priority)}</priority>`);
  }
  lines.push('  </url>');
  return lines.join('\n');
};

const clearSitemapCache = () => {
  sitemapCacheEpoch += 1;
  cachedSitemapXml = null;
  sitemapCacheExpiresAt = 0;
};

const buildSitemapXml = async () => {
  const baseUrl = resolvePublicSiteBaseUrl();

  const staticEntries = [
    { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${baseUrl}/how-it-works`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${baseUrl}/about`, changefreq: 'monthly', priority: '0.7' },
  ];

  const indexableTwins = await Twin.findAll({
    where: { isIndexable: true, isActive: true },
    attributes: ['publicSlug', 'updatedAt'],
    order: [['updatedAt', 'DESC']],
    limit: 5000,
    raw: true,
  });

  const dynamicEntries = [];
  for (const row of indexableTwins) {
    const slug = typeof row?.publicSlug === 'string' ? row.publicSlug.trim() : '';
    if (!slug) continue;

    let lastmod = null;
    if (row.updatedAt) {
      const parsedDate = new Date(row.updatedAt);
      if (!Number.isNaN(parsedDate.getTime())) {
        lastmod = parsedDate.toISOString();
      }
    }

    dynamicEntries.push({
      loc: `${baseUrl}/twin/${encodeURIComponent(slug)}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.6',
    });
  }

  const allUrls = [...staticEntries, ...dynamicEntries].map(formatUrlEntry).join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    allUrls,
    '</urlset>',
  ].join('\n');
};

const getSitemapXml = async (req, res, next) => {
  try {
    if (cachedSitemapXml && Date.now() < sitemapCacheExpiresAt) {
      res.set('Content-Type', 'application/xml; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=300');
      return res.status(200).send(cachedSitemapXml);
    }

    if (!inFlightSitemapPromise) {
      const requestEpoch = sitemapCacheEpoch;
      inFlightSitemapPromise = buildSitemapXml()
        .then((xml) => {
          if (requestEpoch === sitemapCacheEpoch) {
            cachedSitemapXml = xml;
            sitemapCacheExpiresAt = Date.now() + SITEMAP_CACHE_TTL_MS;
          }
          return xml;
        })
        .finally(() => {
          inFlightSitemapPromise = null;
        });
    }

    const xml = await inFlightSitemapPromise;
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).send(xml);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getSitemapXml,
  clearSitemapCache,
};
