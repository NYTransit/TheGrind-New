import type { Express } from "express";
import express from "express";
import Stripe from "stripe";
import { entitlementService } from "../services/entitlementService";
import { storage } from "../storage";
import { paymentRateLimit } from "../middleware/rateLimiter";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

// CRITICAL SECURITY FIX #4: Remove invalid API version (use account default)
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Webhook endpoint secret for verifying Stripe signatures
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

export function registerStripeWebhook(app: Express): void {
  
  /**
   * Stripe webhook handler - The source of truth for paid states
   */
  app.post('/webhook/stripe', express.raw({ type: 'application/json' }), paymentRateLimit.middleware(), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event: Stripe.Event;

    try {
      // Verify webhook signature if secret is configured
      if (endpointSecret && sig) {
        event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
      } else {
        // In development, skip signature verification
        event = JSON.parse(req.body.toString());
        console.warn("⚠️  Stripe webhook signature verification skipped (development mode)");
      }
    } catch (err: any) {
      console.error(`❌ Webhook signature verification failed:`, err.message);
      return res.status(400).json({ error: `Webhook Error: ${err.message}` });
    }

    console.log(`✅ Stripe webhook received: ${event.type} (${event.id})`);

    try {
      await processStripeEvent(event);
      res.json({ received: true });
    } catch (error) {
      console.error(`❌ Error processing Stripe webhook ${event.type}:`, error);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  });
}

/**
 * Process different Stripe event types
 */
async function processStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
      await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
      break;
      
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      await handleSubscriptionChange(event.data.object as Stripe.Subscription);
      break;
      
    case 'customer.subscription.deleted':
      await handleSubscriptionCanceled(event.data.object as Stripe.Subscription);
      break;
      
    case 'invoice.payment_succeeded':
      await handlePaymentSucceeded(event.data.object as Stripe.Invoice);
      break;
      
    case 'invoice.payment_failed':
      await handlePaymentFailed(event.data.object as Stripe.Invoice);
      break;
      
    case 'customer.subscription.trial_will_end':
      await handleTrialWillEnd(event.data.object as Stripe.Subscription);
      break;
      
    default:
      console.log(`🔄 Unhandled Stripe event type: ${event.type}`);
  }
}

/**
 * Handle successful checkout completion
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
  if (!session.customer || !session.subscription) {
    console.warn("⚠️  Checkout session missing customer or subscription");
    return;
  }

  try {
    // Find user by Stripe customer ID
    const user = await storage.getUserByStripeCustomerId(session.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${session.customer}`);
      return;
    }

    // Get subscription details
    const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
    const periodEnd = new Date((subscription as any).current_period_end * 1000);

    // Update user's Stripe info
    await storage.updateUserStripeInfo(user.id, {
      stripeCustomerId: session.customer as string,
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      subscriptionEndsAt: periodEnd,
    });

    // Activate paid subscription
    await entitlementService.activatePaidSubscription(
      user.id,
      periodEnd,
      `checkout.session.completed:${session.id}`
    );

    console.log(`✅ Activated subscription for user ${user.id}`);
    
    // Process referral rewards if this user was referred
    await processReferralRewards(user.id, subscription);
    
  } catch (error) {
    console.error("❌ Error handling checkout completion:", error);
    throw error;
  }
}

/**
 * Handle subscription creation or updates
 */
async function handleSubscriptionChange(subscription: Stripe.Subscription): Promise<void> {
  try {
    const user = await storage.getUserByStripeCustomerId(subscription.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${subscription.customer}`);
      return;
    }

    const periodEnd = new Date((subscription as any).current_period_end * 1000);

    // Update user's subscription info
    await storage.updateUserStripeInfo(user.id, {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      subscriptionEndsAt: periodEnd,
    });

    // Update entitlement based on subscription status
    if (subscription.status === 'active') {
      await entitlementService.activatePaidSubscription(
        user.id,
        periodEnd,
        `subscription.${subscription.status}:${subscription.id}`
      );
      
      // Process referral rewards for new active subscriptions
      await processReferralRewards(user.id, subscription);
    } else if (subscription.status === 'past_due') {
      await entitlementService.enterGracePeriod(
        user.id,
        `subscription.past_due:${subscription.id}`
      );
    }

    console.log(`✅ Updated subscription for user ${user.id} (status: ${subscription.status})`);
    
  } catch (error) {
    console.error("❌ Error handling subscription change:", error);
    throw error;
  }
}

/**
 * Handle subscription cancellation
 */
async function handleSubscriptionCanceled(subscription: Stripe.Subscription): Promise<void> {
  try {
    const user = await storage.getUserByStripeCustomerId(subscription.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${subscription.customer}`);
      return;
    }

    // Update user's subscription info
    await storage.updateUserStripeInfo(user.id, {
      subscriptionStatus: 'canceled',
    });

    // Note: User keeps access until period_end, handled by periodic expiration processing
    console.log(`✅ Marked subscription canceled for user ${user.id}`);
    
  } catch (error) {
    console.error("❌ Error handling subscription cancellation:", error);
    throw error;
  }
}

/**
 * Handle successful payment
 */
async function handlePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
  if (!invoice.customer || !(invoice as any).subscription) return;

  try {
    const user = await storage.getUserByStripeCustomerId(invoice.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${invoice.customer}`);
      return;
    }

    // Get subscription to determine period end
    const subscription = await stripe.subscriptions.retrieve((invoice as any).subscription as string);
    const periodEnd = new Date((subscription as any).current_period_end * 1000);

    // Activate or reactivate subscription
    await entitlementService.activatePaidSubscription(
      user.id,
      periodEnd,
      `payment.succeeded:${invoice.id}`
    );

    console.log(`✅ Payment succeeded for user ${user.id}`);
    
  } catch (error) {
    console.error("❌ Error handling successful payment:", error);
    throw error;
  }
}

/**
 * Handle failed payment
 */
async function handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
  if (!invoice.customer || !(invoice as any).subscription) return;

  try {
    const user = await storage.getUserByStripeCustomerId(invoice.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${invoice.customer}`);
      return;
    }

    // Enter grace period
    await entitlementService.enterGracePeriod(
      user.id,
      `payment.failed:${invoice.id}`
    );

    console.log(`⚠️  Payment failed for user ${user.id}, entered grace period`);
    
  } catch (error) {
    console.error("❌ Error handling failed payment:", error);
    throw error;
  }
}

/**
 * Handle trial ending soon
 */
async function handleTrialWillEnd(subscription: Stripe.Subscription): Promise<void> {
  try {
    const user = await storage.getUserByStripeCustomerId(subscription.customer as string);
    if (!user) {
      console.error(`❌ User not found for Stripe customer: ${subscription.customer}`);
      return;
    }

    // This is primarily for email notifications (implement as needed)
    console.log(`📧 Trial ending soon for user ${user.id}`);
    
  } catch (error) {
    console.error("❌ Error handling trial ending notification:", error);
    throw error;
  }
}

/**
 * Process referral rewards when a user subscribes
 */
async function processReferralRewards(userId: string, subscription: Stripe.Subscription): Promise<void> {
  try {
    // Check if this user was referred
    const referrals = await storage.getReferralsForReferredUser(userId);
    const pendingReferral = referrals.find(r => r.status === 'pending');
    
    if (!pendingReferral) {
      console.log(`No pending referral found for user ${userId}`);
      return;
    }
    
    // Determine product tier based on subscription
    let productTier = 'monthly';
    if (subscription.items?.data?.[0]?.price?.id) {
      const priceId = subscription.items.data[0].price.id;
      if (priceId.includes('annual') || priceId.includes('year')) {
        productTier = 'annual';
      }
    }
    
    // Update referral status to approved and set rewards
    await storage.updateReferral(pendingReferral.id, {
      status: 'approved',
      productTier,
      referrerReward: '10.00',
      referredReward: '10.00',
      rewardedAt: new Date(),
    });
    
    console.log(`✅ Referral rewards approved for referral ${pendingReferral.id} (${userId} referred by ${pendingReferral.referrerId})`);
    
    // In a real implementation, you would:
    // 1. Create Stripe credits/coupons for both users
    // 2. Send notification emails about the rewards
    // 3. Update user account credits/balance
    
  } catch (error) {
    console.error(`❌ Error processing referral rewards for user ${userId}:`, error);
    // Don't throw - referral processing should not block subscription activation
  }
}