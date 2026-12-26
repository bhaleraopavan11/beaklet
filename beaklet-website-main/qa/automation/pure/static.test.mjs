// Static checks over the source tree: broken assets and links, basic accessibility, secrets, syntax.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { hiddenProducts } from '../../../server/src/data/hiddenProducts.js';
import { products } from '../../../server/src/data/products.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const walk = (dir) =>
  readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(dir, e.name);
    if (['node_modules', '.git', 'qa', 'dist', 'uploads'].includes(e.name)) return [];
    return e.isDirectory() ? walk(rel) : [rel];
  });
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const publicFile = (url) => existsSync(path.join(root, 'client/public', decodeURIComponent(url)));

test('[BASE-SYN-01] every server file parses', () => {
  for (const file of walk('server').filter((f) => f.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'pipe' });
  }
});

test('[FE-ASSET-01] every media file named in the code or catalogue exists', () => {
  const missing = [];
  for (const file of [...walk('client/src'), ...walk('server/src'), 'client/index.html']) {
    const text = read(file);
    for (const m of text.matchAll(/\/media\/[\w\-./%]+\.(?:png|jpe?g|webp|svg|gif|ico|mp4|webm|glb|mp3|ogg|m4a|wav|woff2?|json)\b/g)) {
      if (!publicFile(m[0])) missing.push(`${file}:${lineOf(text, m.index)} ${m[0]}`);
    }
  }
  for (const p of [...products, ...hiddenProducts]) {
    for (const url of [p.model3d, ...Object.values(p.images || {})].filter(Boolean)) {
      if (!publicFile(url)) missing.push(`catalogue ${p.slug} ${url}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('[FE-LINK-01] every hard-coded internal link has a page', () => {
  const routes = [
    /^\/$/, /^\/(shop|wishlist|cart|checkout|about|contact|faq|shipping-policy|refund-and-returns|terms-and-conditions|privacy-policy)\/?$/,
    /^\/product\/[^/]+\/?$/, /^\/(my-account|product-category|admin)(\/.*)?$/, /^\/order-placed\/[^/]+\/?$/, /^\/cart\/restore\/[^/]+$/,
    /^\/(api|media|uploads)\//,
  ];
  const broken = [];
  for (const file of walk('client/src').filter((f) => /\.(jsx|js)$/.test(f))) {
    const text = read(file);
    for (const m of text.matchAll(/(?:\bto|\bhref)=\{?["'](\/[^"']*)["']/g)) {
      const target = m[1].split(/[?#]/)[0] || '/';
      if (!routes.some((r) => r.test(target))) broken.push(`${file}:${lineOf(text, m.index)} ${m[1]}`);
    }
  }
  assert.deepEqual(broken, []);
});

/** The opening tag starting at `from`, skipping over braces and quotes (arrow functions contain ">"). */
function openingTag(text, from) {
  let depth = 0;
  let quote = '';
  for (let i = from; i < text.length; i += 1) {
    const c = text[i];
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth += 1;
    else if (c === '}') depth -= 1;
    else if (c === '>' && depth === 0) return text.slice(from, i + 1);
  }
  return text.slice(from);
}

test('[A11Y-01] every image has alternative text (empty for decoration)', () => {
  const missing = [];
  for (const file of walk('client/src').filter((f) => f.endsWith('.jsx'))) {
    const text = read(file);
    for (const m of text.matchAll(/<img(?=[\s/>])/g)) {
      const tag = openingTag(text, m.index);
      if (!/\salt=/.test(tag) && !tag.includes('{...')) missing.push(`${file}:${lineOf(text, m.index)}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('[A11Y-02] the page declares its language and allows zooming', () => {
  const html = read('client/index.html');
  assert.match(html, /<html lang="en"/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b/);
});

test('[SEC-SECRET-01] no live keys, database passwords or private keys are committed', () => {
  const patterns = [
    /rzp_live_[A-Za-z0-9]{8,}/g,
    /(?:mongodb(?:\+srv)?|smtps?):\/\/(?!USER:PASSWORD)[^\s:@/'"`]+:[^\s@/'"`]{3,}@/g,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
    /\b(?:ck|cs)_[a-f0-9]{32,}\b/g,
  ];
  const found = [];
  for (const file of walk('.').filter((f) => !/\.(png|jpe?g|webp|mp4|webm|glb|mp3|woff2?|ico)$|package-lock\.json$/i.test(f))) {
    const text = read(file);
    for (const re of patterns) for (const m of text.matchAll(re)) found.push(`${file}:${lineOf(text, m.index)}`);
  }
  assert.deepEqual(found, []);
});

test('[SEC-SECRET-02] secrets files and uploads are kept out of git and Docker images', () => {
  const git = read('.gitignore');
  const docker = read('.dockerignore');
  assert.match(git, /^\.env$/m);
  assert.match(git, /uploads/);
  assert.match(docker, /^(\*\*\/)?\.env/m);
});
