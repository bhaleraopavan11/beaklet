// The admin screens for products, coupons, orders, settings and the dashboard.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { csvCell } from '../src/lib/csv.js';
import { address, startShop } from '../test-support/shop.js';
import { checkout } from '../test-support/money.js';

let shop;
let cookie;
before(async () => {
  shop = await startShop();
  ({ cookie } = await shop.signIn('boss@example.com', 'admin'));
});
after(async () => shop?.stop());

const admin = (method, path, body) => shop.call(method, `/admin${path}`, { body, cookie });

test('products: list, add, edit, archive', async () => {
  const list = await admin('GET', '/products?limit=3&status=draft');
  assert.equal(list.body.items.length, 3);
  assert.ok(list.body.total > 3 && list.body.pages > 1);
  assert.equal((await admin('POST', '/products', { name: '' })).status, 400);

  const made = await admin('POST', '/products', { name: 'Test Pen', sku: 'T-1', pricePaise: 1000, evil: { $gt: 1 } });
  assert.equal(made.status, 201);
  assert.equal(made.body.status, 'draft');
  assert.equal((await admin('POST', '/products', { name: 'Test Pen', sku: 'T-2', pricePaise: 1 })).status, 400);

  const id = made.body._id;
  const edit = await admin('PUT', `/products/${id}`, { status: 'published', trackStock: true, stock: 2, stockWas: 0 });
  assert.equal(edit.body.pricePaise, 1000);
  assert.equal((await shop.call('GET', '/products/test-pen')).status, 200);
  assert.equal((await admin('PUT', `/products/${id}`, { pricePaise: -5 })).status, 400);
  assert.equal((await admin('DELETE', `/products/${id}`)).body.status, 'archived');
  assert.equal((await shop.call('GET', '/products/test-pen')).status, 404);
  assert.equal((await admin('GET', '/products/not-an-id')).status, 404);
});

test('coupons: add, edit, delete', async () => {
  const made = await admin('POST', '/coupons', { code: 'save5', percent: 5 });
  assert.equal(made.body.code, 'SAVE5');
  assert.equal((await admin('POST', '/coupons', { code: 'SAVE5', percent: 5 })).status, 400);
  assert.equal((await admin('POST', '/coupons', { code: 'X', percent: 500 })).status, 400);
  assert.equal((await admin('PUT', `/coupons/${made.body._id}`, { active: false, usedCount: 99 })).body.usedCount, 0);
  assert.equal((await admin('GET', '/coupons?q=save')).body.total, 1);
  assert.equal((await admin('DELETE', `/coupons/${made.body._id}`)).status, 200);
});

test('settings: saved, validated, and used by the shop', async () => {
  assert.equal((await admin('PUT', '/settings', { storeEmail: 'nope' })).status, 400);
  const saved = await admin('PUT', '/settings', { codEnabled: false, unpaidMinutes: 30 });
  assert.equal(saved.body.unpaidMinutes, 30);
  assert.equal(saved.body.storeName, 'Beaklet');
  assert.equal((await shop.call('POST', '/orders', { body: checkout() })).status, 400);
  await admin('PUT', '/settings', { codEnabled: true });
});

test('orders: search, notes, export without spreadsheet formulas, and the dashboard', async () => {
  const body = checkout({ shipping: address({ firstName: '=HYPERLINK("x")' }), note: '@cmd' });
  const placed = await shop.call('POST', '/orders', { body });
  assert.equal(placed.status, 201);
  const found = await admin('GET', `/orders?q=${encodeURIComponent(body.customer.email)}&status=processing`);
  assert.equal(found.body.total, 1);
  assert.equal((await admin('GET', '/orders?q=.*')).body.total, 0);

  const note = await admin('POST', `/orders/${placed.body.number}/notes`, { text: 'Packed', emailCustomer: true });
  assert.equal(note.body.notes.at(-1).text, 'Packed');
  assert.ok(await shop.emailed('order_note'));

  const csv = (await admin('GET', '/orders/export.csv')).body.toString('utf8');
  assert.ok(csv.includes('"\'=HYPERLINK(""x"") Person"'));
  assert.ok(csv.includes("'@cmd"));
  assert.equal(csvCell('+91'), "'+91");
  assert.equal(csvCell('-1'), "'-1");

  const { body: summary } = await admin('GET', '/summary');
  assert.equal(summary.ordersMonth, 1);
  assert.equal(summary.netSalesMonthPaise, placed.body.totalPaise);
  assert.equal(summary.salesByDay.length, 30);
  assert.equal(summary.salesByDay.at(-1).orders, 1);
  assert.equal(summary.statusCounts.processing, 1);
  assert.equal(summary.topProduct.slug, 'beaklet-kyoto');
});

test('low stock: listed on the dashboard and the shop is emailed', async () => {
  const [hornbill] = (await admin('GET', '/products?q=hornbill')).body.items;
  await admin('PUT', `/products/${hornbill._id}`, { trackStock: true, stock: 6, stockWas: hornbill.stock, lowStockAt: 5 });
  await shop.call('POST', '/orders', { body: checkout({ items: [{ slug: 'beaklet-hornbill', quantity: 1 }] }) });
  assert.ok(await shop.emailed('low_stock_shop'));
  const { body } = await admin('GET', '/summary');
  assert.ok(body.lowStock.some((p) => p.slug === 'beaklet-hornbill'));
});
