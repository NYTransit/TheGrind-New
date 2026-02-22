import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('SEO: title, meta description, canonical', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Grind|SAT/i);
  const description = await page.locator('meta[name="description"]').getAttribute('content').catch(()=>null);
  expect(description).toBeTruthy();
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href').catch(()=>null);
  expect(canonical).toBeTruthy();
});
