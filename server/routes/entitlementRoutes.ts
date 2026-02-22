import type { Express } from "express";
import { entitlementService } from "../services/entitlementService";
import { requireAuth, requireReadOnlyAccess, requireAdmin } from "../middleware/entitlementMiddleware";
import { storage } from "../storage";

export function registerEntitlementRoutes(app: Express): void {
  
  /**
   * Get current user's entitlement - The core endpoint
   */
  app.get("/api/entitlement", requireAuth, async (req: any, res) => {
    try {
      const entitlement = await entitlementService.getUserEntitlement(req.userId);
      
      if (!entitlement) {
        // New user - check for school domain eligibility
        const user = await storage.getUser(req.userId);
        if (user?.email && user.emailVerifiedAt) {
          const schoolGrant = await entitlementService.processSchoolDomainGrant(req.userId, user.email);
          if (schoolGrant) {
            return res.json(schoolGrant);
          }
          
          // No school domain - create trial
          const trialEntitlement = await entitlementService.createTrialEntitlement(req.userId);
          return res.json(trialEntitlement);
        }
        
        return res.status(404).json({ 
          message: "No entitlement found. Please verify your email to start your free trial.",
          code: "EMAIL_VERIFICATION_REQUIRED"
        });
      }
      
      res.json(entitlement);
    } catch (error) {
      console.error("Error fetching entitlement:", error);
      res.status(500).json({ 
        message: "Failed to fetch subscription status",
        code: "ENTITLEMENT_ERROR"
      });
    }
  });

  /**
   * Admin endpoint to view user entitlement
   */
  app.get("/api/admin/entitlement/:userId", requireAdmin, async (req, res) => {
    try {
      const { userId } = req.params;
      const entitlement = await entitlementService.getUserEntitlement(userId);
      const history = await entitlementService.getEntitlementHistory(userId);
      
      res.json({
        entitlement,
        history: history.slice(0, 20) // Last 20 changes
      });
    } catch (error) {
      console.error("Error fetching user entitlement:", error);
      res.status(500).json({ message: "Failed to fetch user entitlement" });
    }
  });

  /**
   * Admin endpoint to manually set user entitlement
   */
  app.post("/api/admin/entitlement/:userId", requireAdmin, async (req: any, res) => {
    try {
      const { userId } = req.params;
      const { state, reason, trialEndsAt, periodEnd, graceUntil } = req.body;
      
      if (!state || !reason) {
        return res.status(400).json({ 
          message: "State and reason are required" 
        });
      }

      const entitlement = await entitlementService.adminSetEntitlement(
        userId,
        state,
        req.userId, // Admin user ID
        reason,
        {
          trialEndsAt: trialEndsAt ? new Date(trialEndsAt) : undefined,
          periodEnd: periodEnd ? new Date(periodEnd) : undefined,
          graceUntil: graceUntil ? new Date(graceUntil) : undefined,
        }
      );
      
      res.json({
        message: "Entitlement updated successfully",
        entitlement
      });
    } catch (error) {
      console.error("Error updating entitlement:", error);
      res.status(500).json({ message: "Failed to update entitlement" });
    }
  });

  /**
   * Grant free access for promotional purposes
   */
  app.post("/api/admin/grant-free/:userId", requireAdmin, async (req: any, res) => {
    try {
      const { userId } = req.params;
      const { reason } = req.body;
      
      if (!reason) {
        return res.status(400).json({ 
          message: "Reason is required for promotional grants" 
        });
      }

      const entitlement = await entitlementService.grantFreeAccess(
        userId,
        "promo",
        `Promotional grant: ${reason}`
      );
      
      res.json({
        message: "Free access granted successfully",
        entitlement
      });
    } catch (error) {
      console.error("Error granting free access:", error);
      res.status(500).json({ message: "Failed to grant free access" });
    }
  });

  /**
   * User's subscription history (read-only)
   */
  app.get("/api/subscription/history", requireReadOnlyAccess, async (req: any, res) => {
    try {
      const history = await entitlementService.getEntitlementHistory(req.userId);
      
      // Filter out sensitive information for user-facing API
      const publicHistory = history.map(entry => ({
        date: entry.createdAt,
        oldState: entry.oldState,
        newState: entry.newState,
        reason: entry.reason,
        source: entry.actor?.startsWith('stripe') ? 'payment_system' : 
                entry.actor?.startsWith('admin') ? 'support' : 'system'
      }));
      
      res.json({ history: publicHistory });
    } catch (error) {
      console.error("Error fetching subscription history:", error);
      res.status(500).json({ message: "Failed to fetch subscription history" });
    }
  });

  /**
   * Check access without requiring full entitlement middleware
   */
  app.get("/api/access-check", requireAuth, async (req: any, res) => {
    try {
      const accessCheck = await entitlementService.checkAccess(req.userId);
      
      res.json({
        hasAccess: accessCheck.hasAccess,
        entitlement: accessCheck.entitlement,
        shouldShowUpgrade: await entitlementService.shouldShowUpgradePrompt(req.userId),
        shouldShowBillingBanner: await entitlementService.shouldShowBillingBanner(req.userId)
      });
    } catch (error) {
      console.error("Error checking access:", error);
      res.status(500).json({ 
        message: "Failed to check access",
        hasAccess: false
      });
    }
  });

  /**
   * Development endpoint to test entitlement states
   */
  if (process.env.NODE_ENV === 'development') {
    app.post("/api/dev/set-entitlement", requireAuth, async (req: any, res) => {
      try {
        const { state } = req.body;
        
        const entitlement = await entitlementService.adminSetEntitlement(
          req.userId,
          state,
          "dev-override",
          `Development testing: ${state}`,
          {
            trialEndsAt: state === "trial_active" ? new Date(Date.now() + 24 * 60 * 60 * 1000) : undefined,
            periodEnd: state === "paid_active" ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : undefined,
          }
        );
        
        res.json({
          message: `Development: Set entitlement to ${state}`,
          entitlement
        });
      } catch (error) {
        console.error("Error setting development entitlement:", error);
        res.status(500).json({ message: "Failed to set development entitlement" });
      }
    });
  }

  /**
   * Maintenance endpoint to process expirations manually
   */
  app.post("/api/admin/process-expirations", requireAdmin, async (req, res) => {
    try {
      const processedCount = await entitlementService.processExpirations();
      
      res.json({
        message: `Processed ${processedCount} expired entitlements`,
        processedCount
      });
    } catch (error) {
      console.error("Error processing expirations:", error);
      res.status(500).json({ message: "Failed to process expirations" });
    }
  });
}