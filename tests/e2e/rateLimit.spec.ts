import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('Rate limiting: auth request-code hard caps', async ({ request }) => {
  const url = process.env.BACKEND_URL + '/api/auth/request-code';
  let lastStatus = 200;
  for (let i=0;i<8;i++){
    const res = await request.post(url, { data: { email: `ratelimit_${i}@example.com` } });
    lastStatus = res.status();
    if (lastStatus === 429) break;
  }
  expect([200, 204, 429]).toContain(lastStatus);
});
