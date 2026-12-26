// HTTP between parts of one process, for places where the network (even localhost) is blocked: servers that
// "listen" are only registered, and fetch() to them is handed straight to their request handler.
import http, { IncomingMessage, ServerResponse } from 'node:http';
import { Duplex } from 'node:stream';

const servers = new Map();
let nextPort = 40_000;

/** Run one request through a request listener and collect the raw HTTP response. */
export function dispatch(listener, { method = 'GET', url, headers = {}, body, remoteAddress = '127.0.0.1' }) {
  return new Promise((resolve, reject) => {
    const written = [];
    let done = false;
    const socket = new Duplex({
      read() {},
      write(chunk, _encoding, callback) {
        written.push(Buffer.from(chunk));
        callback();
      },
    });
    Object.defineProperty(socket, 'remoteAddress', { value: remoteAddress });
    socket.setTimeout = () => socket;
    socket.on('error', () => {});
    const destroy = socket.destroy.bind(socket);
    socket.destroy = (error) => {
      if (!done) {
        done = true;
        reject(new TypeError('fetch failed', { cause: error || new Error('socket closed') }));
      }
      return destroy(error);
    };

    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.httpVersion = '1.1';
    req.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    if (body?.length) {
      req.headers['content-length'] = String(body.length);
      req.push(body);
    }
    req.push(null);
    req.complete = true;

    const res = new ServerResponse(req);
    res.assignSocket(socket);
    res.on('finish', () => {
      if (done) return;
      done = true;
      resolve(parseResponse(Buffer.concat(written), method));
    });
    listener(req, res);
  });
}

function parseResponse(raw, method) {
  const headEnd = raw.indexOf('\r\n\r\n');
  const [statusLine, ...lines] = raw.subarray(0, headEnd).toString('latin1').split('\r\n');
  const status = Number(statusLine.split(' ')[1]);
  const headers = lines.map((line) => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]);
  let body = raw.subarray(headEnd + 4);
  if (headers.some(([k, v]) => k === 'transfer-encoding' && /chunked/i.test(v))) {
    const chunks = [];
    for (let at = 0; at < body.length; ) {
      const lineEnd = body.indexOf('\r\n', at);
      const size = parseInt(body.subarray(at, lineEnd).toString(), 16);
      if (!size) break;
      chunks.push(body.subarray(lineEnd + 2, lineEnd + 2 + size));
      at = lineEnd + 2 + size + 2;
    }
    body = Buffer.concat(chunks);
  }
  if (method === 'HEAD' || status === 204 || status === 304) body = Buffer.alloc(0);
  return { status, headers: headers.filter(([k]) => k !== 'transfer-encoding' && k !== 'connection'), body };
}

let installed = false;

export function installLoopback() {
  if (installed) return;
  installed = true;

  http.Server.prototype.listen = function listen(...args) {
    const callback = typeof args.at(-1) === 'function' ? args.pop() : undefined;
    const port = (typeof args[0] === 'object' ? args[0]?.port : Number(args[0])) || nextPort++;
    servers.set(port, this);
    this.address = () => ({ address: '127.0.0.1', family: 'IPv4', port });
    this.close = (done) => {
      servers.delete(port);
      queueMicrotask(() => {
        this.emit('close');
        done?.();
      });
      return this;
    };
    this.closeIdleConnections = () => {};
    this.unref = () => this;
    this.ref = () => this;
    queueMicrotask(() => {
      this.emit('listening');
      callback?.();
    });
    return this;
  };

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const server = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && servers.get(Number(url.port));
    if (!server) return realFetch(input, init);
    const headers = { host: url.host };
    for (const [key, value] of request.headers) headers[key] = value;
    const body = request.body ? Buffer.from(await request.arrayBuffer()) : undefined;
    const answer = await dispatch((req, res) => server.emit('request', req, res), { method: request.method, url: url.pathname + url.search, headers, body });
    const responseHeaders = new Headers();
    for (const [key, value] of answer.headers) responseHeaders.append(key, value);
    return new Response(answer.body.length ? answer.body : null, { status: answer.status, headers: responseHeaders });
  };
}
