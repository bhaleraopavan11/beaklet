// Runs a command and records command, working directory, output and exit code in qa/logs/<name>.log.
// Usage (from the project root): node qa/automation/evidence.mjs <name> <command...>
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [name, ...command] = process.argv.slice(2);
if (!name || command.length === 0) {
  console.error('usage: node qa/automation/evidence.mjs <name> <command...>');
  process.exit(2);
}

mkdirSync(join(root, 'qa', 'logs'), { recursive: true });
const log = createWriteStream(join(root, 'qa', 'logs', `${name}.log`));
const started = Date.now();
log.write(`command: ${command.join(' ')}\ncwd: ${process.cwd()}\nstarted: ${new Date(started).toISOString()}\n\n`);

const child = spawn(command.join(' '), { shell: true, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
for (const stream of ['stdout', 'stderr']) {
  child[stream].on('data', (data) => {
    process[stream].write(data);
    log.write(data);
  });
}
child.on('close', (code) => {
  log.end(`\nexit code: ${code}\nduration: ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
  process.exitCode = code ?? 1;
});
