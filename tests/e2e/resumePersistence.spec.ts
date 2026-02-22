import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Resume persistence: practice + full test survive reloads', async ({ page }) => {
  await page.goto('/practice');
  await page.getByLabel(/subject/i).selectOption('Math');
  await page.getByRole('button', { name: /start/i }).click();
  await page.getByRole('button', { name: /next|submit/i }).first().click().catch(()=>{});
  await page.reload();
  await page.goto('/practice');
  await expect(page.getByText(/resume/i)).toBeVisible();
  await page.goto('/full-test');
  await page.getByRole('button', { name: /start full/i }).click();
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.getByText(/resume/i)).toBeVisible();
});
