# Beaklet QA workspace

Current results: [QA test report](../docs/QA_TEST_REPORT.md) and [release checklist](../docs/RELEASE_CHECKLIST.md).
The [final report](production-readiness/final-report.md) and [defect register](bug-reports/defect-register.md) are
the first QA round, on the code as received; the defects have since been fixed on `engineering/production-readiness`.

## Run
From the project folder, after `npm ci`:

| What | Command |
|---|---|
| Offline and in-process QA checks | `node --test "qa/automation/pure/*.test.mjs" "qa/automation/routes/*.test.mjs"` |
| All QA checks, including a local server | `npm run test:qa` |
| Everything (install, lint, tests, build, audit), normal terminal | `qa\automation\run-full-checks.cmd` |
| Browser journeys | see [playwright.config.js](../e2e/playwright.config.js) |
| Load | `node qa/performance-testing/load.mjs http://localhost:4000 10 30` |

Two scripts render screens or documents without a browser and need extra packages that are not project
dependencies: `verify/ui-smoke.mjs` (`react-test-renderer` 18.3.1) and `verify/login-redirect.mjs` (also
`react-router`; set `QA_DEPS` to the folder). `verify/invoice-render.mjs` turns a test invoice into a picture
(`pdfjs-dist`, `@napi-rs/canvas`).

`verify/sync-scratch.ps1` copies the sources to a scratch folder with flat dependencies. It was used where the
sandbox could not run `npm ci` in the project (no workspace links).

## Folders
`automation` tests and scripts · `logs` command output with exit codes (kept on this computer, not in Git) ·
`bug-reports`, `test-cases`, area reports, `production-readiness`: the first QA round.

Never commit credentials, customer data or logs that contain them.
