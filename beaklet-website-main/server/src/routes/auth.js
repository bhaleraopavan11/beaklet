// Register, log in and out, forgotten password. Answers never say whether an email has an account.
import { Router } from 'express';
import { sendEmail } from '../emails/index.js';
import { audit } from '../lib/audit.js';
import { authLimiter, byEmail, createPasswordLink, createSession, endSession, hashToken, inviteAccount } from '../lib/auth.js';
import { HttpError, isEmail, str, wrap } from '../lib/http.js';
import { logger } from '../lib/logger.js';
import { checkSecondFactor, MFA_FIELDS } from '../lib/mfa.js';
import { linkGuestOrders } from '../lib/orderService.js';
import { hashPassword, isPassword, MIN_PASSWORD, needsRehash, verifyPassword } from '../lib/password.js';
import { LoginLink, Session } from '../models/Session.js';
import { User } from '../models/User.js';

const router = Router();

function emailFrom(body) {
  const email = str(body?.email, 200).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.', { email: 'Please enter a valid email address.' });
  return email;
}

// Sent in the background so that known and unknown addresses are answered equally fast.
async function sendResetLink(user) {
  const link = await createPasswordLink(user, 1);
  await sendEmail('password_reset', { to: user.email, data: { link, firstName: user.firstName } });
}
// At most 5 of these emails an hour to one address, whoever asks. Beyond that we answer the same but send nothing.
const inboxLimit = authLimiter(5, 60 * 60 * 1000, { ...byEmail, standardHeaders: false, handler: (_req, res) => res.json({ ok: true }) });
const inBackground = (promise) => promise.catch((err) => console.error(`[auth] email not sent: ${err.message}`));

router.post(
  '/register',
  authLimiter(5, 60 * 60 * 1000),
  inboxLimit,
  wrap(async (req, res) => {
    const email = emailFrom(req.body);
    // All in the background, so that the time taken does not tell whether the address was known.
    inBackground(
      inviteAccount(email).then(({ user, created }) => {
        // Already registered: help the real owner get in, without telling the person at the keyboard.
        if (!created) return sendResetLink(user);
      })
    );
    res.json({ ok: true });
  })
);

router.post(
  '/login',
  authLimiter(10),
  authLimiter(30, undefined, { ...byEmail, skipSuccessfulRequests: true }),
  wrap(async (req, res) => {
    // str() turns anything that is not plain text (e.g. {"$gt":""}) into an empty string.
    const email = str(req.body?.email, 200).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = email ? await User.findOne({ email }).select(MFA_FIELDS) : null;
    const ok = await verifyPassword(password, user?.passwordHash);
    const isAdmin = user?.role === 'admin';
    const record = (action, details) => audit(req, action, 'user', user._id, { label: user.email, actor: user, changes: details });
    if (!ok) {
      if (isAdmin) await record('admin.login_failed', { step: 'password' });
      throw new HttpError(401, 'Incorrect email or password.');
    }

    // Asked only after the password is right, so it does not reveal which accounts use it.
    let secondStep;
    if (isAdmin && user.mfa?.enabled) {
      const code = str(req.body.code, 40);
      if (!code) {
        const message = 'Enter the 6-digit code from your authenticator app, or a recovery code.';
        throw new HttpError(401, message, { code: message });
      }
      try {
        secondStep = await checkSecondFactor(user, code);
      } catch (err) {
        await record('admin.login_failed', { step: 'code' });
        throw err.status === 400 ? new HttpError(401, err.message, err.details) : err;
      }
    }

    if (needsRehash(user.passwordHash)) {
      const passwordHash = await hashPassword(password);
      await User.updateOne({ _id: user._id }, { passwordHash }).catch((err) => logger.error('password hash not upgraded', { error: err }));
    }
    await createSession(res, user, req.body.remember === true);
    if (isAdmin) await record('admin.login', { twoStep: secondStep || false });
    res.json({ user: user.toPublic() });
  })
);

router.post(
  '/logout',
  wrap(async (req, res) => {
    await endSession(req, res);
    res.json({ ok: true });
  })
);

router.get('/me', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ user: req.user ? req.user.toPublic() : null });
});

router.post(
  '/forgot',
  authLimiter(5, 60 * 60 * 1000),
  inboxLimit,
  wrap(async (req, res) => {
    const user = await User.findOne({ email: emailFrom(req.body) });
    if (user) inBackground(sendResetLink(user));
    res.json({ ok: true });
  })
);

// Set a password using the emailed link, then sign in.
router.post(
  '/reset',
  authLimiter(10),
  wrap(async (req, res) => {
    const { password } = req.body || {};
    // Checked first, so that a too-short password does not use up the link.
    if (!isPassword(password)) {
      const message = `Please choose a password of at least ${MIN_PASSWORD} characters.`;
      throw new HttpError(400, message, { password: message });
    }
    // Finding and deleting in one step makes the link work only once.
    const link = await LoginLink.findOneAndDelete({ tokenHash: hashToken(str(req.body.token, 200)), expiresAt: { $gt: new Date() } });
    const user = link && (await User.findById(link.user));
    // A link proves the inbox it was sent to. If the account's address has changed since, it proves nothing.
    if (!user || user.email !== link.email) throw new HttpError(400, 'This link has expired or has already been used. Please ask for a new one.');

    user.passwordHash = await hashPassword(password);
    user.emailVerified = true; // only the owner of the inbox could have opened the link
    await user.save();
    await Session.deleteMany({ user: user._id });
    // A linking problem must not undo the password change.
    await linkGuestOrders(user).catch((err) => console.error(`[auth] past orders not linked: ${err.message}`));
    // The emailed link proves the inbox only: an admin with two-step sign-in still has to give a code.
    if (user.role === 'admin' && user.mfa?.enabled) return res.json({ user: null, signInRequired: true });
    await createSession(res, user);
    res.json({ user: user.toPublic() });
  })
);

export default router;
