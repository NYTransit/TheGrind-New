import { storage } from "../storage";
import type { 
  Entitlement, 
  InsertEntitlement, 
  InsertEntitlementAudit, 
  User 
} from "../../shared/schema";

// Core entitlement states as specified
export type EntitlementState = 
  | "trial_active" 
  | "trial_expired" 
  | "paid_active" 
  | "paid_grace" 
  | "free_forever";

export type EntitlementSource = "stripe" | "school_domain" | "promo" | "admin";

export interface EntitlementObject {
  state: EntitlementState;
  trialEndsAt?: Date;
  periodEnd?: Date;
  graceUntil?: Date;
  source: EntitlementSource;
  lastWebhookAt?: Date;
  version: number;
}

export class EntitlementService {
  private static readonly TRIAL_DURATION_DAYS = 14; // 14-day free trial
  private static readonly GRACE_PERIOD_DAYS = 3; // 3-day grace period for failed payments

  /**
   * Get current entitlement for a user - the single source of truth
   */
  async getUserEntitlement(userId: string): Promise<EntitlementObject | null> {
    try {
      const entitlement = await storage.getEntitlement(userId);
      if (!entitlement) {
        return null;
      }

      // Convert database format to API object
      return {
        state: entitlement.state as EntitlementState,
        trialEndsAt: entitlement.trialEndsAt || undefined,
        periodEnd: entitlement.periodEnd || undefined,
        graceUntil: entitlement.graceUntil || undefined,
        source: entitlement.source as EntitlementSource,
        lastWebhookAt: entitlement.lastWebhookAt || undefined,
        version: entitlement.version,
      };
    } catch (error) {
      console.error("Error fetching entitlement:", error);
      return null;
    }
  }

  /**
   * Create initial entitlement when user verifies email (starts trial)
   */
  async createTrialEntitlement(userId: string, source: EntitlementSource = "admin"): Promise<EntitlementObject> {
    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + (EntitlementService.TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000));

    const entitlementData: InsertEntitlement = {
      userId,
      state: "trial_active",
      trialEndsAt,
      source,
      version: 1,
    };

    const entitlement = await storage.createEntitlement(entitlementData);
    
    await this.auditEntitlementChange(
      userId,
      null,
      "trial_active",
      "system",
      "Trial started after email verification"
    );

    return {
      state: "trial_active",
      trialEndsAt,
      source,
      version: 1,
    };
  }

  /**
   * Grant free_forever access (school domain, promo, admin)
   */
  async grantFreeAccess(userId: string, source: EntitlementSource, reason: string): Promise<EntitlementObject> {
    const existing = await storage.getEntitlement(userId);
    
    const entitlementData: InsertEntitlement = {
      userId,
      state: "free_forever",
      source,
      version: (existing?.version || 0) + 1,
    };

    const entitlement = await storage.updateEntitlement(userId, entitlementData);
    
    await this.auditEntitlementChange(
      userId,
      existing?.state || null,
      "free_forever",
      source === "admin" ? "admin" : "system",
      reason
    );

    return {
      state: "free_forever",
      source,
      version: entitlement.version,
    };
  }

  /**
   * Process Stripe payment success
   */
  async activatePaidSubscription(
    userId: string, 
    periodEnd: Date, 
    stripeEventId: string
  ): Promise<EntitlementObject> {
    const existing = await storage.getEntitlement(userId);
    const now = new Date();

    const entitlementData: InsertEntitlement = {
      userId,
      state: "paid_active",
      periodEnd,
      source: "stripe",
      lastWebhookAt: now,
      version: (existing?.version || 0) + 1,
      // Clear trial/grace fields
      trialEndsAt: null,
      graceUntil: null,
    };

    const entitlement = await storage.updateEntitlement(userId, entitlementData);
    
    await this.auditEntitlementChange(
      userId,
      existing?.state || null,
      "paid_active",
      "stripe_webhook",
      `Payment successful: ${stripeEventId}`,
      { stripeEventId }
    );

    return {
      state: "paid_active",
      periodEnd,
      source: "stripe",
      lastWebhookAt: now,
      version: entitlement?.version || 1,
    };
  }

  /**
   * Process Stripe payment failure (enter grace period)
   */
  async enterGracePeriod(
    userId: string, 
    stripeEventId: string
  ): Promise<EntitlementObject> {
    const existing = await storage.getEntitlement(userId);
    if (!existing) {
      throw new Error("Cannot enter grace period without existing entitlement");
    }

    const now = new Date();
    const graceUntil = new Date(now.getTime() + (EntitlementService.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000));

    const entitlementData: InsertEntitlement = {
      userId,
      state: "paid_grace",
      periodEnd: existing.periodEnd, // Keep existing period end
      graceUntil,
      source: "stripe",
      lastWebhookAt: now,
      version: existing.version + 1,
    };

    const entitlement = await storage.updateEntitlement(userId, entitlementData);
    
    await this.auditEntitlementChange(
      userId,
      existing.state,
      "paid_grace",
      "stripe_webhook",
      `Payment failed, grace period until ${graceUntil.toISOString()}: ${stripeEventId}`,
      { stripeEventId, graceUntil }
    );

    return {
      state: "paid_grace",
      periodEnd: existing.periodEnd || undefined,
      graceUntil,
      source: "stripe",
      lastWebhookAt: now,
      version: entitlement.version,
    };
  }

  /**
   * Check and update expired entitlements (should be run periodically)
   */
  async processExpirations(): Promise<number> {
    const now = new Date();
    let processedCount = 0;

    // Get all entitlements that might need state transitions
    const entitlements = await storage.getAllActiveEntitlements();

    for (const entitlement of entitlements) {
      let needsUpdate = false;
      let newState: EntitlementState = entitlement.state as EntitlementState;

      // Check trial expiration
      if (entitlement.state === "trial_active" && entitlement.trialEndsAt && now > entitlement.trialEndsAt) {
        newState = "trial_expired";
        needsUpdate = true;
      }

      // Check grace period expiration
      if (entitlement.state === "paid_grace" && entitlement.graceUntil && now > entitlement.graceUntil) {
        newState = "trial_expired"; // Downgrade to expired trial
        needsUpdate = true;
      }

      // Check paid subscription expiration (canceled subscriptions)
      if (entitlement.state === "paid_active" && entitlement.periodEnd && now > entitlement.periodEnd) {
        newState = "trial_expired";
        needsUpdate = true;
      }

      if (needsUpdate) {
        await storage.updateEntitlement(entitlement.userId, {
          userId: entitlement.userId,
          state: newState,
          source: entitlement.source,
          version: entitlement.version + 1,
        });

        await this.auditEntitlementChange(
          entitlement.userId,
          entitlement.state,
          newState,
          "system",
          "Automatic expiration processing"
        );

        processedCount++;
      }
    }

    return processedCount;
  }

  /**
   * Check if user has access to protected features
   */
  async checkAccess(userId: string): Promise<{
    hasAccess: boolean;
    entitlement: EntitlementObject | null;
    reason?: string;
  }> {
    const entitlement = await this.getUserEntitlement(userId);
    
    if (!entitlement) {
      return {
        hasAccess: false,
        entitlement: null,
        reason: "No entitlement found"
      };
    }

    // States that grant full access
    const accessGrantedStates: EntitlementState[] = [
      "trial_active",
      "paid_active", 
      "paid_grace", // Allow access during grace period
      "free_forever"
    ];

    const hasAccess = accessGrantedStates.includes(entitlement.state);
    
    return {
      hasAccess,
      entitlement,
      reason: hasAccess ? undefined : `Access denied for state: ${entitlement.state}`
    };
  }

  /**
   * Check if user can access read-only features (history, billing)
   */
  async checkReadOnlyAccess(userId: string): Promise<boolean> {
    const entitlement = await this.getUserEntitlement(userId);
    if (!entitlement) return false;

    // All authenticated users can access read-only features
    return true;
  }

  /**
   * Check if user should see upgrade prompts
   */
  async shouldShowUpgradePrompt(userId: string): Promise<boolean> {
    const entitlement = await this.getUserEntitlement(userId);
    if (!entitlement) return false;

    return entitlement.state === "trial_active" || entitlement.state === "trial_expired";
  }

  /**
   * Check if user should see billing banner (grace period)
   */
  async shouldShowBillingBanner(userId: string): Promise<boolean> {
    const entitlement = await this.getUserEntitlement(userId);
    if (!entitlement) return false;

    return entitlement.state === "paid_grace";
  }

  /**
   * Check if user is eligible for school domain grant
   */
  async checkSchoolDomainEligibility(email: string): Promise<{ eligible: boolean; domain?: string }> {
    const domain = email.split('@')[1];
    if (!domain) return { eligible: false };

    const schoolDomain = await storage.getSchoolDomain(domain);
    if (!schoolDomain || !schoolDomain.active) {
      return { eligible: false };
    }

    return { eligible: true, domain };
  }

  /**
   * Process school domain entitlement after email verification
   */
  async processSchoolDomainGrant(userId: string, email: string): Promise<EntitlementObject | null> {
    const { eligible, domain } = await this.checkSchoolDomainEligibility(email);
    
    if (!eligible || !domain) {
      return null;
    }

    return await this.grantFreeAccess(
      userId,
      "school_domain",
      `School domain grant for ${domain}`
    );
  }

  /**
   * Audit trail for entitlement changes
   */
  private async auditEntitlementChange(
    userId: string,
    oldState: string | null,
    newState: string,
    actor: string,
    reason: string,
    metadata?: any
  ): Promise<void> {
    const auditData: InsertEntitlementAudit = {
      userId,
      oldState,
      newState,
      actor,
      reason,
      metadata,
    };

    await storage.createEntitlementAudit(auditData);
  }

  /**
   * Get user's entitlement history for admin/support
   */
  async getEntitlementHistory(userId: string): Promise<any[]> {
    return await storage.getEntitlementAuditHistory(userId);
  }

  /**
   * Admin override for setting user entitlement
   */
  async adminSetEntitlement(
    userId: string,
    state: EntitlementState,
    adminUserId: string,
    reason: string,
    options?: {
      trialEndsAt?: Date;
      periodEnd?: Date;
      graceUntil?: Date;
    }
  ): Promise<EntitlementObject> {
    const existing = await storage.getEntitlement(userId);

    const entitlementData: InsertEntitlement = {
      userId,
      state,
      source: "admin",
      version: (existing?.version || 0) + 1,
      trialEndsAt: options?.trialEndsAt || null,
      periodEnd: options?.periodEnd || null,
      graceUntil: options?.graceUntil || null,
    };

    const entitlement = await storage.updateEntitlement(userId, entitlementData);
    
    await this.auditEntitlementChange(
      userId,
      existing?.state || null,
      state,
      `admin:${adminUserId}`,
      reason,
      options
    );

    return {
      state,
      trialEndsAt: options?.trialEndsAt,
      periodEnd: options?.periodEnd,
      graceUntil: options?.graceUntil,
      source: "admin",
      version: entitlement.version,
    };
  }
}

// Singleton instance
export const entitlementService = new EntitlementService();