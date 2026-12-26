// Proves QA did not change the application: compares this project with a fresh copy of the original.
// New files are expected only under qa/ (and node_modules/ or client/dist after installing and building).
//   node qa/automation/verify/unchanged.mjs <freshly-extracted-original>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../../../', import.meta.url));
const original = path.resolve(process.argv[2] || '');
const skip = /^(qa|node_modules|client[\\/]dist)([\\/]|$)/;

const files = (root) =>
  new Map(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.relative(root, path.join(e.parentPath, e.name)))
      .filter((rel) => !skip.test(rel))
      .map((rel) => [rel, createHash('sha256').update(readFileSync(path.join(root, rel))).digest('hex')])
  );

const before = files(original);
const after = files(project);
const changed = [...before].filter(([rel, hash]) => after.has(rel) && after.get(rel) !== hash).map(([rel]) => rel);
const missing = [...before.keys()].filter((rel) => !after.has(rel));
const added = [...after.keys()].filter((rel) => !before.has(rel));
console.log(`original files: ${before.size}\nchanged: ${changed.length}\nmissing: ${missing.length}\nadded outside qa/: ${added.length}`);
for (const [label, list] of Object.entries({ changed, missing, added })) for (const rel of list) console.log(`${label}: ${rel}`);
process.exitCode = changed.length || missing.length || added.length ? 1 : 0;
