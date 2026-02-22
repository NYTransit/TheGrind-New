import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Bad route returns 404 JSON', async ({ request }) => {
  const baseURL = process.env.BACKEND_URL || 'http://localhost:5000';
  const res = await request.get(baseURL + '/api/nope');
  expect(res.status()).toBe(404);
  const json = await res.json().catch(()=>({}));
  expect(String(json.message || '')).toMatch(/not found/i);
});