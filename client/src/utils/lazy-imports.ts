// Lazy loading utilities for bundle optimization
// Reduces initial bundle size by loading components on-demand

import { lazy } from 'react';

// Lazy load heavy pages that aren't immediately needed
export const LazyBaseline = lazy(() => import('../pages/baseline'));
export const LazyPractice = lazy(() => import('../pages/practice'));
export const LazyProgress = lazy(() => import('../pages/progress'));
export const LazySettings = lazy(() => import('../pages/Settings'));

// Lazy load auth pages (only needed during signup/login flow)
export const LazySignup = lazy(() => import('../pages/auth/signup'));
export const LazyVerify = lazy(() => import('../pages/auth/verify'));

// Lazy load admin/heavy features
export const LazyDailyDrop = lazy(() => import('../pages/daily-drop'));
export const LazyPracticeQuestion = lazy(() => import('../pages/practice-question'));

// Bundle analysis helper (development only)
export function logBundleInfo() {
  if (process.env.NODE_ENV === 'development') {

  }
}