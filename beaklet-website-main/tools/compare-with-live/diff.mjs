// How far apart are two folders of screenshots?  node diff.mjs shots/live shots/ours [laptop|phone]
// For each page: both heights, the share of different pixels (top 6000px) and lines of text that are
// only on one side. Pictures with the differences marked go to <second folder>/diff/.
import fs from 'node:fs/promises';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const [left, right, size = ''] = process.argv.slice(2);
if (!left || !right) {
  console.error('Use: node diff.mjs <live folder> <our folder> [laptop|phone]');
  process.exit(1);
}
const out = path.join(right, 'diff');
await fs.mkdir(out, { recursive: true });

const readPng = async (file) => PNG.sync.read(await fs.readFile(file));
const readLines = async (file) =>
  new Set((await fs.readFile(file, 'utf8')).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean));

function crop(image, width, height) {
  const part = new PNG({ width, height });
  PNG.bitblt(image, part, 0, 0, width, height, 0, 0);
  return part;
}

const theirs = new Set(await fs.readdir(right));
for (const file of (await fs.readdir(left)).sort()) {
  if (!file.endsWith(`${size}.png`) || !theirs.has(file)) continue;
  const [a, b] = await Promise.all([readPng(path.join(left, file)), readPng(path.join(right, file))]);
  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height, 6000);
  const marked = new PNG({ width, height });
  const changed = pixelmatch(crop(a, width, height).data, crop(b, width, height).data, marked.data, width, height, { threshold: 0.15 });
  await fs.writeFile(path.join(out, file), PNG.sync.write(marked));

  const text = file.replace(/\.png$/, '.txt');
  const [x, y] = await Promise.all([readLines(path.join(left, text)), readLines(path.join(right, text))]);
  console.log(
    file.padEnd(24),
    `heights ${a.height} / ${b.height}`.padEnd(24),
    `${((100 * changed) / width / height).toFixed(1)}%`,
    'MISSING',
    JSON.stringify([...x].filter((line) => !y.has(line)).slice(0, 8)),
    'EXTRA',
    JSON.stringify([...y].filter((line) => !x.has(line)).slice(0, 8))
  );
}
