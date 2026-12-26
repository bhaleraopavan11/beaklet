// Light load test for an authorised local or staging copy. Never the live shop.
//   node qa/performance-testing/load.mjs http://localhost:4000 [users=10] [seconds=30]
// A staging host must be named explicitly: LOAD_TEST_HOST=new.example.com
// Note: each visitor is limited to 600 price quotes per 10 minutes, so 429s are counted separately.
const [base, users = '10', seconds = '30'] = process.argv.slice(2);
if (!base) {
  console.error('usage: node qa/performance-testing/load.mjs <url> [users] [seconds]');
  process.exit(2);
}
const { hostname } = new URL(base);
const local = ['localhost', '127.0.0.1'].includes(hostname);
if (/^(www\.)?beaklet\.com$/i.test(hostname) || (!local && process.env.LOAD_TEST_HOST !== hostname)) {
  console.error(`refused: ${hostname}. Only localhost, or a staging host named in LOAD_TEST_HOST.`);
  process.exit(2);
}

const quote = { items: [{ slug: 'beaklet-kyoto', quantity: 1, nib: 'F' }], state: 'Maharashtra' };
const SCENARIOS = [
  ['home', '/'],
  ['catalogue', '/api/products'],
  ['product', '/api/products/beaklet-kyoto'],
  ['quote', '/api/orders/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(quote) }],
];

const results = Object.fromEntries(SCENARIOS.map(([name]) => [name, { times: [], errors: 0, limited: 0 }]));
const end = Date.now() + Number(seconds) * 1000;
async function visitor(n) {
  for (let i = n; Date.now() < end; i += 1) {
    const [name, path, options] = SCENARIOS[i % SCENARIOS.length];
    const started = performance.now();
    try {
      const res = await fetch(new URL(path, base), { ...options, signal: AbortSignal.timeout(15_000) });
      await res.arrayBuffer();
      if (res.status === 429) results[name].limited += 1;
      else if (!res.ok) results[name].errors += 1;
      else results[name].times.push(performance.now() - started);
    } catch {
      results[name].errors += 1;
    }
  }
}
await Promise.all(Array.from({ length: Number(users) }, (_, n) => visitor(n)));

const at = (sorted, p) => sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]) : null;
console.log(`target ${base}, ${users} users, ${seconds} s, ${new Date().toISOString()}`);
for (const [name, r] of Object.entries(results)) {
  const t = r.times.sort((a, b) => a - b);
  const average = t.length ? Math.round(t.reduce((s, x) => s + x, 0) / t.length) : null;
  console.log(JSON.stringify({ name, ok: t.length, perSecond: +(t.length / Number(seconds)).toFixed(1), average, p50: at(t, 50), p95: at(t, 95), p99: at(t, 99), errors: r.errors, limited: r.limited }));
}
