// Writes the right <head> into the React app's index.html. Everything here can come from the
// admin screen or from customers' reviews, so all of it is escaped.

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

// Inside <script> HTML entities are not read, and "</script>" in a review would end the block early.
// Writing < > & as \u003c etc. keeps the JSON identical and harmless.
export const jsonForScript = (data) =>
  JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

function headTags({ title, description, url, image, type = 'website', noindex, jsonLd = [] }) {
  const meta = (attr, key, value) => (value ? `<meta ${attr}="${key}" content="${escapeHtml(value)}" />` : '');
  return [
    meta('name', 'robots', noindex ? 'noindex, follow' : 'max-image-preview:large'),
    url && !noindex ? `<link rel="canonical" href="${escapeHtml(url)}" />` : '',
    meta('property', 'og:site_name', 'Beaklet'),
    meta('property', 'og:locale', 'en_IN'),
    meta('property', 'og:type', type),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'),
    ...jsonLd.map((block) => `<script type="application/ld+json">${jsonForScript(block)}</script>`),
  ]
    .filter(Boolean)
    .join('\n    ');
}

/**
 * Put one page's details into the built index.html.
 * The replacements are functions because a "$" in a product text would otherwise be read as a pattern.
 */
export function renderPage(template, page) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>\s*/i, '');
  const head = `<title>${escapeHtml(page.title)}</title>\n    <meta name="description" content="${escapeHtml(page.description)}" />\n    ${headTags(page)}\n  `;
  html = html.replace(/<\/head>/i, () => `${head}</head>`);
  if (page.noscript) html = html.replace(/<body[^>]*>/i, (body) => `${body}\n    <noscript>${page.noscript}</noscript>`);
  return html;
}
