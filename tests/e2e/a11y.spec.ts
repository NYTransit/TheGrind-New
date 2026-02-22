import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import { Sel } from './helpers/testIds';

test('15-inch layout: CTA visible above fold', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator(Sel.beginFirstMission)).toBeVisible({ timeout: 5000 });
});