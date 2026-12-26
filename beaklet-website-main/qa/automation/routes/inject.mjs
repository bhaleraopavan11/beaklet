// Calls the real Express app in-process, without a network socket, so route tests run anywhere.
// Database calls are mocked by each test; anything unmocked fails quickly instead of hanging.
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import mongoose from 'mongoose';

mongoose.set('bufferTimeoutMS', 300);

/** A mongoose-like query that resolves to `value`, whatever is chained onto it. */
export function query(value) {
  const promise = Promise.resolve(value);
  const chain = { then: promise.then.bind(promise), catch: promise.catch.bind(promise) };
  for (const name of ['select', 'lean', 'sort', 'skip', 'limit', 'populate']) chain[name] = () => chain;
  return chain;
}

export function inject(app, { method = 'GET', path, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, 'remoteAddress', { value: '203.0.113.1' });
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = path;
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const all = { host: 'shop.test', ...headers, ...(payload && { 'content-type': 'application/json', 'content-length': String(payload.length) }) };
    req.headers = Object.fromEntries(Object.entries(all).map(([k, v]) => [k.toLowerCase(), v]));
    if (payload) req.push(payload);
    req.push(null);

    const res = new ServerResponse(req);
    const chunks = [];
    res.write = (chunk, encoding) => {
      if (chunk) chunks.push(Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined));
      return true;
    };
    res.end = (chunk, encoding) => {
      if (chunk && typeof chunk !== 'function') res.write(chunk, encoding);
      const text = Buffer.concat(chunks).toString();
      const json = String(res.getHeader('content-type') || '').includes('json') && text;
      resolve({ status: res.statusCode, headers: res.getHeaders(), body: json ? JSON.parse(text) : text });
      return res;
    };
    app(req, res, reject);
  });
}
