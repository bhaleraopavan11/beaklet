import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDb, disconnectDb } from './db.js';
import { checkConfig } from './lib/config.js';
import { logger } from './lib/logger.js';
import { expireUnpaidOrders } from './lib/orderService.js';
import { createShutdown } from './lib/shutdown.js';
import { seedProducts } from './seed.js';

// One .env file for the whole project, at the repository root.
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

const config = checkConfig(process.env);
for (const warning of config.warnings) logger.warn(warning);
if (config.errors.length) {
  for (const error of config.errors) logger.error(error);
  process.exit(1);
}

// Hosting platforms hand the port over in PORT. In development the API always sits on API_PORT (4000)
// so it never collides with the React dev server, whatever PORT a tool may have set.
const isProd = process.env.NODE_ENV === 'production';
const port = Number(isProd ? process.env.PORT : process.env.API_PORT) || 4000;

const { inMemory } = await connectDb();
// A fresh in-memory database is empty: fill it with the catalogue so the site works straight away.
if (inMemory) await seedProducts({ quiet: true });

// Every few minutes, cancel online orders that were never paid so their stock goes back on sale.
const expiry = setInterval(() => expireUnpaidOrders().catch((err) => logger.error('order expiry failed', { error: err })), 5 * 60 * 1000);
expiry.unref();

// Reminder emails for carts left behind (written by the accounts and email part of the server).
let stopReminders = () => {};
if (existsSync(new URL('./lib/cartReminders.js', import.meta.url))) {
  const { startCartReminders } = await import('./lib/cartReminders.js');
  stopReminders = startCartReminders();
}

const app = createApp();
const server = app.listen(port, () => logger.info(`listening on http://localhost:${port}`));
// Longer than a load balancer's idle timeout, so it never reuses a connection Node has just closed.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 120_000; // uploads from slow phones

const shutdown = createShutdown({
  server,
  log: logger,
  onStart: () => (app.locals.stopping = true), // the health check turns "not ready" straight away
  close: async () => {
    clearInterval(expiry);
    stopReminders();
    await disconnectDb();
  },
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => shutdown(signal));
// A programming error leaves the process in an unknown state: log it, finish what we can and let the
// process manager start a fresh one.
for (const event of ['unhandledRejection', 'uncaughtException']) {
  process.on(event, (error) => {
    logger.error(event, { error });
    shutdown(event, 1);
  });
}
