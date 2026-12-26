// Run tests without a database or network:
//   node --import ./qa/automation/harness/register.mjs --test server/test/*.test.js
// Uses an emulated MongoDB (see emulated-mongo.mjs) and in-process HTTP. Results are NOT real-database results.
import { registerHooks } from 'node:module';
import { installLoopback } from './in-process-http.mjs';
import { installEmulatedMongo } from './emulated-mongo.mjs';

installEmulatedMongo();
installLoopback();
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'mongodb-memory-server') return { url: new URL('./emulated-memory-server.mjs', import.meta.url).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
