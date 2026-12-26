import mongoose from 'mongoose';
import { logger } from './lib/logger.js';
let memoryServer = null;

/**
 * Connect to MongoDB.
 * - With MONGODB_URI set: connects to that database (Atlas, a local mongod, ...).
 * - Without it, only for `npm run dev` (which passes --temporary-database) and the tests: starts a throw-away in-memory MongoDB so the project
 *   runs with zero setup. Data is lost when the server stops.
 */
export async function connectDb() {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    // The temporary database comes with a published admin password, so it must be asked for by name.
    const allowed = process.env.NODE_ENV === 'test' || process.argv.includes('--temporary-database');
    if (!allowed || process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI is not set. Put your database address in .env (see .env.example), or use "npm run dev" for a temporary one.');
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    // MongoDB normally reserves 300 MB of disk per database for its log. A throw-away one needs almost
    // none, and `node --watch` can leave the folder behind, so keep it small.
    memoryServer = await MongoMemoryServer.create({
      instance: { args: ['--wiredTigerEngineConfigString', 'log=(prealloc=false,file_max=10MB)'] },
    });
    uri = memoryServer.getUri('beaklet');
    console.log('[db] No MONGODB_URI set: using a temporary in-memory database.');
  }
  // Waits 10 seconds for a server before failing, and reuses at most 20 connections.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000, maxPoolSize: Number(process.env.MONGODB_MAX_POOL) || 20 });
  logger.info('database connected');
  mongoose.connection.on('disconnected', () => logger.warn('database disconnected: reconnecting'));
  mongoose.connection.on('reconnected', () => logger.info('database reconnected'));
  // Mongoose ignores an index it cannot build, for example a unique one over data that already has duplicates.
  for (const model of Object.values(mongoose.models)) {
    model.on('index', (error) => error && logger.error('database index not built', { model: model.modelName, error }));
  }
  if (memoryServer) await seedDevAccounts();
  return { inMemory: Boolean(memoryServer) };
}

/** An admin and a customer to sign in with while developing (see data/devAccounts.js). */
async function seedDevAccounts() {
  const { devAccounts } = await import('./data/devAccounts.js');
  const { User } = await import('./models/User.js');
  const { hashPassword } = await import('./lib/password.js');
  for (const { password, ...account } of devAccounts) {
    await User.updateOne(
      { email: account.email },
      { $setOnInsert: { ...account, passwordHash: await hashPassword(password), emailVerified: true } },
      { upsert: true }
    );
  }
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
