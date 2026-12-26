// What search engines get: titles, structured data, sitemap, redirects, and safe escaping.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import express from 'express';
import { connectDb, disconnectDb } from '../src/db.js';
import { Product } from '../src/models/Product.js';
import { Review } from '../src/models/Review.js';
import { seedProducts } from '../src/seed.js';
import { seoRoutes, sendPage } from '../src/seo/index.js';

const SITE = 'https://shop.example';
// A stand-in for the built React page (tests must not depend on a client build).
const FIXTURE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Beaklet</title>
    <meta name="description" content="old" />
  </head>
  <body><div id="root"></div></body>
</html>`;

let server;
let base;
let folder;

before(async () => {
  delete process.env.MONGODB_URI;
  process.env.NODE_ENV = 'test';
  process.env.PUBLIC_URL = `${SITE}/`;
  await connectDb();
  await seedProducts({ quiet: true });

  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'bk-seo-'));
  await fs.writeFile(path.join(folder, 'index.html'), FIXTURE);
  const app = express();
  app.use(seoRoutes);
  app.get('*', sendPage(path.join(folder, 'index.html')));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await disconnectDb();
  await fs.rm(folder, { recursive: true, force: true });
});

async function get(address) {
  const res = await fetch(base + address, { redirect: 'manual' });
  return { status: res.status, location: res.headers.get('location'), robots: res.headers.get('x-robots-tag'), text: await res.text() };
}
const jsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));

test('home has one title, one description, a canonical address and the Organization', async () => {
  const { status, text } = await get('/');
  assert.equal(status, 200);
  assert.equal(text.match(/<title>/g).length, 1);
  assert.equal(text.match(/name="description"/g).length, 1);
  assert.match(text, /<title>Beaklet<\/title>/);
  assert.match(text, /rel="canonical" href="https:\/\/shop\.example\/"/);
  assert.match(text, /property="og:image" content="https:\/\/shop\.example\/media\//);
  assert.equal(jsonLd(text)[0]['@type'], 'Organization');
});

test('a fixed page carries the wording of the old site', async () => {
  const { text } = await get('/refund-and-returns/');
  assert.match(text, /<title>Refund &amp; Returns – Beaklet<\/title>/);
});

test('a product page has price, availability, approved reviews only, and noscript text', async () => {
  const product = await Product.findOne({ slug: 'beaklet-kyoto' });
  const review = { product: product._id, email: 'a@example.com', rating: 4 };
  await Review.create({ ...review, name: 'Shown', text: 'Lovely </script><script>alert(1)</script>', status: 'approved' });
  await Review.create({ ...review, name: 'Waiting', text: 'not yet', rating: 1 });

  const { text } = await get('/product/beaklet-kyoto/');
  const [data] = jsonLd(text);
  assert.equal(data.offers.price, '3753.00');
  assert.equal(data.offers.availability, 'https://schema.org/InStock');
  assert.equal(data.offers.url, `${SITE}/product/beaklet-kyoto/`);
  assert.deepEqual(data.aggregateRating, { '@type': 'AggregateRating', ratingValue: 4, reviewCount: 1 });
  assert.equal(data.review[0].reviewBody, 'Lovely </script><script>alert(1)</script>');
  assert.ok(!text.includes('<script>alert(1)'), 'a review must not be able to add a script');
  assert.match(text, /<noscript><h1>Beaklet Kyoto<\/h1>/);
  assert.match(text, /og:type" content="product"/);
});

test('product words typed in the admin screen are escaped, "$" included', async () => {
  await Product.updateOne(
    { slug: 'beaklet-hornbill' },
    { $set: { name: 'A "<b>" $& pen', shortDescription: '"><img src=x>', trackStock: true, stock: 0 } }
  );
  const { text } = await get('/product/beaklet-hornbill/');
  assert.ok(!text.includes('<img src=x>') && !text.includes('<b>'));
  assert.match(text, /<title>A &quot;&lt;b&gt;&quot; \$&amp; pen – Beaklet<\/title>/);
  assert.equal(jsonLd(text)[0].offers.availability, 'https://schema.org/OutOfStock');
});

test('unknown addresses and drafts answer 404 with the app', async () => {
  for (const address of ['/nope/', '/nope', '/product/beaklet-mumbai/', '/product/none/']) {
    const res = await get(address);
    assert.equal(res.status, 404, address);
    assert.match(res.text, /Page not found/);
    assert.match(res.text, /<div id="root">/);
  }
});

test('private pages are kept out of search results', async () => {
  for (const address of ['/cart/', '/checkout/', '/admin/orders/', '/my-account/lost-password/', '/order-placed/BK-1001/']) {
    const res = await get(address);
    assert.equal(res.status, 200, address);
    assert.equal(res.robots, 'noindex', address);
    assert.ok(!res.text.includes('rel="canonical"'), address);
  }
});

test('one address per page, keeping the query, and never a jump to another site', async () => {
  assert.equal((await get('/shop')).location, '/shop/');
  assert.equal((await get('/checkout?coupon=DOUL15')).location, '/checkout/?coupon=DOUL15');
  const sneaky = await get('//evil.example/..%2f');
  assert.ok(!sneaky.location?.startsWith('//'));
  assert.ok(!(await get('//shop')).location.startsWith('//'));
});

test('old WordPress addresses lead somewhere useful', async () => {
  const cases = {
    '/product-category/city-edition/': '/shop/',
    '/feed/': '/',
    '/wp-login.php': '/my-account/',
    '/wp-login.php?action=lostpassword': '/my-account/lost-password/',
    '/wp-admin/': '/admin/',
    '/wp-sitemap.xml': '/sitemap.xml',
    '/wp-content/uploads/2026/09/map-kyoto-print.jpg': '/media/img/map-kyoto-print.jpg',
    '/?s=kyoto': '/shop/',
  };
  for (const [from, to] of Object.entries(cases)) assert.equal((await get(from)).location, to, from);
});

test('robots.txt and the sitemap use PUBLIC_URL and list only published products', async () => {
  const robots = (await get('/robots.txt')).text;
  for (const closed of ['/admin', '/cart', '/checkout', '/my-account', '/order-placed']) {
    assert.ok(robots.includes(`Disallow: ${closed}\n`), closed);
  }
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`));
  const map = (await get('/sitemap.xml')).text;
  assert.ok(map.includes(`<loc>${SITE}/product/beaklet-kyoto/</loc>`));
  assert.ok(map.includes(`<loc>${SITE}/faq/</loc>`));
  assert.ok(!map.includes('mumbai') && !map.includes('checkout'));
  assert.equal(map.match(/product\/gift-box\//g).length, 1);
});
