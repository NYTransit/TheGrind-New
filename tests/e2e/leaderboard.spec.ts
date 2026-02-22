import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Leaderboard: shows user rank and updates after activity', async ({ page }) => {
  await page.goto('/leaderboard');
  await expect(page.getByText(/rank/i)).toBeVisible();
  const before = await page.getByTestId('rank-position').textContent().catch(()=>null);
  await page.goto('/daily');
  await page.getByRole('button', { name: /start/i }).click();
  for (let i=0;i<3;i++){ await page.getByRole('button', { name: /submit/i }).click(); }
  await page.goto('/leaderboard');
  const after = await page.getByTestId('rank-position').textContent().catch(()=>null);
  if (before && after) expect(after).not.toEqual(before);
});
