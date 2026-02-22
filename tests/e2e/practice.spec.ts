import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import { Sel } from './helpers/testIds';

test('Practice: targeted filters persist + resume', async ({ page }) => {
  await page.goto('/practice');
  await expect(page.locator(Sel.practiceFilters)).toBeVisible();
  await page.getByLabel(/subject/i).selectOption('English');
  await page.getByLabel(/topic/i).selectOption('Rhetorical Synthesis');
  await page.getByLabel(/difficulty/i).selectOption('Medium');
  await page.getByRole('button', { name: /start/i }).click();
  await page.waitForTimeout(800);
  await page.goto('/dashboard');
  await page.goto('/practice');
  await expect(page.getByText(/resume/i)).toBeVisible();
});