// Where the old shop's data comes from: the WooCommerce REST API, or JSON files saved from it.
import fs from 'node:fs/promises';
import path from 'node:path';

const KINDS = {
  customers: { route: 'customers', query: { role: 'all' } },
  orders: { route: 'orders', query: { status: 'any' } },
  reviews: { route: 'products/reviews', query: { status: 'all' } },
};

/** Reads <folder>/customers.json, orders.json, reviews.json. A missing file just means "nothing of that kind". */
export function fileSource(folder) {
  return async (kind) => {
    let text;
    try {
      text = await fs.readFile(path.join(folder, `${kind}.json`), 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    let rows;
    try {
      rows = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      // The parser's own message quotes the file, which would put personal data on screen.
      throw new Error(`${kind}.json is not valid JSON.`);
    }
    if (!Array.isArray(rows)) throw new Error(`${kind}.json must contain a list ([...]).`);
    return rows;
  };
}

/** Reads every page from the live shop. Only ever sends GET: use a key with "Read" permission. */
export function restSource({ url, key, secret, fetchImpl = fetch }) {
  const base = new URL(url);
  // The key travels with every request, so never over plain http.
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) {
    throw new Error('WOO_URL must start with https://');
  }
  const headers = { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` };
  const root = `${base.href.replace(/\/+$/, '')}/wp-json/wc/v3/`;

  return async (kind) => {
    const { route, query } = KINDS[kind];
    const rows = [];
    for (let page = 1; ; page += 1) {
      const params = new URLSearchParams({ ...query, per_page: '100', page: String(page), orderby: kind === 'customers' ? 'id' : 'date', order: 'asc' });
      const res = await fetchImpl(`${root}${route}?${params}`, { headers, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`WooCommerce answered ${res.status} while reading ${kind}.`);
      const batch = await res.json();
      rows.push(...batch);
      if (batch.length === 0 || page >= Number(res.headers.get('x-wp-totalpages') || 1)) return rows;
    }
  };
}
