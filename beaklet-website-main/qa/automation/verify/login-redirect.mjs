// SEC-REDIR-01: can a login link send a signed-in customer to another website?
// Runs the app's own redirect_to check (read from Login.jsx) with the real React Router
// (BrowserRouter + useNavigate) and a window that handles URLs the way browsers do.
// Needs react, react-test-renderer and react-router 7.18.8 (the version in package-lock.json):
//   $env:QA_DEPS='<folder containing node_modules>'; node qa/automation/verify/login-redirect.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.join(process.env.QA_DEPS || process.cwd(), 'resolve-from-here.js'));
const React = require('react');
const { act, create } = require('react-test-renderer');
const { BrowserRouter, useNavigate } = require('react-router');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const login = readFileSync(new URL('../../../client/src/pages/account/Login.jsx', import.meta.url), 'utf8');
const localPath = new Function(`return ${/const localPath = (.*);/.exec(login)[1]}`)();

const SITE = 'https://shop.example/my-account/';

function fakeWindow() {
  let current = new URL(SITE);
  const leftSite = [];
  const sameOrigin = (url) => {
    const next = new URL(url, current);
    if (next.origin !== current.origin) throw new DOMException('history state URL must be same origin', 'SecurityError');
    return next;
  };
  const window = {
    location: {
      get href() { return current.href; },
      get origin() { return current.origin; },
      get pathname() { return current.pathname; },
      get search() { return current.search; },
      get hash() { return current.hash; },
      assign(url) {
        const next = new URL(url, current);
        if (next.origin !== current.origin) leftSite.push(next.href);
        current = next;
      },
    },
    history: {
      state: null,
      pushState(state, _title, url) { current = sameOrigin(url); this.state = state; },
      replaceState(state, _title, url) { if (url) current = sameOrigin(url); this.state = state; },
      go() {},
    },
    document: {},
    addEventListener() {},
    removeEventListener() {},
  };
  return { window, leftSite, where: () => current.href };
}

function Go({ to, onBlocked }) {
  const navigate = useNavigate();
  React.useEffect(() => {
    try {
      navigate(to);
    } catch (err) {
      onBlocked(err.message);
    }
  }, [navigate, to, onBlocked]);
  return null;
}

let failed = 0;
for (const query of ['%2Fcheckout%2F', '%2F%2Fevil.example', '%2F%5Cevil.example', 'https%3A%2F%2Fevil.example', '%2F%09%2Fevil.example', '%2F%0A%2Fevil.example']) {
  const requested = new URL(`${SITE}?redirect_to=${query}`).searchParams.get('redirect_to');
  const next = localPath(requested);
  if (!next) {
    console.log(`redirect_to=${query}: refused by the login page`);
    continue;
  }
  const fake = fakeWindow();
  let blocked;
  await act(async () => {
    const go = React.createElement(Go, { to: next, onBlocked: (message) => (blocked = message) });
    create(React.createElement(BrowserRouter, { window: fake.window }, go));
  });
  const offSite = fake.leftSite[0];
  if (offSite) failed += 1;
  const outcome = blocked ? `passed the login check, blocked by React Router ("${blocked}")` : `stayed on site (${fake.where()})`;
  console.log(`redirect_to=${query}: ${offSite ? `SENT TO ANOTHER SITE ${offSite}` : outcome}`);
}
console.log(failed ? `FAIL SEC-REDIR-01: ${failed} crafted link(s) leave the site` : 'PASS SEC-REDIR-01');
process.exitCode = failed ? 1 : 0;
