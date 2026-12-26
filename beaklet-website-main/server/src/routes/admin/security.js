// Two-step sign-in for the signed-in admin: set up, turn off, new recovery codes.
import { Router } from 'express';
import { sendEmail } from '../../emails/index.js';
import { audit } from '../../lib/audit.js';
import { authLimiter, hashToken, readSessionToken } from '../../lib/auth.js';
import { HttpError, str, wrap } from '../../lib/http.js';
import { checkSecondFactor, MFA_FIELDS } from '../../lib/mfa.js';
import { verifyPassword } from '../../lib/password.js';
import { canSeal, seal, unseal } from '../../lib/secretBox.js';
import { hashRecoveryCode, matchTotp, newRecoveryCodes, newSecret, otpauthUrl } from '../../lib/totp.js';
import { Session } from '../../models/Session.js';
import { User } from '../../models/User.js';

const router = Router();
const limit = authLimiter(20);
const required = () => process.env.ADMIN_MFA_REQUIRED === 'true';

const me = (req) => User.findById(req.user._id).select(MFA_FIELDS);
const fail = (field, message) => {
  throw new HttpError(400, message, { [field]: message });
};

async function confirmPassword(user, password) {
  if (!(await verifyPassword(typeof password === 'string' ? password : '', user.passwordHash))) fail('password', 'Your password is not correct.');
}

const record = (req, user, action) => audit(req, action, 'user', user._id, { label: user.email });
// Sent to the admin's own address: a change they did not make should not go unnoticed.
const tell = (user, changed) => void sendEmail('account_changed', { to: user.email, data: { firstName: user.firstName, changed } });

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get(
  '/',
  wrap(async (req, res) => {
    const user = await me(req);
    res.json({
      enabled: Boolean(user.mfa?.enabled),
      recoveryCodesLeft: user.mfa?.recoveryCodes?.length || 0,
      required: required(),
      available: canSeal(),
    });
  })
);

router.post(
  '/mfa/setup',
  limit,
  wrap(async (req, res) => {
    const user = await me(req);
    await confirmPassword(user, req.body?.password);
    if (!canSeal()) throw new HttpError(409, 'Two-step sign-in needs MFA_SECRET_KEY in the server settings.');
    if (user.mfa?.enabled) throw new HttpError(409, 'Two-step sign-in is already on. Turn it off first to change phones.');
    const secret = newSecret();
    await User.updateOne({ _id: user._id }, { $set: { 'mfa.pendingSecret': seal(secret) } });
    res.json({ secret, otpauthUrl: otpauthUrl(secret, user.email) });
  })
);

router.post(
  '/mfa/enable',
  limit,
  wrap(async (req, res) => {
    const user = await me(req);
    if (user.mfa?.enabled) throw new HttpError(409, 'Two-step sign-in is already on.');
    if (!user.mfa?.pendingSecret) fail('code', 'Start the set-up again.');
    const step = matchTotp(unseal(user.mfa.pendingSecret), req.body?.code);
    if (step === null) fail('code', 'That code is not right. Check the time on your phone and try the next code.');
    const recoveryCodes = newRecoveryCodes();
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          'mfa.enabled': true,
          'mfa.secret': user.mfa.pendingSecret,
          'mfa.recoveryCodes': recoveryCodes.map(hashRecoveryCode),
          'mfa.lastStep': step,
          'mfa.failures': 0,
        },
        $unset: { 'mfa.pendingSecret': 1, 'mfa.lockedUntil': 1 },
      }
    );
    // Other devices must sign in again, this time with a code.
    await Session.deleteMany({ user: user._id, tokenHash: { $ne: hashToken(readSessionToken(req)) } });
    await record(req, user, 'admin.mfa_enabled');
    tell(user, 'two-step sign-in');
    res.json({ recoveryCodes });
  })
);

router.post(
  '/mfa/disable',
  limit,
  wrap(async (req, res) => {
    const user = await me(req);
    await confirmPassword(user, req.body?.password);
    if (!user.mfa?.enabled) throw new HttpError(409, 'Two-step sign-in is already off.');
    if (required()) throw new HttpError(409, 'Two-step sign-in is required for admins of this shop.');
    await checkSecondFactor(user, str(req.body?.code, 40));
    await User.updateOne(
      { _id: user._id },
      {
        $set: { 'mfa.enabled': false },
        $unset: { 'mfa.secret': 1, 'mfa.pendingSecret': 1, 'mfa.recoveryCodes': 1, 'mfa.lastStep': 1, 'mfa.lockedUntil': 1 },
      }
    );
    await record(req, user, 'admin.mfa_disabled');
    tell(user, 'two-step sign-in');
    res.json({ ok: true });
  })
);

router.post(
  '/mfa/recovery-codes',
  limit,
  wrap(async (req, res) => {
    const user = await me(req);
    await confirmPassword(user, req.body?.password);
    if (!user.mfa?.enabled) throw new HttpError(409, 'Turn two-step sign-in on first.');
    await checkSecondFactor(user, str(req.body?.code, 40));
    const recoveryCodes = newRecoveryCodes();
    await User.updateOne({ _id: user._id }, { $set: { 'mfa.recoveryCodes': recoveryCodes.map(hashRecoveryCode) } });
    await record(req, user, 'admin.recovery_codes_replaced');
    tell(user, 'recovery codes');
    res.json({ recoveryCodes });
  })
);

export default router;
