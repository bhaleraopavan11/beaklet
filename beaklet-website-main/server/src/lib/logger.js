// One place for server messages. In production each line is JSON, which hosts can search and alert on.
// Anything that looks like a secret is hidden before it is written.
import { hideSecrets } from './security.js';

const SECRET_KEYS = /password|secret|token|authorization|cookie|signature|recovery|api_?key|key_?id/i;

function clean(value, depth = 0) {
  if (typeof value === 'string') return hideSecrets(value);
  if (!value || typeof value !== 'object' || depth > 4) return value;
  if (value instanceof Error) return { name: value.name, message: hideSecrets(value.message), stack: hideSecrets(value.stack || '') };
  if (typeof value.toJSON === 'function') return clean(value.toJSON(), depth + 1);
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => clean(v, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? '[hidden]' : clean(v, depth + 1)]));
}

export function formatLine(level, message, fields = {}, { json = process.env.NODE_ENV === 'production', time = new Date() } = {}) {
  const safe = clean(fields);
  if (json) return JSON.stringify({ time: time.toISOString(), level, message: hideSecrets(message), ...safe });
  const extra = Object.keys(safe).length ? ` ${JSON.stringify(safe)}` : '';
  return `[${level}] ${hideSecrets(message)}${extra}`;
}

export const logger = {
  info: (message, fields) => console.log(formatLine('info', message, fields)),
  warn: (message, fields) => console.warn(formatLine('warn', message, fields)),
  error: (message, fields) => console.error(formatLine('error', message, fields)),
};
