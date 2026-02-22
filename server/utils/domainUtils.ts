/**
 * Domain utilities for handling main domain vs app subdomain URLs
 */

/**
 * Get the app subdomain URL for authenticated user features
 */
export function getAppUrl(): string {
  if (process.env.NODE_ENV === 'production') {
    return 'https://app.grindtestprep.com';
  }
  
  // In Replit development, use the current host
  if (process.env.FRONTEND_URL) {
    return process.env.FRONTEND_URL;
  }
  
  // For Replit development environment - use REPLIT_DOMAINS
  if (process.env.REPLIT_DOMAINS) {
    const domain = process.env.REPLIT_DOMAINS.split(',')[0]; // Take first domain if multiple
    return `https://${domain}`;
  }
  
  // Local development fallback
  return 'http://localhost:5173';
}

/**
 * Get the main marketing domain URL
 */
export function getMainUrl(): string {
  if (process.env.NODE_ENV === 'production') {
    return 'https://grindtestprep.com';
  }
  return process.env.FRONTEND_URL || 'https://localhost:5173';
}

/**
 * Get email-related URLs (preferences, unsubscribe) that should go to app domain
 */
export function getEmailUrls() {
  const appBaseUrl = getAppUrl();
  return {
    preferencesUrl: `${appBaseUrl}/email-preferences`,
    unsubscribeUrl: `${appBaseUrl}/unsubscribe`,
    supportEmail: 'info@grindtestprep.com',
  };
}

/**
 * Get subscription/upgrade URLs that should go to main domain
 */
export function getSubscriptionUrls() {
  const mainBaseUrl = getMainUrl();
  return {
    upgradeUrl: `${mainBaseUrl}/auth/signup-subscription?plan=discount`,
    annualUrl: `${mainBaseUrl}/auth/signup-subscription?plan=annual`,
  };
}