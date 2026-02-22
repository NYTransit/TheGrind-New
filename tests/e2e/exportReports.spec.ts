import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Export: score report downloads', async ({ page }) => {
  await page.goto('/reports');
  const [ download ] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /export|download/i }).click(),
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();
});
