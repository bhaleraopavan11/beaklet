// The journey that matters most: a guest buys a pen with cash on delivery and the shop owner sees it.
// Uses the temporary database's published test admin (server/src/data/devAccounts.js).
import { expect, test } from '@playwright/test';
import { devAccounts } from '../server/src/data/devAccounts.js';

const admin = devAccounts.find((a) => a.role === 'admin');

test('guest buys a pen with cash on delivery and the admin sees the order', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/product/beaklet-kyoto/');
  await page.getByRole('button', { name: 'Buy now' }).click();
  await expect(page).toHaveURL(/\/checkout\/?$/);

  await page.getByLabel('Email address').fill(`e2e+${Date.now()}@example.com`);
  await page.getByLabel('First name').fill('Asha');
  await page.getByLabel('Last name').fill('Rao');
  await page.getByLabel('Address', { exact: true }).fill('1 Test Street');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('State').selectOption('Maharashtra');
  await page.getByLabel('PIN Code').fill('411001');
  await page.getByLabel('Phone').fill(`9${String(Date.now()).slice(-9)}`);
  await page.getByRole('radio', { name: /Cash on Delivery/ }).check();
  await page.getByRole('button', { name: 'Place Order' }).click();

  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
  const number = await page.locator('li', { hasText: 'Order number' }).locator('strong').innerText();

  await page.goto('/admin/');
  await page.getByLabel('Email').fill(admin.email);
  await page.getByLabel('Password').fill(admin.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.goto(`/admin/orders/${number}`);
  await expect(page.getByRole('heading', { name: `Order ${number}` })).toBeVisible();
  await expect(page.getByText('to collect on delivery')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the health check and the private order page behave', async ({ page, request }) => {
  expect((await request.get('/api/health')).ok()).toBeTruthy();
  await page.goto('/order-placed/BK-0000/?token=wrong');
  await expect(page.getByRole('alert')).toContainText('not found', { ignoreCase: true });
});
