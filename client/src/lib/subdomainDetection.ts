/**
 * Smart Subdomain Detection System
 * 
 * Uses explicit domain constants instead of hostname inference
 */

import { MAIN_ORIGIN, APP_ORIGIN } from './constants';

export interface SubdomainConfig {
  isAppSubdomain: boolean;
  isMainDomain: boolean;
  currentHostname: string;
  appDomain: string;
  mainDomain: string;
}

// Routes that should only be available on the app subdomain
const APP_ONLY_ROUTES = [
  '/', '/dashboard', '/home', '/daily', '/practice', '/progress', 
  '/settings', '/baseline', '/subscribe', '/billing'
];

// Routes that should only be available on the main domain
const MAIN_DOMAIN_ROUTES = [
  '/about', '/pricing', '/contact', '/legal', '/privacy',
  '/auth/signin', '/auth/signup', '/auth/verify'
];

export function getSubdomainConfig(): SubdomainConfig {
  return {
    isAppSubdomain: location.origin === APP_ORIGIN,
    isMainDomain: location.origin === MAIN_ORIGIN,
    currentHostname: window.location.hostname,
    appDomain: new URL(APP_ORIGIN).host,
    mainDomain: new URL(MAIN_ORIGIN).host,
  };
}

export function shouldRedirectToAppDomain(
  isAuthenticated: boolean, 
  currentPath: string, 
  config: SubdomainConfig
): string | null {
  // Don't redirect if already on app domain
  if (config.isAppSubdomain) return null;
  
  // Don't redirect during verification process
  if (currentPath.startsWith('/auth/verify')) return null;
  
  // Redirect authenticated users accessing app routes from main domain
  if (isAuthenticated && APP_ONLY_ROUTES.some(route => 
    currentPath.startsWith(route) || currentPath === route
  )) {
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
    return `${protocol}//${config.appDomain}${currentPath}`;
  }
  
  return null;
}

export function shouldRedirectToMainDomain(
  isAuthenticated: boolean, 
  currentPath: string, 
  config: SubdomainConfig
): string | null {
  // Don't redirect if already on main domain
  if (config.isMainDomain) return null;
  
  // Don't redirect during verification process
  if (currentPath.startsWith('/auth/verify')) return null;
  
  // Redirect unauthenticated users trying to access app subdomain
  if (!isAuthenticated && config.isAppSubdomain) {
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
    // Always redirect unauthenticated users to signin
    return `${protocol}//${config.mainDomain}/auth/signin`;
  }
  
  // Redirect authenticated users accessing main-only routes from app domain
  if (isAuthenticated && MAIN_DOMAIN_ROUTES.some(route => 
    currentPath === route || (route === '/' && currentPath === '/')
  )) {
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
    return `${protocol}//${config.mainDomain}${currentPath}`;
  }
  
  return null;
}

export function performSmartRedirect(
  isAuthenticated: boolean, 
  isLoading: boolean, 
  currentPath: string
): void {
  // Don't redirect during auth loading
  if (isLoading) return;
  
  const config = getSubdomainConfig();
  
  // In development, don't perform subdomain redirects
  if (config.currentHostname.includes('localhost') || 
      config.currentHostname.includes('replit') ||
      process.env.NODE_ENV === 'development') {
    console.log('Smart redirect: Skipping subdomain redirects in development environment');
    return;
  }
  
  // Check for app domain redirect
  const appRedirect = shouldRedirectToAppDomain(isAuthenticated, currentPath, config);
  if (appRedirect) {
    console.log(`Smart redirect: Moving authenticated user to app domain: ${appRedirect}`);
    window.location.href = appRedirect;
    return;
  }
  
  // Check for main domain redirect
  const mainRedirect = shouldRedirectToMainDomain(isAuthenticated, currentPath, config);
  if (mainRedirect) {
    console.log(`Smart redirect: Moving to main domain: ${mainRedirect}`);
    window.location.href = mainRedirect;
    return;
  }
  
  console.log(`Smart redirect: No redirect needed for path: ${currentPath}, auth: ${isAuthenticated}, domain: ${config.currentHostname}`);
}

export function getOptimalDomainForRoute(route: string, isAuthenticated: boolean): 'app' | 'main' {
  // App routes should go to app domain when authenticated
  if (isAuthenticated && APP_ONLY_ROUTES.some(r => route.startsWith(r))) {
    return 'app';
  }
  
  // Main routes should go to main domain
  if (MAIN_DOMAIN_ROUTES.some(r => route === r || route.startsWith(r))) {
    return 'main';
  }
  
  // Default: authenticated users go to app, unauthenticated go to main
  return isAuthenticated ? 'app' : 'main';
}