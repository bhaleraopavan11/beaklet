// Sign-in sessions, route guards and the "did this request come from our own site" check.
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { sendEmail, publicUrl } from '../emails/index.js';
import { LoginLink, Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { HttpError, str, wrap } from './http.js';

export const SESSION_COOKIE = 'bk_session';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const newToken = () => crypto.randomBytes(32).toString('base64url');
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const cookieOptions = () => ({
  httpOnly: true, // page scripts cannot read it
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});

// The back office can see every customer and send refunds, so admin sessions are short and never "remembered".
export const ADMIN_SESSION_MS = 12 * HOUR;

/** Sign a person in. "Remember me" keeps them in for 30 days; otherwise until the browser closes (1 day at most). */
export async function createSession(res, user, remember = false) {
  const token = newToken();
  const admin = user.role === 'admin';
  const keep = remember && !admin;
  const life = admin ? ADMIN_SESSION_MS : keep ? 30 * DAY : DAY;
  await Session.create({ tokenHash: hashToken(token), user: user._id, expiresAt: new Date(Date.now() + life) });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), ...(keep ? { maxAge: life } : {}) });
}

export function readSessionToken(req) {
  const match = /(?:^|;\s*)bk_session=([A-Za-z0-9_-]+)/.exec(req.headers.cookie || '');
  return match ? match[1] : '';
}

export async function endSession(req, res) {
  const token = readSessionToken(req);
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

/** Sets req.user (or null). Never fails a request just because a cookie is old. */
export const attachUser = wrap(async (req, _res, next) => {
  req.user = null;
  const token = readSessionToken(req);
  if (token) {
    const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
    const user = session && (await User.findById(session.user).select('-passwordHash'));
    // Admin sessions made before the 12-hour rule could run for weeks: those count as signed out.
    if (user && !(user.role === 'admin' && session.expiresAt - Date.now() > ADMIN_SESSION_MS)) req.user = user;
  }
  next();
});

export function requireUser(req, _res, next) {
  next(req.user ? undefined : new HttpError(401, 'Please log in.'));
}

export function requireAdminUser(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Please log in.'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'You are not allowed to do that.'));
  // With ADMIN_MFA_REQUIRED on, an admin without two-step sign-in may only set it up.
  if (process.env.ADMIN_MFA_REQUIRED === 'true' && !req.user.mfa?.enabled && !/^\/security(\/|$)/.test(req.path)) {
    return next(new HttpError(403, 'Set up two-step sign-in first.', { mfa: 'setup' }));
  }
  next();
}

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return ''; // includes the literal Origin "null" sent by sandboxed pages
  }
};

/**
 * Stops other websites from making changes with a visitor's cookie (CSRF).
 * Reading is always allowed; anything that changes data must come from our own pages.
 */
export function sameOrigin(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const refuse = () => next(new HttpError(403, 'This request did not come from our website.'));
  const origin = req.get('origin');
  if (!origin) {
    // No Origin header: scripts and old browsers. A browser that says it is cross-site is still refused.
    const site = req.get('sec-fetch-site');
    return !site || site === 'same-origin' || site === 'none' ? next() : refuse();
  }
  const allowed = [req.get('host'), hostOf(process.env.PUBLIC_URL)];
  if (process.env.NODE_ENV !== 'production') allowed.push(hostOf(process.env.CLIENT_ORIGIN || 'http://localhost:5173'));
  const host = hostOf(origin);
  return host && allowed.includes(host) ? next() : refuse();
}

/** Slows down password guessing and email flooding. Automated tests (NODE_ENV=test) are not limited. */
export const authLimiter = (limit, windowMs = 15 * 60 * 1000, options = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (_req, res) => res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' }),
    ...options,
  });

/** Counts by the email address typed, so guessing from many places at once is slowed down too. */
export const byEmail = { keyGenerator: (req) => `email:${str(req.body?.email, 200).toLowerCase()}` };

/** Make a one-time link for setting a password. Any earlier link for this person stops working. */
export async function createPasswordLink(user, hours = 1) {
  const token = newToken();
  await LoginLink.deleteMany({ user: user._id });
  await LoginLink.create({ tokenHash: hashToken(token), user: user._id, email: user.email, expiresAt: new Date(Date.now() + hours * HOUR) });
  return `${publicUrl()}/my-account/reset-password/?token=${token}`;
}

/**
 * Make an account for an email address (register page, or "create an account" at checkout)
 * and send the set-password link. If the account exists nothing is changed.
 */
export async function inviteAccount(email, { firstName = '', lastName = '' } = {}) {
  const address = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: address });
  if (existing) return { user: existing, created: false };
  let user;
  try {
    user = await User.create({ email: address, firstName, lastName });
  } catch (err) {
    if (err.code !== 11000) throw err; // two requests at once: the other one made it
    return { user: await User.findOne({ email: address }), created: false };
  }
  const link = await createPasswordLink(user, 48);
  // Not awaited: the answer must take the same time whether or not an email goes out.
  sendEmail('account_new', { to: address, data: { email: address, firstName, link } });
  return { user, created: true };
}
