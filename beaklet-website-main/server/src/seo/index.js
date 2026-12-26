// What search engines and link previews see. The shop is a React app, so without this every
// address would look like the same empty page called "Beaklet".
import fs from 'node:fs/promises';
import { Router } from 'express';
import { wrap } from '../lib/http.js';
import { getSettings } from '../lib/settings.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { escapeHtml, renderPage } from './html.js';
import { organization, productSchema } from './jsonld.js';
import { DEFAULT_DESCRIPTION, DEFAULT_IMAGE, NOT_FOUND, PAGES, PRIVATE_SECTIONS, titleFor } from './pages.js';
import { redirects } from './redirects.js';

// Always from the settings file, never from the Host header: anyone can send any Host, and it
// would end up in canonical links and in the sitemap.
const siteUrl = () => (process.env.PUBLIC_URL || 'http://localhost:5173').replace(/\/+$/, '');
const absolute = (path) => (!path || /^https?:\/\//i.test(path) ? path : `${siteUrl()}${encodeURI(path)}`);

/** Search results cut text off around here; end on a whole word. */
function shorten(text, max = 155) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

const publishedProducts = () => Product.find({ status: 'published' }).sort({ order: 1 }).lean();

async function ratingFor(productId) {
  const match = { product: productId, status: 'approved' };
  const [[totals], latest] = await Promise.all([
    Review.aggregate([{ $match: match }, { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } }]),
    Review.find(match).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  return totals ? { count: totals.count, average: Math.round(totals.average * 10) / 10, latest } : null;
}

// ---------------------------------------------------------------- robots and sitemap

export const seoRoutes = Router();
seoRoutes.use(redirects);

seoRoutes.get('/robots.txt', (_req, res) => {
  // /api stays open on purpose: Google runs the React app and needs the product data to draw the page.
  const closed = PRIVATE_SECTIONS.map((s) => `Disallow: ${s.prefix.slice(0, -1)}`);
  res.type('text/plain').send(['User-agent: *', ...closed, '', `Sitemap: ${siteUrl()}/sitemap.xml`, ''].join('\n'));
});

seoRoutes.get(
  '/sitemap.xml',
  wrap(async (_req, res) => {
    const urls = new Map(Object.entries(PAGES).filter(([, p]) => p.sitemap).map(([path]) => [path, null]));
    for (const p of await publishedProducts()) urls.set(`/product/${p.slug}/`, p.updatedAt);
    const entries = [...urls].map(([path, updated]) => {
      const lastmod = updated ? `<lastmod>${new Date(updated).toISOString()}</lastmod>` : '';
      return `  <url><loc>${escapeHtml(absolute(path))}</loc>${lastmod}</url>`;
    });
    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`);
  })
);

// ---------------------------------------------------------------- the pages themselves

const fixedPage = (path, info) => ({
  status: 200,
  title: titleFor(info.name),
  description: info.description,
  url: absolute(path),
  image: absolute(DEFAULT_IMAGE),
  noindex: info.noindex,
});

const notFound = () => ({ status: 404, title: titleFor(NOT_FOUND.name), description: DEFAULT_DESCRIPTION, noindex: true });

async function productPage(slug, path) {
  const product = await Product.findOne({ slug, status: 'published' }).lean();
  if (!product) return notFound();
  const images = [...new Set([product.images?.pdp, product.images?.main, product.images?.cover].filter(Boolean))].map(absolute);
  const fixed = PAGES[path]; // the gift box has its own wording
  const description = fixed?.description || shorten(product.shortDescription || product.tagline) || DEFAULT_DESCRIPTION;
  const rating = product.reviewsEnabled === false ? null : await ratingFor(product._id);
  const price = product.pricePaise > 0 ? `₹${(product.pricePaise / 100).toLocaleString('en-IN')} including GST` : '';
  return {
    status: 200,
    title: titleFor(fixed?.name || product.name),
    description,
    url: absolute(path),
    image: images[0] || absolute(DEFAULT_IMAGE),
    type: 'product',
    jsonLd: [productSchema({ product, url: absolute(path), images, description, rating })],
    // For readers without JavaScript (some crawlers and link checkers).
    noscript: [
      `<h1>${escapeHtml(product.name)}</h1>`,
      `<p>${escapeHtml(product.shortDescription || product.tagline)}</p>`,
      price ? `<p>${escapeHtml(price)}</p>` : '',
      '<p><a href="/shop/">See all Beaklets</a></p>',
    ].join(''),
  };
}

/** Which page is this address? `path` always ends with "/". */
async function describe(path) {
  const section = PRIVATE_SECTIONS.find((s) => path.startsWith(s.prefix));
  if (section) return fixedPage(path, section);

  const slug = /^\/product\/([a-z0-9-]+)\/$/.exec(path)?.[1];
  if (slug) return productPage(slug, path);

  if (!Object.hasOwn(PAGES, path)) return notFound();
  const page = fixedPage(path, PAGES[path]);
  if (path === '/') page.jsonLd = [organization(siteUrl(), await getSettings())];
  return page;
}

/** Answer any page address with index.html, carrying that page's own title, description and status. */
export function sendPage(indexHtmlPath) {
  let template; // the built file does not change while the server runs

  return wrap(async (req, res) => {
    template ??= await fs.readFile(indexHtmlPath, 'utf8');
    // Collapse leading slashes first: "//evil.com" in a redirect would send people to another site.
    const raw = req.path.replace(/^\/{2,}/, '/');
    const path = raw.endsWith('/') ? raw : `${raw}/`;

    let page;
    try {
      page = await describe(path);
    } catch (err) {
      // The database is unreachable: still hand over the app, but tell search engines to come back later.
      console.error('[seo]', err.message);
      return res.status(503).type('html').send(template);
    }

    // The old site's addresses end in "/". One address per page keeps search results from splitting.
    const looksLikeFile = /\.[a-z0-9]+$/i.test(raw);
    if (page.status === 200 && raw !== path && !looksLikeFile) {
      const query = req.originalUrl.slice(req.originalUrl.indexOf('?'));
      return res.redirect(301, req.originalUrl.includes('?') ? `${path}${query}` : path);
    }

    if (page.noindex) res.set('X-Robots-Tag', 'noindex');
    res.set('Cache-Control', 'no-cache');
    return res.status(page.status).type('html').send(renderPage(template, page));
  });
}
