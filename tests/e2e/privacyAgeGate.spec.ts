import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Age gate + consent required', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel(/email/i).fill(`teen_${Date.now()}@example.com`);
  await page.getByLabel(/birth year/i).fill('2015');
  await page.getByRole('button', { name: /send code/i }).click();
  await expect(page.getByText(/must be 15/i)).toBeVisible();
  await page.getByLabel(/birth year/i).fill('2008');
  await page.getByRole('button', { name: /send code/i }).click();
  await expect(page.getByLabel(/agree to terms/i)).toBeVisible();
});
