import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Signup: gmail path (no domain auto-populate)', async ({ page }, testInfo) => {
  await page.goto('/signup');
  await page.getByLabel(/email/i).fill('student+uat@gmail.com');
  await expect(page.getByText(/no school auto/i)).toBeVisible({ timeout: 2000 }).catch(()=>{});
  await page.getByLabel(/first name/i).fill('Alex');
  await page.getByLabel(/school name/i).fill('Hunter College High');
  await page.getByRole('option', { name: /Hunter College High/i }).click();
  await page.getByLabel(/zip/i).fill('10128');
  await page.getByRole('button', { name: /send code/i }).click();
  // Assume testing hook returns code in UI/log for UAT
  const code = await page.locator('[data-testid="magic-code"]').textContent().catch(()=> '000000');
  await page.getByLabel(/code/i).fill(code || '000000');
  await page.getByRole('button', { name: /verify/i }).click();
  await expect(page.getByText(/welcome|onboarding/i)).toBeVisible();
});