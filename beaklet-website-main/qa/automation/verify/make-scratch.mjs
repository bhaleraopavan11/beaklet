// For machines where npm cannot make workspace links (the sandbox this project was hardened in):
// writes %TEMP%/beaklet-verify/package.json listing every dependency of the project at its lockfile
// version, installed flat, plus the tools the QA harness uses. Then:
//   node qa/automation/verify/make-scratch.mjs
//   cd $env:TEMP\beaklet-verify; npm install --no-audit --no-fund
//   & qa\automation\verify\sync-scratch.ps1        (copies the sources to beaklet-verify\app)
// On a normal machine just use `npm ci` in the project instead.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const lock = read('package-lock.json').packages;

const dependencies = {};
for (const workspace of ['', 'client', 'server']) {
  const manifest = read(join(workspace, 'package.json'));
  for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
    const entry = lock[`${workspace}/node_modules/${name}`] || lock[`node_modules/${name}`];
    dependencies[name] = entry.version;
  }
}
Object.assign(dependencies, {
  '@napi-rs/canvas': '*',
  'axe-core': '4.14.1',
  mingo: '7.2.8',
  'pdfjs-dist': '^4',
  'playwright-core': '1.66.1',
  '@playwright/test': '1.66.1',
  'react-test-renderer': '18.3.1',
});

const scratch = join(tmpdir(), 'beaklet-verify');
mkdirSync(scratch, { recursive: true });
writeFileSync(join(scratch, 'package.json'), `${JSON.stringify({ name: 'beaklet-scratch', private: true, dependencies }, null, 2)}\n`);
console.log(`${Object.keys(dependencies).length} dependencies written to ${join(scratch, 'package.json')}`);
