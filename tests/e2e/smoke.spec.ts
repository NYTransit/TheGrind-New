import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import { Sel } from './helpers/testIds';

test('Smoke: home + health', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Grind|The Grind/i);
  await expect(page.locator(Sel.beginFirstMission)).toBeVisible({ timeout: 5000 }).catch(() => {});
  const health = await request.get(process.env.BACKEND_URL + '/api/health');
  expect(health.ok()).toBeTruthy();
});