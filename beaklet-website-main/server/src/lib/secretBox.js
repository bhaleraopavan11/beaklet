// Encrypts the authenticator keys before they reach the database, so a copy of the database alone is
// not enough to make sign-in codes. AES-256-GCM with a key made from MFA_SECRET_KEY.
import crypto from 'node:crypto';

let temporaryKey;
function key() {
  const configured = process.env.MFA_SECRET_KEY;
  if (configured) return configured.length >= 32 ? crypto.createHash('sha256').update(configured).digest() : null;
  // A throw-away database (npm run dev, tests) is forgotten at restart, so a throw-away key is enough.
  if (process.env.NODE_ENV !== 'production' && !process.env.MONGODB_URI) return (temporaryKey ||= crypto.randomBytes(32));
  return null;
}

export const canSeal = () => Boolean(key());

export function seal(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
}

export function unseal(sealed) {
  const [version, iv, tag, data] = String(sealed).split('.');
  if (version !== 'v1') throw new Error('Unknown secret format.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}
