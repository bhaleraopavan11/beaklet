// Starts the app with its temporary database (or reuses a running "npm run dev") and drives it in a browser.
//   npm install                      (in the project folder, then)
//   cd e2e; npm install; npx playwright install chromium; npm test
// Never point this at the live shop: it places orders.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: 0,
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: 'npm run dev', cwd: '..', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 180_000 },
});
