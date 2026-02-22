import { test, expect } from '@playwright/test';

test.describe('Diagnostic Flow', () => {
  test('should complete English diagnostic successfully', async ({ page }) => {
    // Navigate to diagnostic page
    await page.goto('/');
    
    // Check if landing page loads
    await expect(page.locator('body')).not.toHaveClass('loading');
    
    // Navigate to diagnostic (adjust selectors based on actual UI)
    await page.click('[data-testid="start-diagnostic"]');
    
    // Verify diagnostic page loads
    await expect(page.locator('[data-testid="diagnostic-container"]')).toBeVisible();
    
    // Answer a few questions (mock flow)
    for (let i = 0; i < 3; i++) {
      // Wait for question to load
      await expect(page.locator('[data-testid="question-text"]')).toBeVisible();
      
      // Select first answer choice
      await page.click('[data-testid="choice-A"]');
      
      // Click next (or submit if last question)
      const nextButton = page.locator('[data-testid="next-question"], [data-testid="submit-answer"]');
      await nextButton.click();
      
      // Small delay to allow for navigation
      await page.waitForTimeout(500);
    }
    
    // Check if results or progress is shown
    await expect(page.locator('[data-testid="diagnostic-progress"], [data-testid="diagnostic-results"]')).toBeVisible();
  });

  test('should handle authentication properly', async ({ page }) => {
    await page.goto('/');
    
    // Check if auth state is handled correctly
    const authButton = page.locator('[data-testid="login-button"], [data-testid="signup-button"]');
    await expect(authButton).toBeVisible();
    
    // Test that protected routes redirect appropriately
    await page.goto('/dashboard');
    
    // Should redirect to login or show auth prompt
    await expect(page).toHaveURL(/\/(login|auth|signup)/);
  });

  test('should display proper error messages', async ({ page }) => {
    // Test API error handling
    await page.route('/api/auth/user', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Server error' })
      });
    });
    
    await page.goto('/');
    
    // Should handle errors gracefully, not crash
    await expect(page.locator('body')).not.toHaveText(/500|Error|undefined/);
  });
});

test.describe('Payment Flow', () => {
  test('should show upgrade prompts correctly', async ({ page }) => {
    await page.goto('/');
    
    // Navigate through app to find upgrade prompts
    // This test would need to be tailored to your specific upgrade flow
    
    // Check if Stripe elements load (in test mode)
    const upgradeButton = page.locator('[data-testid="upgrade-button"], [data-testid="subscribe-button"]');
    
    if (await upgradeButton.isVisible()) {
      await upgradeButton.click();
      
      // Verify payment form loads
      await expect(page.locator('[data-testid="payment-form"], .StripeElement')).toBeVisible();
    }
  });
});

test.describe('Security Headers', () => {
  test('should have proper security headers', async ({ page }) => {
    const response = await page.goto('/');
    
    // Verify security headers are present
    const headers = response?.headers() || {};
    
    // Check for security headers (adjust based on your helmet config)
    expect(headers['x-frame-options'] || headers['X-Frame-Options']).toBeDefined();
    expect(headers['x-content-type-options'] || headers['X-Content-Type-Options']).toBe('nosniff');
    
    // Verify no x-powered-by header
    expect(headers['x-powered-by'] || headers['X-Powered-By']).toBeUndefined();
  });
});