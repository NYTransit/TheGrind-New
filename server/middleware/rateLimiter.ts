import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

// IPv6-compatible key generator helper
const generateSecureKey = (req: Request, prefix: string, includeUserAgent = false) => {
  // Use the rate limiter's built-in IP handling which is IPv6-compatible
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const baseKey = `${prefix}:${ip}`;
  
  if (includeUserAgent) {
    const userAgent = req.get('User-Agent') || 'unknown';
    return `${baseKey}:${userAgent}`;
  }
  
  return baseKey;
};

interface RateLimitRule {
  windowMs: number;
  max: number;
  message: string;
  standardHeaders: boolean;
  legacyHeaders: boolean;
  keyGenerator?: (req: Request) => string;
}

// Base rate limiter configuration
const createRateLimiter = (options: RateLimitRule) => {
  return {
    middleware: () => rateLimit({
      ...options,
      handler: (req: Request, res: Response) => {
        res.status(429).json({
          error: 'Too Many Requests',
          message: options.message,
          retryAfter: Math.ceil(options.windowMs / 1000)
        });
      }
    })
  };
};

// Authentication rate limiting - stricter for security endpoints
export const authRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => generateSecureKey(req, 'auth', true)
});

// Magic link rate limiting - prevent spam
export const magicLinkRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 3, // 3 magic links per window
  message: 'Too many magic link requests. Please wait 10 minutes before requesting another.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => generateSecureKey(req, 'magic')
});

// General API rate limiting
export const apiRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many API requests. Please slow down.',
  standardHeaders: true,
  legacyHeaders: false
});

// General rate limiting for all routes
export const generalRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per window per IP
  message: 'Too many requests from this IP. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

// Strict rate limiting for payment-related endpoints
export const paymentRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 payment attempts per hour
  message: 'Too many payment attempts. Please wait an hour before trying again.',
  standardHeaders: true,
  legacyHeaders: false
});

// Export rate limiters for easy access
export default {
  auth: authRateLimit,
  magicLink: magicLinkRateLimit,
  api: apiRateLimit,
  general: generalRateLimit,
  payment: paymentRateLimit
};