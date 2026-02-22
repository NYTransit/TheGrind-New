import { expect } from '@playwright/test';
import { test } from './fixtures/auth';
import fetch from 'node-fetch';

test('Webhook with bad signature is rejected', async () => {
  const res = await fetch(process.env.BACKEND_URL + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': 't=12345,v1=badsignature', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'checkout.session.completed', data: { object: {} } })
  });
  expect([400,401]).toContain(res.status);
});
