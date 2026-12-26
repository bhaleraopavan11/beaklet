/**
 * Stop cleanly: refuse new connections, let requests in progress finish, then close the database.
 * A forced exit after `timeoutMs` makes sure a stuck connection cannot keep the process alive.
 */
export function createShutdown({ server, close, log, onStart = () => {}, exit = process.exit, timeoutMs = 10_000 }) {
  let started = false;
  return async (reason, code = 0) => {
    if (started) return;
    started = true;
    onStart();
    log.info('shutting down', { reason });
    const force = setTimeout(() => {
      log.error('requests did not finish in time, exiting');
      exit(1);
    }, timeoutMs);
    force.unref?.();
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeIdleConnections?.();
    });
    try {
      await close();
    } catch (err) {
      log.error('shutdown failed', { error: err });
      code = 1;
    }
    clearTimeout(force);
    exit(code);
  };
}
