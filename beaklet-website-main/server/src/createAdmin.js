// Make (or update) an admin account:  node server/src/createAdmin.js
// Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment, or asks for them.
// The password is never printed, and should not be written into any file.
import path from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { connectDb, disconnectDb } from './db.js';
import { isEmail } from './lib/http.js';
import { hashPassword, isPassword, MIN_PASSWORD } from './lib/password.js';
import { Session } from './models/Session.js';
import { User } from './models/User.js';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

function ask(question, hidden = false) {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    muted = hidden; // the question is already printed; what is typed stays invisible
  });
}

async function main() {
  // A temporary in-memory database would forget the account at once.
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI (in .env) to the real database first.');
  const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).trim().toLowerCase();
  if (!isEmail(email)) throw new Error('That is not a valid email address.');
  const password = process.env.ADMIN_PASSWORD || (await ask('Admin password: ', true));
  if (!isPassword(password)) throw new Error(`The password needs at least ${MIN_PASSWORD} characters.`);

  await connectDb();
  const user = (await User.findOne({ email })) || new User({ email });
  // Also the way back in when both the authenticator phone and the recovery codes are lost.
  user.set({ role: 'admin', passwordHash: await hashPassword(password), emailVerified: true, mfa: { enabled: false } });
  await user.save();
  await Session.deleteMany({ user: user._id });
  console.log(`Admin account ready: ${email}`);
  console.log('Two-step sign-in is off for this account. Turn it on again under Security in the admin screen.');
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
