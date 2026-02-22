// Domain configuration
export const MAIN_ORIGIN = import.meta.env.VITE_MAIN_ORIGIN ?? 'https://grindtestprep.com';
export const APP_ORIGIN = import.meta.env.VITE_APP_ORIGIN ?? 'https://app.grindtestprep.com';
export const API_ORIGIN = import.meta.env.VITE_API_ORIGIN ?? APP_ORIGIN;

export const COLORS = {
  primary: '#6366F1',
  secondary: '#10B981', 
  accent: '#F59E0B',
  dark: '#121212',
} as const;

export const ROUTES = {
  HOME: '/',
  BASELINE: '/baseline',
  DAILY: '/daily',
  PRACTICE: '/practice', 
  PROGRESS: '/progress',
  FRIENDS: '/friends',
  RANK: '/rank',
  PARENT: '/parent',
  SETTINGS: '/settings',
} as const;

export const TRACKS = {
  ENGLISH: 'english',
  MATH: 'math',
} as const;

export const TIMING_BUCKETS = {
  FAST: 'fast',
  NORMAL: 'normal', 
  SLOW: 'slow',
  TIMEOUT: 'timeout',
} as const;

export const LEVEL_SCORE_MAPPING = {
  1: { min: 480, max: 520 },
  2: { min: 500, max: 540 },
  3: { min: 520, max: 560 },
  4: { min: 540, max: 580 },
  5: { min: 560, max: 600 },
  6: { min: 580, max: 620 },
  7: { min: 600, max: 640 },
  8: { min: 620, max: 660 },
  9: { min: 640, max: 680 },
  10: { min: 660, max: 700 },
  11: { min: 680, max: 720 },
  12: { min: 700, max: 800 },
} as const;
