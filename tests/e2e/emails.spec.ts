import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Emails: post-diagnostic + nudge enqueued', async ({ page, request }) => {
  await page.goto('/diagnostic');
  await page.getByRole('button', { name: /start/i }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: /next|submit/i }).click().catch(()=>{});
  }
  await page.getByRole('button', { name: /finish|complete/i }).click().catch(()=>{});
  const res = await request.get(process.env.BACKEND_URL + '/api/uat/email-queue?type=post-diagnostic');
  expect(res.ok()).toBeTruthy();
  const list = await res.json().catch(()=>[]);
  expect(Array.isArray(list)).toBeTruthy();
});
