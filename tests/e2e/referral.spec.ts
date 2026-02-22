import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Referral link → attribution → delayed payout marker', async ({ page }) => {
  await page.goto('/account/referrals');
  const link = await page.locator('[data-testid="referral-link"]').inputValue().catch(async () => {
    return await page.locator('[data-testid="referral-link"]').textContent();
  });
  expect(link).toBeTruthy();
  await page.context().clearCookies();
  await page.goto(link!);
  await page.getByRole('button', { name: /get started/i }).click();
  await page.getByLabel(/email/i).fill(`ref_${Date.now()}@example.com`);
  await page.getByLabel(/first name/i).fill('Riley');
  await page.getByRole('button', { name: /send code/i }).click();
  const code = await page.locator('[data-testid="magic-code"]').textContent().catch(()=> '000000');
  await page.getByLabel(/code/i).fill(code || '000000');
  await page.getByRole('button', { name: /verify/i }).click();
  await page.goto('/account');
  await expect(page.getByText(/referred by/i)).toBeVisible();
  await expect(page.getByText(/payout.*21/i)).toBeVisible();
});
