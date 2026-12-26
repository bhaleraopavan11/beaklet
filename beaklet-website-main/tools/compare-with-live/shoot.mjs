// Screenshot every page of a site, on a laptop and a phone, and save the text and any errors.
//   node shoot.mjs <address> <folder> [page,page] [laptop|phone]
//   node shoot.mjs https://beaklet.com shots/live
//   node shoot.mjs http://localhost:5173 shots/ours home,shop phone
// Only looks: on a real site every request that is not a plain read is blocked, and so are the
// statistics scripts, so these visits do not show up in the shop's numbers.
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { PAGES } from './pages.mjs';

const SIZES = {
  laptop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const TRACKERS = /google-analytics|googletagmanager|analytics\.google|clarity\.ms|facebook\.(com|net)|doubleclick|azurefd|wa\.me/i;
const AT_ONCE = 3; // per screen size; more makes a small live server slow

const [base, folder, pageList, onlySize] = process.argv.slice(2);
if (!base || !folder) {
  console.error('Use: node shoot.mjs <address> <folder> [page,page] [laptop|phone]');
  process.exit(1);
}
const names = pageList ? pageList.split(',') : Object.keys(PAGES);
const sizes = onlySize ? [onlySize] : Object.keys(SIZES);
if (names.some((n) => !PAGES[n]) || sizes.some((s) => !SIZES[s])) {
  console.error(`Pages: ${Object.keys(PAGES).join(', ')}. Sizes: ${Object.keys(SIZES).join(', ')}.`);
  process.exit(1);
}
const local = ['localhost', '127.0.0.1'].includes(new URL(base).hostname);
await fs.mkdir(folder, { recursive: true });

// Uses the Chrome already on the computer; CHROME_PATH points somewhere else if needed.
const where = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const browser = await chromium.launch(where);

async function shootPage(context, size, name) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  page.on('console', (m) => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && errors.push(m.text().slice(0, 160)));
  try {
    await page.goto(new URL(PAGES[name], base).href, { waitUntil: 'load', timeout: 30_000 });
    await page.waitForTimeout(1200);
    // Scroll to the bottom and back so that pictures loaded "when seen" are there.
    const measured = await page.evaluate(async () => {
      const height = () => document.documentElement.scrollHeight;
      const pause = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let y = 0; y < height(); y += 700) {
        window.scrollTo(0, y);
        await pause(60);
      }
      window.scrollTo(0, 0);
      await pause(400);
      return { height: height(), sidewaysScroll: document.documentElement.scrollWidth - window.innerWidth, title: document.title };
    });
    await page.screenshot({ path: `${folder}/${name}-${size}.png`, fullPage: true, timeout: 30_000 });
    await fs.writeFile(`${folder}/${name}-${size}.txt`, await page.evaluate(() => document.body.innerText));
    return { page: name, size, ...measured, errors };
  } catch (e) {
    return { page: name, size, failed: e.message.slice(0, 160) };
  } finally {
    await page.close();
  }
}

// Laptop and phone run side by side.
const report = (
  await Promise.all(
    sizes.map(async (size) => {
      const context = await browser.newContext({ ...SIZES[size], reducedMotion: 'reduce' });
      await context.route('**/*', (route) => {
        const request = route.request();
        const blocked = TRACKERS.test(request.url()) || (!local && !['GET', 'HEAD', 'OPTIONS'].includes(request.method()));
        return blocked ? route.abort() : route.continue();
      });
      const queue = [...names];
      const results = [];
      await Promise.all(
        Array.from({ length: AT_ONCE }, async () => {
          while (queue.length) results.push(await shootPage(context, size, queue.shift()));
        })
      );
      return results;
    })
  )
).flat();

report.sort((a, b) => `${a.page}${a.size}`.localeCompare(`${b.page}${b.size}`));
report.forEach((r) => console.log(JSON.stringify(r)));
await fs.writeFile(`${folder}/report${onlySize ? `-${onlySize}` : ''}.json`, JSON.stringify(report, null, 2));
await browser.close();
