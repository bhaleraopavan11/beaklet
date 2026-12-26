// Extra helpers for the money tests: a Razorpay that answers every call we make, and a checkout form
// with a new phone number each time (cash on delivery limits how many open orders one phone may have).
import http from 'node:http';
import { address, checkout as formFor } from './shop.js';

let phones = 0;
export const phone = () => `9${String((phones += 1)).padStart(9, '0')}`;
export const checkout = (over = {}) => formFor({ shipping: address({ phone: phone() }), ...over });

/**
 * Stands in for api.razorpay.com and takes over from the simpler one in shop.js. A test can change what
 * Razorpay "knows" (`payments`, `orderPayments`, `refunds`) and `fail(path)` to make a call go wrong:
 * 'drop' loses the request, 'lose' does the work and then loses the reply, { status } refuses it.
 */
export async function fakeRazorpay() {
  const fake = { calls: [], orders: {}, payments: {}, orderPayments: {}, refunds: {}, fail: () => undefined };
  let n = 0;
  /** A payment the test did not describe is "pay_<order number>": captured, for that order's amount. */
  const payment = (id) => {
    const order = Object.values(fake.orders).find((o) => `pay_${o.receipt}` === id);
    return fake.payments[id] || (order && { id, status: 'captured', amount: order.amount, currency: 'INR', order_id: order.id });
  };
  const answer = (method, path, body) => {
    n += 1;
    let found;
    if (method === 'POST' && path === '/orders') {
      const order = { ...body, id: `order_${n}` };
      fake.orders[order.id] = order;
      return order;
    }
    if ((found = /^\/orders\/([^/]+)\/payments$/.exec(path))) return { items: fake.orderPayments[found[1]] || [] };
    if ((found = /^\/payments\/([^/]+)\/refunds$/.exec(path))) return { items: fake.refunds[found[1]] || [] };
    if ((found = /^\/payments\/([^/]+)\/refund$/.exec(path))) {
      const refund = { ...body, id: `rfnd_${n}`, payment_id: found[1], status: 'processed' };
      (fake.refunds[found[1]] ||= []).push(refund);
      return refund;
    }
    if ((found = /^\/payments\/([^/]+)\/capture$/.exec(path))) {
      fake.payments[found[1]] = { ...payment(found[1]), status: 'captured' };
      return fake.payments[found[1]];
    }
    if ((found = /^\/payments\/([^/]+)$/.exec(path))) return payment(found[1]);
    return undefined;
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw || '{}');
      const path = req.url.replace(/^\/v1/, '').split('?')[0];
      fake.calls.push({ method: req.method, path, body, headers: req.headers });
      const failure = fake.fail(path);
      if (failure === 'drop') return req.socket.destroy();
      res.setHeader('Content-Type', 'application/json');
      if (failure?.status) {
        res.statusCode = failure.status;
        return res.end(JSON.stringify({ error: { description: 'made to fail' } }));
      }
      const data = answer(req.method, path, body);
      if (failure === 'lose') return req.socket.destroy();
      res.statusCode = data ? 200 : 400;
      res.end(JSON.stringify(data || { error: { description: 'not found' } }));
    });
  });
  await new Promise((r) => server.listen(0, r));
  server.unref(); // a failed test must never leave the run hanging
  process.env.RAZORPAY_API_URL = `http://127.0.0.1:${server.address().port}/v1`;
  return fake;
}
