// Two-step sign-in codes, encryption of the authenticator keys and the audit log's redaction.
import assert from 'node:assert/strict';
import test from 'node:test';
import { diff } from '../../../server/src/lib/auditDiff.js';
import { hashPassword, needsRehash, verifyPassword } from '../../../server/src/lib/password.js';
import { seal, unseal } from '../../../server/src/lib/secretBox.js';
import { base32Decode, base32Encode, hotp, matchTotp, newRecoveryCodes, hashRecoveryCode, looksLikeRecoveryCode } from '../../../server/src/lib/totp.js';

const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

test('[TOTP-01] codes match the RFC 6238 test values', () => {
  assert.equal(RFC_SECRET, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  const key = base32Decode(RFC_SECRET);
  const at = (seconds) => hotp(key, Math.floor(seconds / 30), 8);
  assert.deepEqual([59, 1111111109, 1234567890, 20000000000].map(at), ['94287082', '07081804', '89005924', '65353130']);
});

test('[TOTP-02] one step of clock drift is allowed, two are not, and a used step is refused', () => {
  const now = 59_000;
  assert.equal(matchTotp(RFC_SECRET, '287082', { now }), 1);
  assert.equal(matchTotp(RFC_SECRET, '287 082', { now: now + 30_000 }), 1);
  assert.equal(matchTotp(RFC_SECRET, '287082', { now: now + 90_000 }), null);
  assert.equal(matchTotp(RFC_SECRET, '287082', { now, usedStep: 1 }), null);
  for (const bad of ['28708', 'abcdef', '', undefined]) assert.equal(matchTotp(RFC_SECRET, bad, { now }), null);
});

test('[TOTP-03] recovery codes are random, recognised with or without dashes, and stored as hashes', () => {
  const codes = newRecoveryCodes();
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) assert.match(code, /^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$/);
  const loose = codes[0].toLowerCase().replace(/-/g, ' ');
  assert.ok(looksLikeRecoveryCode(loose));
  assert.equal(hashRecoveryCode(loose), hashRecoveryCode(codes[0]));
  assert.equal(looksLikeRecoveryCode('123456'), false);
});

test('[CRYPT-01] authenticator keys are encrypted and tampering or a different key is detected', () => {
  process.env.MFA_SECRET_KEY = 'k'.repeat(40);
  const sealed = seal('JBSWY3DPEHPK3PXP');
  assert.ok(!sealed.includes('JBSWY3DP'));
  assert.equal(unseal(sealed), 'JBSWY3DPEHPK3PXP');
  const parts = sealed.split('.');
  parts[3] = `${parts[3][0] === 'A' ? 'B' : 'A'}${parts[3].slice(1)}`;
  assert.throws(() => unseal(parts.join('.')));
  process.env.MFA_SECRET_KEY = 'z'.repeat(40);
  assert.throws(() => unseal(sealed));
  delete process.env.MFA_SECRET_KEY;
});

test('[AUTH-HASH-02] new hashes record their cost and old ones still verify', async () => {
  const hash = await hashPassword('a long password');
  assert.match(hash, /\$32768\$8\$3$/);
  assert.equal(needsRehash(hash), false);
  const { scryptSync } = await import('node:crypto');
  const legacy = `scrypt$abcd$${scryptSync('a long password', 'abcd', 64).toString('hex')}`;
  assert.equal(await verifyPassword('a long password', legacy), true);
  assert.equal(await verifyPassword('wrong', legacy), false);
  assert.equal(needsRehash(legacy), true);
});

test('[AUTH-HASH-03] a rolled-back app rejects new hashes, and a damaged entry matches nothing', async () => {
  const { scryptSync } = await import('node:crypto');
  const [, salt, hex] = (await hashPassword('a long password')).split('$'); // all the original code reads
  assert.equal(Buffer.from(hex, 'hex').length, 64);
  assert.notEqual(scryptSync('a long password', salt, 64).toString('hex'), hex);
  for (const damaged of ['scrypt$abcd$', 'scrypt$32768$8', 'set-here']) {
    assert.equal(await verifyPassword('anything', damaged), false, damaged);
  }
});

test('[AUDIT-01] only changed fields are recorded and secrets are never copied', () => {
  const before = { pricePaise: 100, name: 'A', passwordHash: 'x', address: ['1'] };
  const after = { pricePaise: 90, name: 'A', passwordHash: 'y', address: ['1'] };
  assert.deepEqual(diff(before, after), { pricePaise: [100, 90], passwordHash: ['[hidden]', '[hidden]'] });
  // the database gives re-saved list entries new ids; that alone is not a change
  assert.deepEqual(diff({ nibs: [{ _id: 1, code: 'F' }] }, { nibs: [{ _id: 2, code: 'F' }] }), {});
});
