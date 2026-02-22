import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Quality/Copyright checks API returns PASS for sample item', async ({ request }) => {
  const res = await request.post(process.env.BACKEND_URL + '/api/quality/check', { data: { itemId: 'sample-1' } });
  expect([200,202]).toContain(res.status());
  const json = await res.json().catch(()=>({}));
  expect(String(json.status || '')).toMatch(/pass|queued/i);
});
