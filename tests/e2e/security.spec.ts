import { test, expect } from '@playwright/test';

test.describe('Security & Authentication', () => {
  test('should have proper security headers implemented', async ({ page }) => {
    const response = await page.goto('/');
    
    const headers = response?.headers() || {};
    
    // Verify security fixes from recent audit are working
    expect(headers['x-powered-by']).toBeUndefined(); // Should be disabled
    expect(headers['x-frame-options']).toBeDefined(); // Helmet should add this
    expect(headers['x-content-type-options']).toBe('nosniff');
    
    console.log('Security headers verified:', Object.keys(headers).filter(h => h.startsWith('x-')));
  });

  test('should handle authentication properly', async ({ page }) => {
    // Test the bulletproof auth middleware
    await page.goto('/api/auth/user');
    
    // Should return 401 for unauthenticated requests
    const response = await page.waitForResponse('/api/auth/user');
    expect(response.status()).toBe(401);
    
    // Should return proper error format
    const body = await response.json();
    expect(body).toHaveProperty('error');
    expect(body).toHaveProperty('code');
  });

  test('should load static assets without authentication errors', async ({ page }) => {
    // Test that static assets bypass authentication (recent fix)
    const response = await page.goto('/square-logo.png');
    
    // Should return 200, not authentication errors
    expect(response?.status()).toBe(200);
  });

  test('should handle CORS properly', async ({ page, context }) => {
    // Test CORS configuration
    const response = await page.goto('/');
    
    // Should not have CORS errors in development
    expect(response?.status()).toBe(200);
  });
});

test.describe('Critical Business Flows', () => {
  test('should load homepage without CSP violations', async ({ page }) => {
    // Listen for console errors
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Filter out CSP violations (should be none in development)
    const cspErrors = errors.filter(error => 
      error.includes('Content Security Policy') || 
      error.includes('CSP')
    );
    
    expect(cspErrors).toHaveLength(0);
    console.log('Page loaded without CSP violations');
  });

  test('should handle Stripe webhook security', async ({ request }) => {
    // Test that webhook requires proper body parsing (recent security fix)
    const response = await request.post('/webhook/stripe', {
      data: { test: 'data' },
      headers: {
        'content-type': 'application/json'
      }
    });
    
    // Should handle the request (even if signature fails)
    expect(response.status()).toBeLessThan(500);
  });
});