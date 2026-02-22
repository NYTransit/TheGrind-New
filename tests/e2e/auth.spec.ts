import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Logout clears session + JWT; resume blocked', async ({ page }) => {
  await page.goto('/account');
  await page.getByRole('button', { name: /logout/i }).click();
  await page.goto('/practice');
  await expect(page.getByText(/sign in|login/i)).toBeVisible();
});