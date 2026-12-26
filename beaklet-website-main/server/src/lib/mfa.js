// The second step of admin sign-in: an authenticator code or a one-use recovery code.
import { User } from '../models/User.js';
import { HttpError } from './http.js';
import { logger } from './logger.js';
import { unseal } from './secretBox.js';
import { hashRecoveryCode, looksLikeRecoveryCode, matchTotp } from './totp.js';

export const MFA_FIELDS = '+mfa.secret +mfa.pendingSecret +mfa.recoveryCodes +mfa.lastStep +mfa.failures +mfa.lockedUntil';
export const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

const refuse = (message, status = 400) => new HttpError(status, message, { code: message });

async function useTotp(user, code) {
  let step;
  try {
    step = matchTotp(unseal(user.mfa.secret), code, { usedStep: user.mfa.lastStep ?? -1 });
  } catch (err) {
    logger.error('authenticator key cannot be read: was MFA_SECRET_KEY changed?', { error: err });
    throw refuse('Authenticator codes cannot be checked. Use a recovery code.');
  }
  if (step === null) return false;
  // Conditional, so the same code sent twice at once is accepted only once.
  const used = await User.updateOne(
    { _id: user._id, $or: [{ 'mfa.lastStep': { $lt: step } }, { 'mfa.lastStep': null }] },
    { $set: { 'mfa.lastStep': step, 'mfa.failures': 0 } }
  );
  return used.modifiedCount > 0;
}

async function useRecoveryCode(user, code) {
  const hash = hashRecoveryCode(code);
  const used = await User.updateOne(
    { _id: user._id, 'mfa.recoveryCodes': hash },
    { $pull: { 'mfa.recoveryCodes': hash }, $set: { 'mfa.failures': 0 } }
  );
  return used.modifiedCount > 0;
}

/**
 * Check the second step for a user loaded with MFA_FIELDS. Each code works once. After 5 wrong codes the
 * second step is locked for 15 minutes, however many places the guesses come from.
 * Returns 'totp' or 'recovery'; otherwise throws.
 */
export async function checkSecondFactor(user, code) {
  if (user.mfa?.lockedUntil > new Date()) throw refuse('Too many wrong codes. Please wait 15 minutes and try again.', 429);
  const recovery = looksLikeRecoveryCode(code);
  if (recovery ? await useRecoveryCode(user, code) : await useTotp(user, code)) return recovery ? 'recovery' : 'totp';

  const after = await User.findByIdAndUpdate(user._id, { $inc: { 'mfa.failures': 1 } }, { returnDocument: 'after' }).select('+mfa.failures');
  if (after?.mfa?.failures >= MAX_FAILURES) {
    await User.updateOne({ _id: user._id }, { $set: { 'mfa.lockedUntil': new Date(Date.now() + LOCK_MS), 'mfa.failures': 0 } });
  }
  throw refuse('That code is not right. Check the time on your phone, or use a recovery code.');
}
