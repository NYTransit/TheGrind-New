import type { Express } from "express";
import Stripe from "stripe";
import { storage } from "../storage";
import { ensureAuthenticated } from "../middleware/authMiddleware";
import { asyncHandler } from "../middleware/errorHandler";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-07-30.basil",
});

export function registerSubscriptionManagementRoutes(app: Express): void {
  
  // Get subscription details
  app.get("/api/subscription/details", 
    ensureAuthenticated,
    asyncHandler(async (req: any, res) => {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      let subscriptionDetails = null;
      
      // If user has Stripe subscription, get detailed info
      if (user.stripeSubscriptionId) {
        try {
          const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
          subscriptionDetails = {
            ...user,
            stripeStatus: subscription.status,
            currentPeriodStart: new Date((subscription as any).current_period_start * 1000),
            currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
            cancelAtPeriodEnd: (subscription as any).cancel_at_period_end,
            stripeSubscriptionId: subscription.id
          };
        } catch (error) {
          console.error(`Failed to fetch Stripe subscription for user ${userId}:`, error);
        }
      }

      res.json(subscriptionDetails || user);
    })
  );

  // Cancel subscription
  app.post("/api/subscription/cancel",
    ensureAuthenticated,
    asyncHandler(async (req: any, res) => {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || !user.stripeSubscriptionId) {
        return res.status(400).json({ 
          message: "No active subscription found" 
        });
      }

      // Check if it's a monthly subscription (only monthly can be canceled)
      if (user.subscriptionPlan !== 'monthly') {
        return res.status(400).json({
          message: "Annual subscriptions cannot be canceled"
        });
      }

      try {
        // Cancel subscription at period end (don't immediately cancel)
        const subscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
          cancel_at_period_end: true
        });

        // Update user status
        await storage.updateUserStripeInfo(userId, {
          subscriptionStatus: 'canceled',
          subscriptionEndsAt: new Date((subscription as any).current_period_end * 1000)
        });

        res.json({
          success: true,
          message: "Subscription canceled successfully",
          endsAt: new Date((subscription as any).current_period_end * 1000)
        });
        
      } catch (error) {
        console.error(`Failed to cancel subscription for user ${userId}:`, error);
        throw new Error("Failed to cancel subscription");
      }
    })
  );

  // Upgrade to annual
  app.post("/api/subscription/upgrade-annual",
    ensureAuthenticated,
    asyncHandler(async (req: any, res) => {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check if user is on monthly plan
      if (user.subscriptionPlan !== 'monthly' || user.subscriptionStatus !== 'active') {
        return res.status(400).json({
          message: "Only active monthly subscribers can upgrade to annual"
        });
      }

      try {
        // Create checkout session for annual upgrade  
        const sessionParams: Stripe.Checkout.SessionCreateParams = {
          customer: user.stripeCustomerId!,
          mode: 'subscription',
          line_items: [{
            price: process.env.VITE_STRIPE_ANNUAL_PRICE_ID!,
            quantity: 1,
          }],
          subscription_data: {
            proration_behavior: 'always_invoice' as any,
          },
          success_url: `${process.env.FRONTEND_URL || 'https://app.grindtestprep.com'}/billing?upgrade=success`,
          cancel_url: `${process.env.FRONTEND_URL || 'https://app.grindtestprep.com'}/billing?upgrade=canceled`,
        };
        
        const session = await stripe.checkout.sessions.create(sessionParams);

        res.json({
          checkoutUrl: session.url,
          sessionId: session.id
        });
        
      } catch (error) {
        console.error(`Failed to create upgrade checkout for user ${userId}:`, error);
        throw new Error("Failed to create upgrade checkout");
      }
    })
  );

  // Get billing history (placeholder for future implementation)
  app.get("/api/subscription/billing-history",
    ensureAuthenticated,
    asyncHandler(async (req: any, res) => {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || !user.stripeCustomerId) {
        return res.json({ invoices: [] });
      }

      try {
        // Get customer's invoices from Stripe
        const invoices = await stripe.invoices.list({
          customer: user.stripeCustomerId,
          limit: 20,
        });

        const formattedInvoices = invoices.data.map(invoice => ({
          id: invoice.id,
          amount: invoice.amount_paid,
          currency: invoice.currency,
          status: invoice.status,
          date: new Date(invoice.created * 1000),
          description: invoice.description || 'The Grind Subscription',
          pdfUrl: invoice.hosted_invoice_url
        }));

        res.json({ invoices: formattedInvoices });
        
      } catch (error) {
        console.error(`Failed to fetch billing history for user ${userId}:`, error);
        res.json({ invoices: [] });
      }
    })
  );
}