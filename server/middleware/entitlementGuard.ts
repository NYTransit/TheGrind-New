import type { Request, Response, NextFunction } from "express";
import { entitlementService, type EntitlementObject } from "../services/entitlementService";
import { logger } from "../utils/logger";

// Extend Request type for entitlement data
declare global {
  namespace Express {
    interface Request {
      entitlement?: EntitlementObject;
      accessLevel?: 'free' | 'trial' | 'paid' | 'grace' | 'unlimited';
    }
  }
}

/**
 * Bulletproof entitlement middleware with clear error handling
 */
export async function checkEntitlement(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Must have authentication first
  if (!req.userId) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_REQUIRED',
      message: 'Please sign in to check your subscription status'
    });
    return;
  }

  try {
    // Fetch user's entitlement with caching
    const entitlement = await entitlementService.getUserEntitlement(req.userId);
    
    if (!entitlement) {
      // No entitlement = needs trial setup
      res.status(402).json({
        error: 'No subscription found',
        code: 'NO_ENTITLEMENT',
        message: 'Please start your free trial to access this feature',
        action: 'start_trial',
        redirectUrl: '/auth/signup'
      });
      return;
    }

    // Attach entitlement to request
    req.entitlement = entitlement;
    req.accessLevel = mapStateToAccessLevel(entitlement.state);

    // Check if access is allowed
    const accessCheck = await entitlementService.checkAccess(req.userId);
    
    if (!accessCheck.hasAccess) {
      handleAccessDenied(res, entitlement, accessCheck.reason);
      return;
    }

    // Access granted
    next();

  } catch (error) {
    logger.error('Entitlement check failed', { 
      error: error.message, 
      userId: req.userId,
      path: req.path
    });

    // Fail gracefully - allow access but log the issue
    res.status(503).json({
      error: 'Subscription verification temporarily unavailable',
      code: 'ENTITLEMENT_ERROR',
      message: 'Please try again in a moment',
      retryable: true
    });
  }
}

/**
 * Require specific access levels
 */
export function requireAccessLevel(minLevel: 'trial' | 'paid') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.entitlement) {
      res.status(402).json({
        error: 'Subscription verification required',
        code: 'NO_ENTITLEMENT',
        message: 'Please verify your subscription status'
      });
      return;
    }

    const hasRequiredAccess = checkAccessLevel(req.accessLevel || 'free', minLevel);
    
    if (!hasRequiredAccess) {
      handleInsufficientAccess(res, req.entitlement, minLevel);
      return;
    }

    next();
  };
}

/**
 * Soft entitlement check - warns but allows access
 */
export async function warnOnLimitedAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.userId) {
    return next(); // Skip for anonymous users
  }

  try {
    const entitlement = await entitlementService.getUserEntitlement(req.userId);
    
    if (entitlement) {
      req.entitlement = entitlement;
      req.accessLevel = mapStateToAccessLevel(entitlement.state);

      // Add warning headers for limited access
      if (['trial_expired', 'paid_grace'].includes(entitlement.state)) {
        res.setHeader('X-Access-Warning', entitlement.state);
        res.setHeader('X-Upgrade-Url', '/subscribe');
      }
    }

    next();

  } catch (error) {
    logger.warn('Soft entitlement check failed', { error: error.message, userId: req.userId });
    next(); // Continue anyway
  }
}

// Helper functions
function mapStateToAccessLevel(state: string): 'free' | 'trial' | 'paid' | 'grace' | 'unlimited' {
  switch (state) {
    case 'trial_active': return 'trial';
    case 'paid_active': return 'paid';
    case 'paid_grace': return 'grace';
    case 'free_forever': return 'unlimited';
    default: return 'free';
  }
}

function checkAccessLevel(currentLevel: string, requiredLevel: string): boolean {
  const hierarchy = {
    'free': 0,
    'trial': 1,
    'grace': 1, // Same as trial for access purposes
    'paid': 2,
    'unlimited': 3
  };

  return (hierarchy[currentLevel] || 0) >= (hierarchy[requiredLevel] || 0);
}

function handleAccessDenied(res: Response, entitlement: EntitlementObject, reason?: string): void {
  switch (entitlement.state) {
    case 'trial_expired':
      res.status(402).json({
        error: 'Free trial expired',
        code: 'TRIAL_EXPIRED',
        message: 'Your free trial has ended. Upgrade to continue using The Grind.',
        action: 'upgrade',
        redirectUrl: '/subscribe',
        entitlement: {
          state: entitlement.state,
          trialEndedAt: entitlement.trialEndsAt
        }
      });
      break;

    case 'paid_grace':
      res.status(402).json({
        error: 'Payment required',
        code: 'PAYMENT_FAILED',
        message: 'Please update your payment method to continue access.',
        action: 'update_payment',
        redirectUrl: '/billing',
        entitlement: {
          state: entitlement.state,
          gracePeriodEnds: entitlement.paidEndsAt
        }
      });
      break;

    default:
      res.status(403).json({
        error: 'Access denied',
        code: 'ACCESS_DENIED',
        message: reason || 'You do not have permission to access this resource',
        entitlement: {
          state: entitlement.state
        }
      });
  }
}

function handleInsufficientAccess(res: Response, entitlement: EntitlementObject, requiredLevel: string): void {
  const messages = {
    'trial': 'This feature requires an active trial or subscription.',
    'paid': 'This feature is available to subscribers only.'
  };

  res.status(402).json({
    error: 'Insufficient access level',
    code: 'INSUFFICIENT_ACCESS',
    message: messages[requiredLevel] || 'Higher access level required',
    required: requiredLevel,
    current: entitlement.state,
    action: entitlement.state === 'trial_expired' ? 'upgrade' : 'start_trial',
    redirectUrl: entitlement.state === 'trial_expired' ? '/subscribe' : '/auth/signup'
  });
}