import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import { Sel } from './helpers/testIds';

test('Daily Drop flow', async ({ page }) => {
  await page.goto('/');
  await page.locator(Sel.navDailyDrop).click();
  await expect(page.locator(Sel.dailyDropCard)).toBeVisible();
  await page.getByRole('button', { name: /start/i }).click();
  for (let i=0;i<5;i++){
    await page.getByRole('button', { name: /submit/i }).click();
  }
  await expect(page.locator(Sel.streakCounter)).toHaveText(/\d+/);
  await expect(page.locator(Sel.xpCounter)).toHaveText(/\d+/);
});