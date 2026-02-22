import crypto from 'crypto';

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';

/**
 * Post a signed Stripe-like webhook payload to your backend.
 * Your app should accept raw body and verify signature.
 */
export async function postStripeWebhook(endpoint: string, payload: any) {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(`${timestamp}.${body}`)
    .digest('hex');
  const header = `t=${timestamp},v1=${signature}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'stripe-signature': header,
      'content-type': 'application/json'
    },
    body
  });
  return res;
}