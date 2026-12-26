// WooCommerce importer conversions (the database part of the import needs a running MongoDB).
import assert from 'node:assert/strict';
import test from 'node:test';
import { plainText, stateName, toAddress, toDate, toPaise } from '../../../server/src/import/convert.js';
import { INDIAN_STATES } from '../../../server/src/lib/orderInput.js';

test('[MIG-01] money text becomes exact paise', () => {
  assert.deepEqual(['3753.00', '1.005', '1.004', '-12.5', '', undefined].map(toPaise), [375300, 101, 100, -1250, 0, 0]);
  for (const bad of ['abc', '1,000.00']) assert.throws(() => toPaise(bad), bad);
});

test('[MIG-02] every WooCommerce India state code maps to a state the checkout accepts', () => {
  const codes = 'AP AR AS BR CT GA GJ HR HP JK JH KA KL LA MP MH MN ML MZ NL OR PB RJ SK TN TS TR UK UP WB AN CH DH DL LD PY'.split(' ');
  for (const code of codes) assert.ok(INDIAN_STATES.includes(stateName(code)), code);
});

test('[MIG-03] *_gmt dates are read as UTC', () => {
  assert.equal(toDate('2026-01-01T00:00:00').toISOString(), '2026-01-01T00:00:00.000Z');
});

test('[MIG-04] review HTML becomes plain text', () => {
  assert.equal(plainText('<p>Nice &amp; smooth<br/>pen &#8377;</p>'), 'Nice & smooth\npen ₹');
});

test('[MIG-05] an empty WooCommerce address is not imported as an address', () => {
  assert.equal(toAddress({ first_name: 'A', state: 'MH' }), null);
  assert.equal(toAddress({ address_1: '1 St', state: 'MH' }, '999').phone, '999');
});
