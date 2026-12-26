// The signed-in customer's own orders, addresses and details.
import { Router } from 'express';
import { sendEmail } from '../emails/index.js';
import { authLimiter, hashToken, readSessionToken, requireUser } from '../lib/auth.js';
import { HttpError, isEmail, str, wrap } from '../lib/http.js';
import { hasLink } from '../lib/links.js';
import { isPhone } from '../lib/orderInput.js';
import { publicOrder } from '../lib/orderViews.js';
import { hashPassword, isPassword, MIN_PASSWORD, verifyPassword } from '../lib/password.js';
import { Order } from '../models/Order.js';
import { LoginLink, Session } from '../models/Session.js';
import { User } from '../models/User.js';

const router = Router();
router.use(requireUser, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get(
  '/orders',
  wrap(async (req, res) => {
    // publicOrder leaves out what belongs to the shop only: private notes, payment ids, token hashes.
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ items: orders.map(publicOrder) });
  })
);

const ADDRESS_FIELDS = { firstName: 80, lastName: 80, line1: 200, line2: 200, city: 80, state: 80, pincode: 10, phone: 20 };
const NO_LINK_FIELDS = ['firstName', 'lastName', 'line1', 'line2', 'city']; // these appear in emails
const addresses = (user) => ({ shipping: user.shipping || null, billing: user.billing || null });

router.get('/addresses', (req, res) => res.json(addresses(req.user)));

router.put(
  '/addresses',
  wrap(async (req, res) => {
    const problems = {};
    const changes = {};
    for (const kind of ['shipping', 'billing']) {
      const input = req.body?.[kind];
      if (!input || typeof input !== 'object') continue;
      const address = { country: 'IN' };
      for (const [field, max] of Object.entries(ADDRESS_FIELDS)) {
        address[field] = str(input[field], max);
        if (!address[field] && field !== 'line2') problems[`${kind}.${field}`] = 'This field is required.';
        if (NO_LINK_FIELDS.includes(field) && hasLink(address[field])) problems[`${kind}.${field}`] = 'Please leave out web links.';
      }
      if (address.pincode && !/^[1-9][0-9]{5}$/.test(address.pincode)) problems[`${kind}.pincode`] = 'Please enter a 6-digit PIN code.';
      if (address.phone && !isPhone(address.phone, 15)) problems[`${kind}.phone`] = 'Please enter a valid phone number.';
      changes[kind] = address;
    }
    if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);
    req.user.set(changes);
    await req.user.save();
    res.json(addresses(req.user));
  })
);

// PUT /details { firstName, lastName, email, currentPassword?, newPassword? }
router.put(
  '/details',
  authLimiter(20),
  wrap(async (req, res) => {
    const body = req.body || {};
    const user = await User.findById(req.user._id);
    const previousEmail = user.email;
    const email = str(body.email, 200).toLowerCase() || user.email;
    const newPassword = body.newPassword || '';
    const emailChanges = email !== user.email;
    const fail = (field, message) => {
      throw new HttpError(400, message, { [field]: message });
    };

    if (!isEmail(email)) fail('email', 'Please enter a valid email address.');
    // Names are greeted in emails: no links, or the account could be used to mail them to anyone.
    for (const field of ['firstName', 'lastName']) if (hasLink(str(body[field], 80))) fail(field, 'Please leave out web links.');
    if (newPassword && !isPassword(newPassword)) fail('newPassword', `Please choose a password of at least ${MIN_PASSWORD} characters.`);
    // An unattended browser must not be enough to take the account over.
    if ((emailChanges || newPassword) && !(await verifyPassword(body.currentPassword || '', user.passwordHash))) {
      fail('currentPassword', 'Your current password is not correct.');
    }
    if (emailChanges) {
      if (await User.exists({ email })) fail('email', 'That email address cannot be used.');
      user.email = email;
      user.emailVerified = false; // the new address is not proven yet
    }
    if (typeof body.firstName === 'string') user.firstName = str(body.firstName, 80);
    if (typeof body.lastName === 'string') user.lastName = str(body.lastName, 80);
    if (newPassword) user.passwordHash = await hashPassword(newPassword);
    await user.save();

    if (emailChanges || newPassword) {
      // Sign out everywhere else, and cancel links sent before the change.
      await Session.deleteMany({ user: user._id, tokenHash: { $ne: hashToken(readSessionToken(req)) } });
      await LoginLink.deleteMany({ user: user._id });
      // The old address hears about it, so a stolen session cannot change the account silently.
      const changed = [emailChanges && 'email address', newPassword && 'password'].filter(Boolean).join(' and ');
      void sendEmail('account_changed', { to: previousEmail, data: { firstName: user.firstName, changed } });
    }
    res.json({ user: user.toPublic() });
  })
);

export default router;
