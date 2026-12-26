// Quick look: a few pages on desktop and phone, with console errors and screenshots.
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startShop } from './browser-shop.mjs';

const out = process.argv[2] || '.';
const shop = await startShop();
const browser = await chromium.launch();
for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ viewport, isMobile: label === 'phone', hasTouch: label === 'phone' });
  await shop.attach(context);
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  for (const [name, url] of [['home', '/'], ['shop', '/shop/'], ['product', '/product/beaklet-kyoto/']]) {
    problems.length = 0;
    await page.goto(shop.origin + url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, `smoke-${label}-${name}.png`) });
    console.log(label, name, await page.title(), JSON.stringify(problems.slice(0, 8)));
  }
  await context.close();
}
await browser.close();
await shop.stop();
process.exit(0);
