// Reviews, forms (with photos), subscribers, uploads and abandoned carts.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/db.js';
import { sendDueReminders } from '../src/lib/cartReminders.js';
import { devAccounts } from '../src/data/devAccounts.js';
import { AbandonedCart } from '../src/models/AbandonedCart.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { Message, Subscriber } from '../src/models/Forms.js';
import { Review } from '../src/models/Review.js';
import { seedProducts } from '../src/seed.js';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(24)]);
let server;
let base;
let dir;
let admin;

before(async () => {
  delete process.env.MONGODB_URI;
  delete process.env.SMTP_URL;
  process.env.NODE_ENV = 'test';
  process.env.TRUST_PROXY = '1';
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bk-up-'));
  process.env.UPLOAD_DIR = dir;
  await connectDb();
  await seedProducts({ quiet: true });
  await mongoose.connection.collection('products').updateOne({ slug: 'beaklet-kyoto' }, { $set: { status: 'published' } });
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  const { email, password } = devAccounts.find((a) => a.role === 'admin');
  const res = await send('POST', '/api/auth/login', { email, password });
  admin = res.headers.get('set-cookie').split(';')[0];
});

after(async () => {
  server.close();
  await disconnectDb();
  await fs.rm(dir, { recursive: true, force: true });
});

function send(method, url, body, cookie) {
  const form = body instanceof FormData;
  return fetch(base + url, {
    method,
    headers: { ...(body && !form && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
    body: body && (form ? body : JSON.stringify(body)),
  });
}
const json = async (method, url, body, cookie) => (await send(method, url, body, cookie)).json();

const REVIEWS = '/api/products/beaklet-kyoto/reviews';
const review = { name: 'Meera', email: 'meera@example.com', rating: 5, text: 'Writes beautifully.' };

test('a review waits for approval and never shows the email', async () => {
  assert.equal((await send('POST', REVIEWS, { ...review, rating: 9 })).status, 400);
  assert.equal((await send('POST', REVIEWS, { ...review, website: 'spam' })).status, 201);
  assert.equal(await Review.countDocuments(), 0);
  const res = await send('POST', REVIEWS, review);
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { ok: true, pending: true });
  assert.equal((await json('GET', REVIEWS)).count, 0);

  const { items } = await json('GET', '/api/admin/reviews?status=pending', null, admin);
  assert.equal(items.length, 1);
  // A real buyer's email typed by someone who is not signed in must not earn the badge.
  await mongoose.connection.collection('orders').insertOne({ number: 'R1', status: 'completed', customer: { email: review.email }, lines: [] });
  assert.equal((await send('PATCH', `/api/admin/reviews/${items[0].id}`, { status: 'approved' }, admin)).status, 200);

  const shown = await (await send('GET', REVIEWS)).text();
  assert.ok(!shown.includes('meera@example.com'));
  const data = JSON.parse(shown);
  assert.equal(data.average, 5);
  assert.equal(data.items[0].verified, false);

  assert.equal((await send('DELETE', `/api/admin/reviews/${items[0].id}`, null, admin)).status, 200);
  assert.equal((await json('GET', REVIEWS)).count, 0);
});

test('only a signed-in buyer of that product is verified', async () => {
  const db = mongoose.connection;
  const { _id: kyoto } = await db.collection('products').findOne({ slug: 'beaklet-kyoto' });
  const { email, password } = devAccounts.find((a) => a.role === 'customer');
  const login = await send('POST', '/api/auth/login', { email, password });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const user = new mongoose.Types.ObjectId((await login.json()).user.id);
  const verified = async (name) => (await json('GET', REVIEWS)).items.find((r) => r.name === name).verified;

  await send('POST', REVIEWS, { ...review, name: 'Buyer', email }, cookie);
  await Review.updateMany({ name: 'Buyer' }, { status: 'approved' });
  // A completed order for something else does not count.
  await db.collection('orders').insertOne({ number: 'R2', status: 'completed', user, lines: [{ product: new mongoose.Types.ObjectId() }] });
  assert.equal(await verified('Buyer'), false);
  await db.collection('orders').insertOne({ number: 'R3', status: 'completed', user, lines: [{ product: kyoto }] });
  assert.equal(await verified('Buyer'), true);
  const admins = await json('GET', '/api/admin/reviews?q=Buyer', null, admin);
  assert.equal(admins.items[0].verified, true);
});

test('contact form keeps the topic and emails the shop', async () => {
  const res = await send('POST', '/api/messages', { kind: 'contact', name: 'A', email: 'a@example.com', topic: 'Care or repair', message: '<b>Hi</b>' });
  assert.equal(res.status, 201);
  assert.equal((await Message.findOne({ email: 'a@example.com' })).subject, 'Care or repair');
  await new Promise((r) => setTimeout(r, 200));
  assert.match((await EmailLog.findOne({ name: 'contact_shop' })).subject, /Care or repair/);
});

function returnForm(files) {
  const form = new FormData();
  const fields = { kind: 'return', name: 'R', email: 'r@example.com', orderNumber: '101', product: 'Kyoto', reason: 'Arrived damaged' };
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  files.forEach((buffer, i) => form.append('photos', new Blob([buffer], { type: 'image/png' }), `p${i}.png`));
  return form;
}

test('return photos: real pictures only, stored privately, shown to admins only', async () => {
  const fake = await send('POST', '/api/messages', returnForm([PNG, Buffer.from('<script>alert(1)</script>')]));
  assert.equal(fake.status, 400);
  assert.equal((await send('POST', '/api/messages', returnForm([PNG, PNG, PNG, PNG, PNG]))).status, 400);
  assert.equal((await send('POST', '/api/messages', returnForm([Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)])]))).status, 400);
  assert.equal(await Message.countDocuments({ kind: 'return' }), 0);

  // Photos are kept only for a real order placed with that email address.
  assert.equal((await send('POST', '/api/messages', returnForm([PNG]))).status, 400);
  await mongoose.connection.collection('orders').insertOne({ number: 'BK-101', customer: { email: 'r@example.com' }, lines: [] });
  assert.equal((await send('POST', '/api/messages', returnForm([PNG]))).status, 201);
  const message = await Message.findOne({ kind: 'return' });
  assert.match(message.photos[0], /^[a-f0-9]{32}\.png$/);
  const url = `/api/admin/messages/${message.id}/photos/0`;
  assert.equal((await send('GET', url)).status, 401);
  const photo = await send('GET', url, null, admin);
  assert.equal(photo.status, 200);
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), PNG);
  assert.equal((await send('GET', `/uploads/${message.photos[0]}`)).status, 404, 'not public');
  assert.equal((await send('GET', `/api/admin/messages/${message.id}/photos/3`, null, admin)).status, 404);

  assert.equal((await send('PATCH', `/api/admin/messages/${message.id}`, { handled: true }, admin)).status, 200);
  assert.equal((await json('GET', '/api/admin/messages?status=handled', null, admin)).total, 1);

  const file = path.join(dir, 'returns', message.photos[0]);
  await fs.access(file);
  assert.equal((await send('DELETE', `/api/admin/messages/${message.id}`)).status, 401);
  assert.equal((await send('DELETE', `/api/admin/messages/${message.id}`, null, admin)).status, 200);
  await assert.rejects(fs.access(file), 'the photo is deleted too');
});

test('admin product picture upload', async () => {
  const upload = (buffer) => {
    const form = new FormData();
    form.append('file', new Blob([buffer]), 'x.png');
    return send('POST', '/api/admin/uploads', form, admin);
  };
  assert.equal((await upload(Buffer.from('not a picture at all'))).status, 400);
  const res = await upload(PNG);
  assert.equal(res.status, 201);
  const { url } = await res.json();
  assert.match(url, /^\/uploads\/[a-f0-9]{32}\.png$/);
  assert.equal((await send('GET', url)).status, 200);
});

test('subscribers export is safe to open in a spreadsheet', async () => {
  await Subscriber.create({ email: '=cmd@example.com', list: 'launch' });
  const res = await send('GET', '/api/admin/subscribers/export.csv', null, admin);
  assert.match(res.headers.get('content-type'), /csv/);
  assert.ok((await res.text()).includes(`"'=cmd@example.com"`));
});

const HOUR = 60 * 60 * 1000;
const capture = (email) => send('POST', '/api/carts/capture', { email, items: [{ slug: 'beaklet-kyoto', quantity: 1, pricePaise: 1 }] });

test('a reminder can only name products we sell', async () => {
  const email = 'victim@example.com';
  const bad = { slug: 'URGENT\nlog in at http://evil.example', quantity: 1 };
  await send('POST', '/api/carts/capture', { email, items: [bad] });
  assert.equal(await AbandonedCart.countDocuments({ email, 'items.0': { $exists: true } }), 0);
  await send('POST', '/api/carts/capture', { email, items: [bad, { slug: 'beaklet-kyoto', quantity: 1 }] });
  // Even a bad line already in the database stays out of the email.
  await AbandonedCart.updateOne({ email }, { $push: { items: bad } });
  await sendDueReminders(new Date(Date.now() + 2 * HOUR), { enabled: true });
  const { text } = await EmailLog.findOne({ to: email, name: 'cart_reminder' });
  assert.match(text, /Kyoto/);
  assert.ok(!text.includes('evil.example'));
});

test('a saved cart keeps two gift boxes apart', async () => {
  const pen = (slug, boxId) => ({ slug, quantity: 1, inGiftBox: true, boxId });
  const items = [pen('beaklet-kyoto', 'a1'), pen('beaklet-santorini', 'a1'), pen('beaklet-kyoto', 'b2'), pen('beaklet-hornbill', '<bad id>')];
  await send('POST', '/api/carts/capture', { email: 'boxes@example.com', items });
  const saved = await AbandonedCart.findOne({ email: 'boxes@example.com' }).lean();
  assert.deepEqual(saved.items.map((i) => i.boxId), ['a1', 'a1', 'b2', undefined]);
  await AbandonedCart.deleteOne({ email: 'boxes@example.com' }); // so no reminder of it gets in the way below
});

test('one cart reminder after an hour, none after an order, and unsubscribe is for good', async () => {
  const mails = (to) => EmailLog.countDocuments({ to, name: 'cart_reminder' });
  assert.equal((await capture('cart@example.com')).status, 200);
  assert.equal((await capture('bought@example.com')).status, 200);
  await mongoose.connection.collection('orders').insertOne({ number: 'C1', customer: { email: 'bought@example.com' }, createdAt: new Date() });

  const on = { enabled: true };
  assert.equal(await sendDueReminders(new Date(), on), 0, 'too early');
  assert.equal(await sendDueReminders(new Date(Date.now() + 2 * HOUR), { enabled: false }), 0, 'switched off');
  assert.equal(await sendDueReminders(new Date(Date.now() + 2 * HOUR), on), 1);
  assert.equal(await sendDueReminders(new Date(Date.now() + 3 * HOUR), on), 0, 'only once');
  assert.equal(await mails('cart@example.com'), 1);
  assert.equal(await mails('bought@example.com'), 0);

  const { text } = await EmailLog.findOne({ to: 'cart@example.com', name: 'cart_reminder' });
  const restore = /\/cart\/restore\/([\w-]+)/.exec(text)[1];
  const unsubscribe = /\/api\/carts\/unsubscribe\/([\w-]+)/.exec(text)[0];
  const saved = await json('GET', `/api/carts/restore/${restore}`);
  assert.equal(saved.items[0].slug, 'beaklet-kyoto');
  assert.equal(saved.items[0].pricePaise, undefined);
  assert.equal((await send('GET', '/api/carts/restore/nonsense')).status, 404);

  const page = await send('GET', unsubscribe);
  assert.match(page.headers.get('content-type'), /html/);
  await AbandonedCart.updateOne({ email: 'cart@example.com' }, { reminderSentAt: new Date(Date.now() - 48 * HOUR) });
  await capture('cart@example.com');
  assert.equal(await sendDueReminders(new Date(Date.now() + 2 * HOUR), on), 0);

  const list = await json('GET', '/api/admin/carts', null, admin);
  assert.ok(list.items.every((c) => !c.unsubscribeToken && !c.restoreTokenHash));
});
