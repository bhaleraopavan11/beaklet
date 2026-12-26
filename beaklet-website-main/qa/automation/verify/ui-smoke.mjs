// UI-01..05: renders the admin Security page, both sign-in forms, the order page a customer sees and the
// admin status panel, with a stubbed server. No browser. Needs react-test-renderer 18.3.1 next to the installed packages:
//   node qa/automation/verify/ui-smoke.mjs
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { build } = require('esbuild');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { MemoryRouter, Route, Routes } = require('react-router-dom');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = path.join(root, 'qa', 'logs', 'ui-bundle.cjs');
await build({
  stdin: {
    contents: `
      export { default as Security } from './client/src/admin/pages/Security.jsx';
      export { default as SignIn } from './client/src/admin/SignIn.jsx';
      export { default as Login } from './client/src/pages/account/Login.jsx';
      export { default as OrderPlaced } from './client/src/pages/OrderPlaced.jsx';
      export { StatusPanel } from './client/src/admin/pages/OrderActions.jsx';
      export { AuthProvider } from './client/src/context/AuthContext.jsx';`,
    resolveDir: root,
    loader: 'js',
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  external: ['react', 'react/jsx-runtime', 'react-router-dom'],
  outfile: out,
  logLevel: 'error',
});
const ui = require(out);
await rm(out);

const calls = [];
let replies = {};
globalThis.fetch = async (url, options = {}) => {
  const body = options.body && JSON.parse(options.body);
  calls.push({ url, body });
  const [status, data] = replies[url]?.(body) || [404, { error: 'unexpected ' + url }];
  return new Response(JSON.stringify(data), { status });
};
globalThis.document = { title: '', body: { classList: { add() {}, remove() {} } } };
globalThis.window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);

const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));
const render = async (element) => {
  let view;
  await act(async () => (view = create(React.createElement(MemoryRouter, null, element))));
  await settle();
  return view;
};
const text = (view) => JSON.stringify(view.toJSON());
const input = (view, match) => view.root.findAll((n) => n.type === 'input' && match(n.props))[0];
const type = (view, match, value) => act(async () => input(view, match).props.onChange({ target: { value } }));
const submit = async (view, index = 0) => {
  await act(async () => view.root.findAll((n) => n.type === 'form')[index].props.onSubmit({ preventDefault() {} }));
  await settle();
};

// UI-01: enrolment
replies = {
  '/api/admin/security': () => [200, { enabled: false, available: true, required: false, recoveryCodesLeft: 0 }],
  '/api/admin/security/mfa/setup': () => [200, { secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP' }],
  '/api/admin/security/mfa/enable': ({ code }) => (code === '123456' ? [200, { recoveryCodes: ['AAAA-BBBB-CCCC-DDDD'] }] : [400, { error: 'no', fields: { code: 'That code is not right.' } }]),
};
let view = await render(React.createElement(ui.Security));
await type(view, (p) => p.name === 'password', 'my password');
await submit(view);
assert.match(text(view), /JBSW.*Y3DP|JBSW Y3DP/);
await type(view, (p) => p.name === 'code', '000000');
await submit(view);
assert.match(text(view), /That code is not right/);
await type(view, (p) => p.name === 'code', '123456');
await submit(view);
assert.match(text(view), /AAAA-BBBB-CCCC-DDDD/);
assert.deepEqual(calls.find((c) => c.url.endsWith('/setup')).body, { password: 'my password' });
console.log('PASS UI-01 admin Security page: password, key, wrong code, code, recovery codes');

// UI-02: admin sign-in asks for the code, then sends it
calls.length = 0;
let signedIn;
replies = {
  '/api/auth/login': ({ code }) =>
    code ? [200, { user: { role: 'admin' } }] : [401, { error: 'Enter the 6-digit code', fields: { code: 'Enter the 6-digit code' } }],
};
view = await render(React.createElement(ui.SignIn, { user: null, onUser: (u) => (signedIn = u), onSignOut() {} }));
await type(view, (p) => p.type === 'email', 'boss@example.com');
await type(view, (p) => p.type === 'password', 'pw');
await submit(view);
assert.ok(input(view, (p) => p.autoComplete === 'one-time-code'), 'code box shown');
await type(view, (p) => p.autoComplete === 'one-time-code', '654321');
await submit(view);
assert.deepEqual(signedIn, { role: 'admin' });
assert.equal(calls.at(-1).body.code, '654321');
console.log('PASS UI-02 admin sign-in form asks for and sends the code');

// UI-03: the shop's login form does the same for an admin
calls.length = 0;
replies['/api/auth/me'] = () => [200, { user: null }];
view = await render(React.createElement(ui.AuthProvider, null, React.createElement(ui.Login)));
await type(view, (p) => p.name === 'email' && p.autoComplete === 'username', 'boss@example.com');
await type(view, (p) => p.name === 'password', 'pw');
await submit(view);
await type(view, (p) => p.name === 'code', '654321');
await submit(view);
assert.equal(calls.filter((c) => c.url === '/api/auth/login').at(-1).body.code, '654321');
console.log('PASS UI-03 shop login form asks for and sends the code');

// UI-04: the order page says what happened to the order, and offers an invoice only when there is one
const orderPage = async (order) => {
  replies = {
    '/api/auth/me': () => [200, { user: null }],
    '/api/orders/BK-1': () => [200, { number: 'BK-1', lines: [], subtotalPaise: 100, totalPaise: 100, paymentMethod: 'razorpay', ...order }],
  };
  let page;
  await act(async () => {
    const route = React.createElement(Route, { path: '/order-placed/:number/', element: React.createElement(ui.OrderPlaced) });
    const tree = React.createElement(ui.AuthProvider, null, React.createElement(Routes, null, route));
    page = create(React.createElement(MemoryRouter, { initialEntries: ['/order-placed/BK-1/'] }, tree));
  });
  await settle();
  const heading = page.root.findByType('h1').children.join('');
  const invoiceLinks = page.root.findAll((n) => n.type === 'a' && /invoice/.test(n.props.href || '')).length;
  return { heading, invoiceLinks };
};
for (const [status, heading] of [['cancelled', 'Order cancelled'], ['failed', 'Payment did not go through'], ['refunded', 'Order refunded']]) {
  assert.deepEqual(await orderPage({ status }), { heading, invoiceLinks: 0 });
}
assert.deepEqual(await orderPage({ status: 'processing', invoiceNumber: 'BKL-000001' }), { heading: 'Order received', invoiceLinks: 1 });
console.log('PASS UI-04 order page heading follows the status; invoice link only when there is one');

// UI-05: an unpaid online order is not moved forward without a warning
calls.length = 0;
replies = { '/api/admin/orders/BK-2': () => [200, { number: 'BK-2' }] };
const changeStatus = async (order, status) => {
  let panel;
  await act(async () => {
    panel = create(React.createElement(ui.StatusPanel, { order, onChange() {} }), {
      createNodeMock: () => ({ open: false, showModal() {}, close() {} }),
    });
  });
  await act(async () => panel.root.findByType('select').props.onChange({ target: { value: status } }));
  const button = panel.root.findAllByType('button').find((b) => b.children.join('').includes('Change status'));
  await act(async () => button.props.onClick());
  await settle();
  return panel;
};
const unpaid = await changeStatus({ number: 'BK-2', status: 'pending', paymentMethod: 'razorpay', totalPaise: 100, payment: {} }, 'processing');
assert.match(text(unpaid), /is not paid/);
assert.equal(calls.length, 0);
await changeStatus({ number: 'BK-2', status: 'processing', paymentMethod: 'cod', totalPaise: 100 }, 'completed');
assert.deepEqual(calls.map((c) => [c.url, c.body]), [['/api/admin/orders/BK-2', { status: 'completed' }]]);
console.log('PASS UI-05 unpaid online order asks first; a cash order does not');
