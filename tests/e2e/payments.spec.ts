import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import { postStripeWebhook } from './helpers/stripe';

test('Checkout monthly → webhook → entitlement flips', async ({ page }) => {
  await page.goto('/paywall');
  await page.getByRole('button', { name: /monthly/i }).click();
  // Hosted checkout or embedded? Try common flow:
  const frame = page.frameLocator('iframe[name*=checkout], iframe[src*="stripe"]');
  if (await frame.locator('input[name="cardnumber"]').count().catch(()=>0)) {
    await frame.locator('input[name="cardnumber"]').fill('4242424242424242');
    await frame.locator('input[name="exp-date"]').fill('12/34');
    await frame.locator('input[name="cvc"]').fill('123');
    await frame.locator('input[name="postal"]').fill('10001');
    await frame.getByRole('button', { name: /pay|subscribe/i }).click();
  }
  // Simulate webhook
  const res = await postStripeWebhook(process.env.BACKEND_URL + '/api/stripe/webhook', {
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_test_123', customer: 'cus_test_123', mode: 'subscription' } }
  });
  expect(res.ok).toBeTruthy();
  await page.waitForTimeout(1200);
  await page.goto('/account');
  await expect(page.getByText(/plan:.*paid/i)).toBeVisible();
});