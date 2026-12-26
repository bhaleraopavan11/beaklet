@echo off
rem Runs every check that needs installed packages and a local server. Use a normal terminal (not an AI sandbox).
rem Everything stays on this computer: a throw-away database and a pretend Razorpay. Logs go to qa\logs.
cd /d "%~dp0..\.."
call node qa/automation/evidence.mjs 10-npm-ci npm ci || exit /b 1
call node qa/automation/evidence.mjs 11-lint npm run lint
call node qa/automation/evidence.mjs 12-developer-tests npm test
call node qa/automation/evidence.mjs 13-build npm run build
call node qa/automation/evidence.mjs 14-qa-tests npm run test:qa
call node qa/automation/evidence.mjs 15-npm-audit-prod npm audit --omit=dev
echo.
echo Done. Results are in qa\logs. Browser journeys: see e2e\playwright.config.js
