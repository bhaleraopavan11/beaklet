// Time-based one-time codes (RFC 6238, as used by Google Authenticator, Microsoft Authenticator,
// 1Password …) and one-use recovery codes, with only Node's crypto.
import crypto from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const STEP_SECONDS = 30;

export function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0x1fff;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text) {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of String(text).replace(/[\s=-]/g, '').toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error('Not a base32 secret.');
    value = ((value << 5) | index) & 0x1fff;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function hotp(key, counter, digits = 6) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac('sha1', key).update(message).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
}

export const stepAt = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

/**
 * The time step whose code was typed, or null. One step either side is allowed for phone clocks that are
 * slightly off. Steps up to `usedStep` are refused, so a code cannot be used twice.
 */
export function matchTotp(secret, code, { now = Date.now(), usedStep = -1 } = {}) {
  const typed = String(code ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(typed)) return null;
  const key = base32Decode(secret);
  const current = stepAt(now);
  for (const step of [current, current - 1, current + 1]) {
    if (step > usedStep && crypto.timingSafeEqual(Buffer.from(hotp(key, step)), Buffer.from(typed))) return step;
  }
  return null;
}

export const newSecret = () => base32Encode(crypto.randomBytes(20));

export const otpauthUrl = (secret, account, issuer = 'Beaklet admin') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}` +
  `&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

const normalise = (code) => String(code ?? '').replace(/[\s-]/g, '').toUpperCase();
export const looksLikeRecoveryCode = (code) => /^[A-Z2-7]{16}$/.test(normalise(code));
export const hashRecoveryCode = (code) => crypto.createHash('sha256').update(normalise(code)).digest('hex');

/** Codes like "ABCD-EFGH-JKLM-NPQR" (80 random bits each), shown once; only their hashes are stored. */
export const newRecoveryCodes = (count = 10) =>
  Array.from({ length: count }, () => base32Encode(crypto.randomBytes(10)).match(/.{4}/g).join('-'));
