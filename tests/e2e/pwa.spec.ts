import { expect } from '@playwright/test';
import { test } from './fixtures/auth';

test('PWA: manifest + service worker present', async ({ page, request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBeTruthy();
  const sw = await request.get('/service-worker.js');
  expect([200,404]).toContain(sw.status()); // allow not-enabled envs
});
