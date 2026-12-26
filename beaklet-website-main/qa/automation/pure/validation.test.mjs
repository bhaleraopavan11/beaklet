// Input validation, password hashing, money entry, gift box bookkeeping and client/server consistency.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { rupeesToPaise } from '../../../client/src/admin/lib/format.js';
import { INDIAN_STATES as CLIENT_STATES } from '../../../client/src/content/indianStates.js';
import { GIFT_WRAP_PAISE } from '../../../client/src/lib/format.js';
import { BOX_MAX, BOX_MIN, removeLines } from '../../../client/src/lib/giftBox.js';
import { INDIAN_STATES, readCheckout } from '../../../server/src/lib/orderInput.js';
import { hasLink } from '../../../server/src/lib/links.js';
import { hashPassword, isPassword, verifyPassword } from '../../../server/src/lib/password.js';
import { readProduct } from '../../../server/src/lib/productInput.js';

const address = {
  firstName: 'Asha',
  lastName: 'Rao',
  line1: '1 Test Street',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '411001',
  phone: '+91 98765-43210',
};
const checkout = (over = {}) => ({ customer: { email: ' Asha@Example.COM ' }, shipping: address, paymentMethod: 'cod', ...over });
const fieldsOf = (fn) => {
  try {
    fn();
  } catch (err) {
    assert.equal(err.status, 400);
    return Object.keys(err.details);
  }
  return [];
};

test('[VAL-01] a valid checkout is normalised', () => {
  const out = readCheckout(checkout());
  assert.equal(out.customer.email, 'asha@example.com');
  assert.equal(out.customer.phoneKey, '9876543210');
  assert.deepEqual(out.billing, out.shipping);
});

test('[VAL-02] wrong values are refused with the field named', () => {
  const fields = fieldsOf(() =>
    readCheckout({ customer: { email: { $gt: '' } }, shipping: { ...address, pincode: '011001', state: 'Bombay' }, paymentMethod: 'free' })
  );
  assert.deepEqual(fields.sort(), ['email', 'paymentMethod', 'pincode', 'state']);
});

test('[VAL-03] fields the customer may not set are dropped', () => {
  const out = readCheckout(checkout({ totalPaise: 1, status: 'completed', user: 'x', discountPaise: 999999 }));
  assert.deepEqual(Object.keys(out).sort(), ['billing', 'couponCode', 'customer', 'note', 'paymentMethod', 'shipping']);
});

test('[VAL-04] a phone number without any digits is refused', () => {
  assert.ok(fieldsOf(() => readCheckout(checkout({ shipping: { ...address, phone: '----------' } }))).includes('phone'));
});

test('[VAL-05] ordinary Indian addresses with dots are not mistaken for web links', () => {
  for (const line1 of ['Flat 4, Dr.Ambedkar Marg', 'M.G.Road, Sector-5', 'H.No.12, St.Inez', 'Opp.Bank of Baroda, Rs.500 shop', 'Plot No.7, K.K.Nagar']) {
    assert.deepEqual(fieldsOf(() => readCheckout(checkout({ shipping: { ...address, line1 } }))), [], line1);
  }
  for (const line1 of ['visit evil-refund.com', 'go to bit.ly/x', 'https://x.y', 'me@evil.in']) {
    assert.deepEqual(fieldsOf(() => readCheckout(checkout({ shipping: { ...address, line1 } }))), ['line1'], line1);
  }
});

test('[VAL-06] very long text is checked for links quickly, so it cannot stall the server', () => {
  const start = performance.now();
  for (const text of ['a'.repeat(100_000), 'a.'.repeat(50_000), 'a-'.repeat(50_000)]) assert.equal(hasLink(text), false);
  assert.ok(performance.now() - start < 3000, `${Math.round(performance.now() - start)} ms`);
});

test('[ADM-VAL-01] the product form cannot write unlisted fields', () => {
  const out = readProduct({ name: 'X', sku: 'X1', pricePaise: 100, _id: 'y', holds: [1], wpId: 9, createdAt: 0, $where: '1' }, { creating: true });
  for (const key of ['_id', 'holds', 'wpId', 'createdAt', '$where']) assert.equal(key in out, false, key);
});

test('[ADM-VAL-02] negative or fractional prices and stock are refused', () => {
  assert.deepEqual(fieldsOf(() => readProduct({ pricePaise: -1 })), ['pricePaise']);
  assert.deepEqual(fieldsOf(() => readProduct({ pricePaise: 10.5 })), ['pricePaise']);
  assert.deepEqual(fieldsOf(() => readProduct({ stock: -5 })), ['stock']);
});

test('[ADM-VAL-03] blank or non-numeric price values are refused, not saved as zero', () => {
  for (const value of ['   ', [], false]) {
    assert.deepEqual(fieldsOf(() => readProduct({ pricePaise: value })), ['pricePaise'], `price ${JSON.stringify(value)} was accepted`);
  }
});

test('[AUTH-PW-01] passwords are stored as salted scrypt hashes', async () => {
  const a = await hashPassword('correct horse battery');
  const b = await hashPassword('correct horse battery');
  assert.match(a, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}\$32768\$8\$3$/);
  assert.notEqual(a, b);
  assert.equal(await verifyPassword('correct horse battery', a), true);
  assert.equal(await verifyPassword('wrong', a), false);
  assert.equal(await verifyPassword('anything', undefined), false);
});

test('[AUTH-PW-02] password length is limited to 8-200 characters', () => {
  assert.deepEqual(['1234567', '12345678', 'x'.repeat(200), 'x'.repeat(201), 12345678].map(isPassword), [false, true, true, false, false]);
});

test('[ADM-FMT-01] rupee amounts typed by the admin become exact paise', () => {
  assert.deepEqual(['19.99', '1,234.5', '₹ 3753', '', '-5', 'abc', '1.999'].map(rupeesToPaise), [1999, 123450, 375300, null, null, null, null]);
});

test('[GIFT-01] removing a pen never leaves an unorderable box, and the gift note is kept', () => {
  const pen = (slug, extra = {}) => ({ slug, quantity: 1, inGiftBox: true, boxId: 'b1', ...extra });
  const two = removeLines([pen('a'), pen('b')], (l) => l.slug === 'a');
  assert.deepEqual(two, { items: [], lostBox: true });
  const three = removeLines([pen('a', { giftNote: 'Hi' }), pen('b'), pen('c')], (l) => l.slug === 'a');
  assert.equal(three.items.length, 2);
  assert.equal(three.items[0].giftNote, 'Hi');
});

test('[PAR-01] shop and server accept the same states', () => {
  assert.deepEqual(CLIENT_STATES, INDIAN_STATES);
});

test('[PAR-02] shop and server use the same gift wrap fee and box limits', () => {
  const pricing = readFileSync(new URL('../../../server/src/lib/pricing.js', import.meta.url), 'utf8');
  const server = (name) => Number(new RegExp(`export const ${name} = (\\d+);`).exec(pricing)?.[1]);
  assert.deepEqual([GIFT_WRAP_PAISE, BOX_MIN, BOX_MAX], [server('GIFT_WRAP_PAISE'), server('BOX_MIN'), server('BOX_MAX')]);
});
