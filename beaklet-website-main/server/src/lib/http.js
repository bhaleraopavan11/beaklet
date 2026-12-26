/** Wrap an async route so thrown errors reach the Express error handler. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** An error the client is allowed to see, with an HTTP status. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const isEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 200;
export const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Page numbers for admin lists: ?page=1&limit=25. Anything odd falls back to the defaults. */
export function pageParams(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  return { page, limit, skip: (page - 1) * limit };
}

/** The answer shape of every admin list. */
export const listResult = (items, total, { page, limit }) => ({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });

/** A case-insensitive "contains" search. Typed characters are matched literally, never as a pattern. */
export const searchRegex = (q) => new RegExp(str(q, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

export const isId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);
