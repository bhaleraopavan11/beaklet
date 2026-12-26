// The gift box rule is applied to each box on its own: 2 to 6 pens, one of each.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Order } from '../src/models/Order.js';
import { checkout, startShop } from '../test-support/shop.js';

let shop;
let pens;
before(async () => {
  shop = await startShop();
  const { body } = await shop.call('GET', '/products');
  pens = body.filter((p) => p.type === 'pen' && !p.comingSoon && p.inStock).map((p) => p.slug);
});
after(async () => shop?.stop());

/** The first `count` pens, all in one box. */
const box = (boxId, count, over = {}) =>
  pens.slice(0, count).map((slug) => ({ slug, quantity: 1, inGiftBox: true, ...(boxId && { boxId }), ...over }));
const quote = (items) => shop.call('POST', '/orders/quote', { body: { items } });
const refused = async (items, message) => {
  const res = await quote(items);
  assert.equal(res.status, 400);
  assert.match(res.body.error, message);
};

test('three boxes of the same pens are fine, although together they hold more than six', async () => {
  const res = await quote([...box('a', 3), ...box('b', 3), ...box('c', 2)]);
  assert.equal(res.status, 200);
  assert.deepEqual([...new Set(res.body.lines.map((l) => l.boxId))], ['a', 'b', 'c']);
});

test('each box needs 2 to 6 pens, even when the cart as a whole would pass', async () => {
  await refused([...box('a', 3), ...box('b', 1)], /2 to 6/);
  await refused(box('a', 1), /2 to 6/);
});

test('one of each pen per box', async () => {
  await refused(box('a', 2, { quantity: 2 }), /one of each/);
  await refused([...box('a', 2), ...box('a', 1)], /one of each/);
});

test('old carts without a box id count as one box', async () => {
  assert.equal((await quote(box('', 2))).status, 200);
  await refused([...box('', 2), ...box('', 2)], /one of each/);
});

test('a box id must be a short plain string', async () => {
  for (const boxId of ['x'.repeat(41), 'no spaces', 7, { $gt: '' }]) await refused(box(boxId, 2), /could not be read/);
  assert.equal((await quote(box('A_z-09'.padEnd(40, 'x'), 2))).status, 200);
});

test('the order keeps which pens go together and which note belongs to which box', async () => {
  const items = [...box('a', 2), ...box('b', 2)];
  items[0].giftNote = 'For Asha';
  items[2].giftNote = 'For Ben';
  const res = await shop.call('POST', '/orders', { body: checkout({ items }) });
  assert.equal(res.status, 201);
  const order = await Order.findOne({ number: res.body.number }).lean();
  assert.deepEqual(order.lines.map((l) => [l.boxId, l.giftNote]), [['a', 'For Asha'], ['a', undefined], ['b', 'For Ben'], ['b', undefined]]);

  const mail = await shop.emailed('order_received', order.customer.email);
  assert.match(mail.text, /Gift box 1[^\n]*For Asha/);
  assert.match(mail.text, /Gift box 2[^\n]*For Ben/);
});
