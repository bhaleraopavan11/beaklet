// Passwords are never stored: only a salted scrypt hash of them.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
// OWASP's 32 MB setting for scrypt. Hashes made with Node's defaults still work and are upgraded the
// next time their owner signs in.
const PARAMS = { N: 2 ** 15, r: 8, p: 3 };
const LEGACY = { N: 2 ** 14, r: 8, p: 1 };
// The work an older hash saves: LEGACY plus this costs the same as PARAMS.
const LEGACY_PADDING = { N: 2 ** 14, r: 8, p: 5 };
const MAX_MEMORY = 64 * 1024 * 1024;

export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200; // hashing a huge "password" would be an easy way to slow the server down

export const isPassword = (v) => typeof v === 'string' && v.length >= MIN_PASSWORD && v.length <= MAX_PASSWORD;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, KEY_LENGTH, { ...PARAMS, maxmem: MAX_MEMORY });
  return `scrypt$${salt}$${key.toString('hex')}$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}`;
}

/**
 * "scrypt$salt$hash$N$r$p", or the older "scrypt$salt$hash". The salt and hash stay in the old places, so that
 * a rolled-back app rejects a newer entry. (With the settings first it would accept any password.)
 */
function parse(stored) {
  const [, salt = '', hex = '', N, r, p] = String(stored).split('$');
  return N === undefined ? { ...LEGACY, salt, hex } : { N: Number(N), r: Number(r), p: Number(p), salt, hex };
}

export function needsRehash(stored) {
  const { N, r, p } = parse(stored);
  return N !== PARAMS.N || r !== PARAMS.r || p !== PARAMS.p;
}

// Used when there is no account, so that a wrong email takes as long as a wrong password.
const dummyHash = hashPassword(crypto.randomBytes(16).toString('hex'));

export async function verifyPassword(password, stored) {
  const { N, r, p, salt, hex } = parse(stored || (await dummyHash));
  const expected = Buffer.from(hex, 'hex');
  // A damaged entry must never match: two empty keys compare as equal, whatever was typed.
  if (expected.length !== KEY_LENGTH) return false;
  const typed = String(password).slice(0, MAX_PASSWORD);
  const actual = await scrypt(typed, salt, expected.length, { N, r, p, maxmem: MAX_MEMORY });
  // Older entries are quicker to check. Spend the difference, or response times would show which emails have one.
  if (stored && needsRehash(stored)) await scrypt(typed, salt, KEY_LENGTH, { ...LEGACY_PADDING, maxmem: MAX_MEMORY });
  return crypto.timingSafeEqual(actual, expected) && Boolean(stored);
}
