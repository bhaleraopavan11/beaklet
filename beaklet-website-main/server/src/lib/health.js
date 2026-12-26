/**
 * Is the database answering? 'up' only if it answers a ping quickly.
 */
export async function databaseStatus(connection, timeoutMs = 2000) {
  if (connection.readyState !== 1 || !connection.db) return 'down';
  let timer;
  try {
    const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('ping timed out')), timeoutMs)));
    await Promise.race([connection.db.admin().ping(), late]);
    return 'up';
  } catch {
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}
