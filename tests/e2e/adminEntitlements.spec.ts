import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Admin: view user, flip entitlement, and revoke', async ({ request }) => {
  const base = process.env.BACKEND_URL;
  const user = { email: `admcheck_${Date.now()}@example.com` };
  await request.post(`${base}/api/uat/create-user`, { data: user }).catch(()=>{});
  const flip = await request.post(`${base}/api/admin/entitlements/flip`, { data: { email: user.email, plan: 'annual' } });
  expect([200,204]).toContain(flip.status());
  const info = await request.get(`${base}/api/admin/users?email=${encodeURIComponent(user.email)}`);
  expect(info.ok()).toBeTruthy();
  const body = await info.json().catch(()=>({}));
  expect(String(body.entitlement || '')).toMatch(/annual|paid/i);
  const rev = await request.post(`${base}/api/admin/entitlements/revoke`, { data: { email: user.email } });
  expect([200,204]).toContain(rev.status());
});
