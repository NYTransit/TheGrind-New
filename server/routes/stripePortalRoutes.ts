import type { Express } from "express";
import Stripe from "stripe";
import { ensureAuthenticated } from "../middleware/authMiddleware";
import { asyncHandler } from "../middleware/errorHandler";
import { storage } from "../storage";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-07-30.basil",
});

export function registerStripePortalRoutes(app: Express): void {
  
  // Create Stripe Customer Portal session
  app.post("/api/stripe/create-portal-session",
    ensureAuthenticated,
    asyncHandler(async (req: any, res) => {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user.stripeCustomerId) {
        return res.status(400).json({ 
          message: "No Stripe customer found. Please subscribe first." 
        });
      }

      try {
        // Create portal session
        const session = await stripe.billingPortal.sessions.create({
          customer: user.stripeCustomerId,
          return_url: `${process.env.FRONTEND_URL || 'https://app.grindtestprep.com'}/settings`,
        });

        res.json({ 
          url: session.url,
          sessionId: session.id 
        });
        
      } catch (error) {
        console.error(`Failed to create portal session for user ${userId}:`, error);
        throw new Error("Failed to create billing portal session");
      }
    })
  );
}