import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('School autocomplete + email domain auto-populate', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel(/email/i).fill(`alex@hunter.cuny.edu`);
  await expect(page.getByLabel(/school name/i)).toHaveValue(/hunter/i, { timeout: 5000 });
  await expect(page.getByLabel(/zip/i)).toHaveValue(/\d{5}/);
  await page.getByLabel(/email/i).fill(`alex@gmail.com`);
  await expect(page.getByLabel(/school name/i)).toHaveValue('', { timeout: 2000 });
  await page.getByLabel(/school name/i).fill('Hun');
  await expect(page.getByRole('option', { name: /hunter/i })).toBeVisible();
});
