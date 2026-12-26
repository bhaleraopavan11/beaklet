# Local verification report — 26 December 2026

This report records checks run against the supplied project archive in an isolated Linux container. It is not a production certification.

## Results

| Check | Result | Evidence / limitation |
|---|---|---|
| Offline QA suite | PASS | `npm run test:offline`: 85 tests passed, 0 failed. |
| Full QA suite | BLOCKED | `npm run test:qa`: 85 passed; 18 API integration tests could not initialize because `mongodb-memory-server` could not download MongoDB 7.0.24 (`EAI_AGAIN fastdl.mongodb.org`). |
| ESLint | PASS | `node node_modules/eslint/bin/eslint.js .` completed with no reported lint errors. The `npm run lint` shim itself was not executable in the extracted archive. |
| Frontend production build | BLOCKED | The supplied archive's `client/node_modules` did not contain Vite; `npm run build` failed with `vite: Permission denied`. Reinstall dependencies from the lockfile before retrying. |
| Server test suite | BLOCKED | Requires MongoDB test binary; download was unavailable in this environment. |
| Live MongoDB / Razorpay / SMTP / deployment | NOT TESTED | No external credentials or live services were configured, by design. |

## Reproduce on a developer machine

Use Node.js 20.19+ (Node.js 22 LTS recommended), then from the project root:

```bash
npm ci
npm run lint
npm run test:offline
npm run build
npm test
npm run test:qa
```

`npm run test:offline` covers pure and in-process route tests without downloading the MongoDB test binary. `npm test` and the full `npm run test:qa` require the MongoDB test binary to be available. If network access is unavailable, configure `mongodb-memory-server` to use a locally installed compatible MongoDB binary.

## External settings intentionally blank

Copy `.env.example` to `.env` only when configuring the environment. MongoDB, Razorpay, SMTP, public URL, analytics IDs, WooCommerce import credentials, and admin bootstrap values remain empty placeholders. Do not commit `.env` or real credentials. The development server uses a temporary database when `MONGODB_URI` is empty; its data is disposable and resets on restart.

## Release decision

**NO-GO for production deployment.** The source package can be installed and checked locally, but frontend build, database-backed integration tests, browser/device journeys, payment/email provider tests, backups/restore, monitoring, accessibility, load testing, and owner/business approvals still need verification in the appropriate environment. See `RELEASE_CHECKLIST.md`, `KNOWN_ISSUES.md`, and `GO-LIVE.md`.
