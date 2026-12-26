// What leaves the server or browser: logs, CSV exports, emails, search-engine tags and analytics.
import assert from 'node:assert/strict';
import test from 'node:test';
import { render } from '../../../server/src/emails/layout.js';
import { templates } from '../../../server/src/emails/templates.js';
import { csvCell, ordersCsv } from '../../../server/src/lib/csv.js';
import { readCheckout } from '../../../server/src/lib/orderInput.js';
import { hideSecrets } from '../../../server/src/lib/security.js';
import { renderPage } from '../../../server/src/seo/html.js';
import { availability, productSchema } from '../../../server/src/seo/jsonld.js';
import { PAGES, PRIVATE_SECTIONS } from '../../../server/src/seo/pages.js';

test('[LOG-01] private keys in links are blanked before logging', () => {
  for (const url of [
    '/order-placed/BK-1001?token=SeCrEt_123',
    '/api/orders/BK-1001/invoice.pdf?token=SeCrEt_123',
    '/my-account/reset-password/?token=SeCrEt_123',
    '/cart/restore/SeCrEt_123',
    '/api/carts/restore/SeCrEt_123',
    '/api/carts/unsubscribe/SeCrEt_123',
  ]) {
    assert.ok(!hideSecrets(url).includes('SeCrEt_123'), url);
  }
});

test('[CSV-01] spreadsheet formulas typed by customers are neutralised', () => {
  for (const value of ['=HYPERLINK("http://x","y")', '+1+1', '-2+3', '@SUM(A1)', '\t=1']) {
    assert.match(csvCell(value), /^"?'/, value);
  }
  const csv = ordersCsv([{ number: 'BK-1', customer: { name: '=cmd|calc', email: 'a@b.co' }, note: '@evil', lines: [] }]);
  assert.ok(!/(^|,)"?[=+@-]/m.test(csv.slice(csv.indexOf('\r\n') + 2)));
});

const store = { storeName: 'Beaklet', storeEmail: 'shop@example.com', address: [] };
function customerEmail(order) {
  const data = { order: { number: 'BK-1001', lines: [], shipping: { firstName: 'A' }, customer: { email: 'a@b.co' }, ...order } };
  return render({ ...templates.order_received({ data, ctx: { store, baseUrl: 'https://shop.example' } }), footer: '', baseUrl: 'https://shop.example' });
}

test('[MAIL-01] HTML typed by a customer is shown as text in emails', () => {
  const { html } = customerEmail({ shipping: { firstName: '<img src=x onerror=alert(1)>' }, note: '<script>x</script>' });
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<script>x'));
});

test('[MAIL-02] http and www links in a customer note are removed from customer emails', () => {
  const { text } = customerEmail({ note: 'see https://evil.example/a and www.evil.example/b' });
  assert.ok(!text.includes('evil.example'));
});

test('[MAIL-03] links without http or www never reach customer emails (mail apps make them clickable)', () => {
  const firstName = 'Visit evil-name.com';
  const shipping = { firstName, lastName: 'R', line1: '1 St', city: 'Pune', state: 'Maharashtra', pincode: '411001', phone: '9876543210' };
  let checkoutAccepts = true;
  try {
    readCheckout({ customer: { email: 'victim@example.com' }, shipping, paymentMethod: 'cod' });
  } catch {
    checkoutAccepts = false;
  }
  const { text } = customerEmail({ shipping: checkoutAccepts ? shipping : { firstName: 'A' }, note: 'Claim your refund at evil-refund.com/claim' });
  assert.deepEqual(['evil-name.com', 'evil-refund.com'].filter((domain) => text.includes(domain)), []);
});

test('[SEO-01] product and review text cannot break out of the page head', () => {
  const hostile = '</title></script><script>alert(1)</script>';
  const jsonLd = productSchema({
    product: { name: hostile, pricePaise: 100 },
    url: 'https://s/p',
    images: [],
    description: hostile,
    rating: { count: 1, average: 5, latest: [{ name: hostile, text: hostile, rating: 5, createdAt: 0 }] },
  });
  const html = renderPage('<html><head><title>x</title></head><body></body></html>', { title: hostile, description: hostile, jsonLd: [jsonLd] });
  assert.ok(!html.includes('<script>alert'));
});

test('[SEO-02] search results show the right availability', () => {
  assert.deepEqual(
    [{ comingSoon: true }, { trackStock: true, stock: 0 }, { inStock: false }, { preOrder: { enabled: true } }, {}].map(availability),
    ['OutOfStock', 'OutOfStock', 'OutOfStock', 'PreOrder', 'InStock']
  );
});

test('[SEO-03] private pages are never indexed or listed in the sitemap', () => {
  for (const section of PRIVATE_SECTIONS) assert.equal(section.noindex, true, section.prefix);
  for (const [path, page] of Object.entries(PAGES)) {
    if (PRIVATE_SECTIONS.some((s) => path.startsWith(s.prefix))) assert.ok(page.noindex && !page.sitemap, path);
  }
});

test('[PRIV-01] analytics tools never load on a private order link', async () => {
  const scripts = [];
  globalThis.window = { location: { pathname: '/order-placed/BK-1001', search: '?token=abc', origin: 'https://s' } };
  globalThis.document = { createElement: () => ({}), head: { appendChild: (el) => scripts.push(el.src) } };
  globalThis.fetch = async () => new Response(JSON.stringify({ analytics: { gaId: 'G-QA', metaPixelId: '1', clarityId: 'c' } }));
  const { track } = await import('../../../client/src/lib/analytics.js');
  track('page_view', {});
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(scripts, []);

  globalThis.window.location = { pathname: '/shop/', search: '', origin: 'https://s' };
  track('page_view', {});
  assert.equal(scripts.length, 3, 'control: tools load on public pages');
});
