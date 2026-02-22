import type { Request, Response, NextFunction } from "express";
import { entitlementService, type EntitlementObject } from "../services/entitlementService";
import { jwtAuthService } from "../services/jwtAuthService";

// Extend Express Request to include entitlement and user info
declare global {
  namespace Express {
    interface Request {
      entitlement?: EntitlementObject;
      userId?: string;
      user?: any;
    }
  }
}

/**
 * Authentication gate - Block anonymous access to protected routes
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  let userId: string | null = null;

  // Try JWT authentication first
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  
  if (token && token !== '' && token !== 'undefined') {
    const payload = jwtAuthService.verifyAccessToken(token);
    if (payload) {
      userId = payload.userId;
      req.user = payload;
      req.userId = userId;
      return next();
    }
  }

  // Fallback to session auth for compatibility (demo sessions no longer supported)
  if (req.session?.userId) {
    userId = req.session.userId;
    req.userId = userId;
    return next();
  }

  // No valid authentication found
  res.status(401).json({ 
    message: "Authentication required",
    code: "AUTH_REQUIRED"
  });
}

/**
 * Entitlement middleware - Fetch and enforce access control
 */
export async function requireEntitlement(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({ 
      message: "Authentication required",
      code: "AUTH_REQUIRED"
    });
    return;
  }

  try {
    // Fetch entitlement for the authenticated user
    const entitlement = await entitlementService.getUserEntitlement(req.userId);
    
    if (!entitlement) {
      res.status(403).json({ 
        message: "No subscription found. Please start your free trial.",
        code: "NO_ENTITLEMENT"
      });
      return;
    }

    // Check access based on entitlement state
    const accessCheck = await entitlementService.checkAccess(req.userId);
    
    if (!accessCheck.hasAccess) {
      // Different responses for different states
      switch (entitlement.state) {
        case "trial_expired":
          res.status(402).json({
            message: "Your free trial has expired. Upgrade to continue using The Grind.",
            code: "TRIAL_EXPIRED",
            entitlement,
            upgradeUrl: "/subscribe"
          });
          return;

        case "paid_grace":
          // Allow access but show warning
          req.entitlement = entitlement;
          res.setHeader('X-Billing-Warning', 'payment-required');
          return next();

        default:
          res.status(403).json({
            message: accessCheck.reason || "Access denied",
            code: "ACCESS_DENIED",
            entitlement
          });
          return;
      }
    }

    // Access granted - attach entitlement to request
    req.entitlement = entitlement;
    next();
    
  } catch (error) {
    console.error("Error fetching entitlement:", error);
    
    // Fail gracefully with least privilege
    res.status(503).json({ 
      message: "Unable to verify subscription status. Please try again.",
      code: "ENTITLEMENT_ERROR",
      retryable: true
    });
  }
}

/**
 * Read-only access middleware - For history, billing, etc.
 */
export async function requireReadOnlyAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({ 
      message: "Authentication required",
      code: "AUTH_REQUIRED"
    });
    return;
  }

  try {
    const entitlement = await entitlementService.getUserEntitlement(req.userId);
    
    if (!entitlement) {
      res.status(403).json({ 
        message: "No subscription found",
        code: "NO_ENTITLEMENT"
      });
      return;
    }

    // All authenticated users with entitlements can access read-only features
    req.entitlement = entitlement;
    next();
    
  } catch (error) {
    console.error("Error fetching entitlement for read-only access:", error);
    
    res.status(503).json({ 
      message: "Unable to verify subscription status. Please try again.",
      code: "ENTITLEMENT_ERROR",
      retryable: true
    });
  }
}

/**
 * Admin middleware - For admin panel access
 */
export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({ 
      message: "Authentication required",
      code: "AUTH_REQUIRED"
    });
    return;
  }

  // Check if user is admin (you'll need to implement admin role checking)
  // For now, this is a placeholder
  const isAdmin = process.env.NODE_ENV === 'development'; // Dev-only for now
  
  if (!isAdmin) {
    res.status(403).json({
      message: "Admin access required",
      code: "ADMIN_REQUIRED"
    });
    return;
  }

  next();
}

/**
 * Utility middleware to check clock skew and update expired entitlements
 */
export async function entitlementMaintenance(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Run this periodically (not on every request in production)
  if (Math.random() < 0.01) { // 1% of requests
    try {
      await entitlementService.processExpirations();
    } catch (error) {
      console.error("Error processing entitlement expirations:", error);
      // Don't block the request on maintenance errors
    }
  }
  
  next();
}

/**
 * Development-only middleware for testing different entitlement states
 */
export function developmentEntitlementOverride(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'development' && req.query.entitlementOverride) {
    const override = req.query.entitlementOverride as string;
    
    // Mock entitlement for development testing
    req.entitlement = {
      state: override as any,
      source: "admin",
      version: 1,
      trialEndsAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
      periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    };
    
    console.log(`Development: Overriding entitlement to ${override}`);
  }
  
  next();
}