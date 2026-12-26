import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { attachUser, sameOrigin } from './lib/auth.js';
import { databaseStatus } from './lib/health.js';
import { formatLine, logger } from './lib/logger.js';
import { cspDirectives, hideSecrets } from './lib/security.js';
import { uploadRoot } from './lib/uploads.js';
import accountRoutes from './routes/account.js';
import adminRoutes from './routes/admin/index.js';
import authRoutes from './routes/auth.js';
import cartRoutes from './routes/carts.js';
import configRoutes from './routes/config.js';
import formRoutes from './routes/forms.js';
import orderRoutes from './routes/orders.js';
import productRoutes from './routes/products.js';
import reviewRoutes from './routes/reviews.js';
import webhookRoutes from './routes/webhooks.js';
import { seoRoutes, sendPage } from './seo/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

// One JSON line per request in production, with private links blanked out of the address and referrer.
const jsonAccessLog = (tokens, req, res) =>
  formatLine(
    'info',
    'request',
    {
      requestId: req.id,
      method: req.method,
      url: hideSecrets(req.originalUrl || req.url),
      status: Number(tokens.status(req, res)),
      ms: Number(tokens['response-time'](req, res)),
      bytes: Number(tokens.res(req, res, 'content-length')) || undefined,
      ip: tokens['remote-addr'](req, res),
      referrer: hideSecrets(req.get('referrer') || ''),
      userAgent: req.get('user-agent'),
    },
    { json: true }
  );

export function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  // Plain text query values only: ?a[$ne]=1 must never turn into an object that reaches a database filter.
  app.set('query parser', 'simple');

  // How many proxies (nginx, Cloudflare, the host's load balancer) stand in front of us. Without this being right,
  // either anyone can fake their address and dodge the limits (too high) or all visitors share one limit (too low).
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
  // An id for each request, so a customer's error report can be matched to the log.
  app.use((req, res, next) => {
    const given = req.get('x-request-id');
    req.id = /^[\w-]{8,64}$/.test(given || '') ? given : randomUUID();
    res.set('X-Request-Id', req.id);
    next();
  });
  app.use(
    helmet({
      strictTransportSecurity: { maxAge: 31536000, includeSubDomains: false }, // other beaklet.com addresses may not have https
      contentSecurityPolicy: { useDefaults: false, directives: cspDirectives },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use((_req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  if (!isProd) app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(morgan(isProd ? jsonAccessLog : 'dev'));
  // Text responses are compressed; video, images and 3D models are already compressed and are skipped.
  app.use(compression({ filter: (req, res) => !/\.(mp4|webm|glb|png|jpe?g|webp|woff2)$/i.test(req.path) && compression.filter(req, res) }));
  // Razorpay signs the exact bytes it sends, so the webhook reads the raw body before JSON parsing.
  app.use('/api/webhooks', express.raw({ type: '*/*', limit: '200kb' }), webhookRoutes);
  app.use(express.json({ limit: '100kb' }));
  // Accounts and the back office hold personal data: browsers and proxies must not keep copies.
  app.use(['/api/auth', '/api/account', '/api/admin'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // ---- API ----
  // Each group has its own count: typing at the checkout (which saves the cart) must never block paying.
  const perTenMinutes = (limit, options) =>
    rateLimit({ windowMs: 10 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please wait a few minutes and try again.' }, ...options });
  const writeLimit = perTenMinutes(40);
  const cartLimit = perTenMinutes(120);
  const formLimit = perTenMinutes(20);
  // Forms with pictures cost disk space, so they get the least.
  const pictureLimit = perTenMinutes(6, { skip: (req) => !req.is('multipart/form-data') });
  // Reading an order and re-pricing the cart happen on every click of + or -, so they get far more room
  // than placing an order or sending a form.
  const readLimit = perTenMinutes(600);
  const orderLimit = (req, res, next) =>
    (req.method === 'GET' || req.path.replace(/\/$/, '') === '/quote' ? readLimit : writeLimit)(req, res, next);
  // "live": the process answers. "health" / "ready": it can serve customers, database included.
  app.get('/api/health/live', (_req, res) => res.json({ ok: true }));
  app.get(['/api/health', '/api/health/ready'], async (_req, res) => {
    const database = await databaseStatus(mongoose.connection);
    const ok = database === 'up' && !app.locals.stopping;
    res.set('Cache-Control', 'no-store');
    res.status(ok ? 200 : 503).json({ ok, database, time: new Date().toISOString() });
  });
  app.use('/api', sameOrigin, attachUser);
  app.use('/api/config', configRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/auth', authRoutes); // has its own, stricter limits
  app.use('/api/account', accountRoutes);
  app.use('/api/products', reviewRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderLimit, orderRoutes);
  app.use('/api/carts', cartLimit, cartRoutes);
  app.use('/api', formLimit, pictureLimit, formRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Product photos uploaded in the admin screen. Customers' return photos are private and are NOT served here.
  app.use('/uploads', express.static(path.join(uploadRoot(), 'products'), { maxAge: '30d' }));
  app.use(seoRoutes); // /robots.txt and /sitemap.xml

  // ---- React app (production) ----
  if (fs.existsSync(clientDist)) {
    // Films, 3D models, images and fonts never change under the same name: let browsers keep them for a year.
    // express.static answers HTTP Range requests, so a film starts playing before it has fully downloaded.
    app.use('/media', express.static(path.join(clientDist, 'media'), { maxAge: '365d', immutable: true }));
    app.use('/assets', express.static(path.join(clientDist, 'assets'), { maxAge: '365d', immutable: true }));
    app.use(express.static(clientDist, { maxAge: '5m', index: false }));
    // Any other address is a page inside the React app.
    app.get('*', sendPage(path.join(clientDist, 'index.html')));
  }

  // ---- errors ----
  app.use((err, req, res, _next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) logger.error('request failed', { requestId: req.id, method: req.method, url: hideSecrets(req.originalUrl), error: err });
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong. Please try again.' : err.message,
      fields: err.details,
    });
  });

  return app;
}
