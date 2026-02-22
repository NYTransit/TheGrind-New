import type { Request, Response, NextFunction } from "express";
import Stripe from "stripe";

/**
 * Specialized Stripe error handling following 500 error checklist
 */
export function stripeErrorHandler() {
  return (error: any, req: Request, res: Response, next: NextFunction) => {
    // Only handle Stripe errors
    if (!(error instanceof Stripe.errors.StripeError)) {
      return next(error);
    }

    console.error(`❌ [${req.requestId}] Stripe Error:`, {
      type: error.type,
      code: error.code,
      message: error.message,
      statusCode: error.statusCode,
      requestId: error.requestId, // Stripe's request ID
      charge: error.charge,
      payment_intent: error.payment_intent,
      source: error.source,
      decline_code: error.decline_code,
      route: req.path,
      method: req.method,
      timestamp: new Date().toISOString()
    });

    // Map Stripe errors to appropriate HTTP responses
    let statusCode = 500;
    let message = "Payment processing error";
    let details: any = { requestId: req.requestId };

    switch (error.type) {
      case 'StripeCardError':
        statusCode = 402;
        message = error.message || "Your card was declined";
        details.decline_code = error.decline_code;
        details.code = error.code;
        break;

      case 'StripeRateLimitError':
        statusCode = 429;
        message = "Too many requests. Please try again later.";
        break;

      case 'StripeInvalidRequestError':
        statusCode = 400;
        message = "Invalid payment request";
        details.param = error.param;
        break;

      case 'StripeAPIError':
        statusCode = 502;
        message = "Payment service temporarily unavailable";
        break;

      case 'StripeConnectionError':
        statusCode = 503;
        message = "Payment service connection error";
        break;

      case 'StripeAuthenticationError':
        statusCode = 500;
        message = "Payment configuration error";
        // Don't expose auth details to client
        break;

      default:
        statusCode = 500;
        message = "Payment processing failed";
    }

    // Add Stripe request ID for debugging
    if (error.requestId) {
      details.stripeRequestId = error.requestId;
    }

    res.status(statusCode).json({
      success: false,
      message,
      ...details
    });
  };
}

/**
 * Webhook signature validation following security checklist
 */
export function validateStripeWebhook(webhookSecret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const sig = req.get('stripe-signature');
      
      if (!sig) {
        console.error(`❌ [${req.requestId}] Missing Stripe signature`);
        return res.status(400).json({
          message: "Missing Stripe signature",
          requestId: req.requestId
        });
      }

      // Validate that we have raw body for signature verification
      if (!req.body || typeof req.body !== 'string') {
        console.error(`❌ [${req.requestId}] Invalid body for webhook verification`);
        return res.status(400).json({
          message: "Invalid webhook body format",
          requestId: req.requestId
        });
      }

      try {
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
          apiVersion: "2025-07-30.basil",
        });

        // Verify the webhook signature
        const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
        
        // Attach verified event to request
        (req as any).stripeEvent = event;
        
        console.log(`✅ [${req.requestId}] Webhook verified: ${event.type}`);
        next();
        
      } catch (err) {
        console.error(`❌ [${req.requestId}] Webhook signature verification failed:`, err);
        return res.status(400).json({
          message: "Invalid webhook signature",
          requestId: req.requestId
        });
      }
      
    } catch (error) {
      console.error(`❌ [${req.requestId}] Webhook validation error:`, error);
      next(error);
    }
  };
}