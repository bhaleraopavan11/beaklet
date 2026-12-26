// Every email renders, is safe against injected HTML and never throws.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { connectDb, disconnectDb } from '../src/db.js';
import { sendEmail } from '../src/emails/index.js';
import { render } from '../src/emails/layout.js';
import { templates } from '../src/emails/templates.js';
import { EmailLog } from '../src/models/EmailLog.js';

before(async () => {
  delete process.env.MONGODB_URI;
  delete process.env.SMTP_URL;
  process.env.NODE_ENV = 'test';
  await connectDb();
});
after(disconnectDb);

const order = {
  number: '1042',
  customer: { email: 'c@example.com' },
  shipping: { firstName: 'Asha', lastName: '<script>x</script>', line1: '1 Street', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
  lines: [{ name: 'Beaklet Kyoto', nib: 'F', quantity: 2, unitPricePaise: 375300 }],
  subtotalPaise: 750600,
  totalPaise: 750600,
  paymentMethod: 'cod',
  refunds: [{ amountPaise: 100 }],
  shipment: { courier: 'Delhivery', trackingNumber: 'T1', trackingUrl: 'https://example.com/t/1' },
};
const data = {
  order,
  orderUrl: 'https://example.com/o',
  text: 'Ships Monday',
  product: { name: 'Kyoto', stock: 2 },
  items: [{ name: 'Kyoto', quantity: 1 }],
  link: 'https://example.com/my-account/reset-password/?token=abc',
  restoreUrl: 'https://example.com/cart/restore/abc',
  unsubscribeUrl: 'https://example.com/api/carts/unsubscribe/abc',
  name: 'A', email: 'a@example.com', message: 'Hello', orderNumber: '1042',
};
const NAMES = ['order_new_shop', 'order_received', 'order_preordered', 'order_completed', 'order_cancelled', 'order_refunded', 'order_failed_shop', 'order_note', 'low_stock_shop', 'account_new', 'account_changed', 'password_reset', 'contact_shop', 'return_shop', 'cart_reminder'];

test('every email in the contract sends and is recorded', async () => {
  for (const name of NAMES) {
    // "product" is an object for the stock email but a plain name on the return form.
    const input = name === 'return_shop' || name === 'contact_shop' ? { ...data, product: 'Kyoto' } : data;
    assert.equal(await sendEmail(name, { to: 'c@example.com', data: input }), 'logged', name);
    const mail = await EmailLog.findOne({ name });
    assert.ok(mail.subject && mail.text.length > 40, name);
    assert.ok(!/undefined|NaN|\[object/.test(mail.subject + mail.text), `${name}: ${mail.text}`);
  }
  assert.equal(NAMES.length, Object.keys(templates).length);
});

test('wording and totals follow the live shop', async () => {
  const text = async (name) => (await EmailLog.findOne({ name })).text;
  assert.match(await text('order_new_shop'), /Congratulations on the sale!/);
  assert.match(await text('order_received'), /Thanks again! If you need any help with your order, please contact us at .+@/);
  assert.match(await text('order_received'), /₹7,506/);
  assert.match(await text('account_new'), /We look forward to seeing you soon\./);
  assert.match(await text('order_completed'), /T1/);
  assert.match(await text('order_note'), /Ships Monday/);
});

test('text typed by customers cannot become HTML', () => {
  const mail = templates.order_received({ data, ctx: { store: { storeName: 'Beaklet', storeEmail: 's@x.in' }, baseUrl: 'https://x.in' } });
  const { html } = render({ ...mail, footer: 'f', baseUrl: 'https://x.in' });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('#2C45C4') && html.includes('#F9F7F3') && html.includes('/media/brand/'));
});

test('sending never throws: bad name, no address, mail server down', async () => {
  assert.equal(await sendEmail('nope', { to: 'a@example.com' }), 'failed');
  assert.equal(await sendEmail('password_reset'), 'failed');
  process.env.SMTP_URL = 'smtp://127.0.0.1:1';
  assert.equal(await sendEmail('password_reset', { to: 'a@example.com', data }), 'failed');
  delete process.env.SMTP_URL;
  assert.equal(await sendEmail('contact_shop', { data }), 'logged', 'shop emails go to the shop by default');
});

test('in production the records keep no sign-in links', async () => {
  process.env.NODE_ENV = 'production';
  try {
    await sendEmail('password_reset', { to: 'prod@example.com', data });
    await sendEmail('cart_reminder', { to: 'prod@example.com', data });
  } finally {
    process.env.NODE_ENV = 'test';
  }
  for (const mail of await EmailLog.find({ to: 'prod@example.com' })) {
    assert.ok(!/abc/.test(mail.text), mail.text);
    assert.match(mail.text, /\[hidden\]/);
  }
});
