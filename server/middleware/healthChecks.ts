import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users } from "../../shared/schema";
import { sql } from "drizzle-orm";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-07-30.basil",
});

interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'unhealthy';
  responseTime: number;
  error?: string;
  details?: any;
}

/**
 * Comprehensive health check system following the 500 error checklist
 */
export function registerHealthChecks(app: Express): void {
  
  // Quick health endpoint for uptime monitoring
  app.get('/health', async (req: Request, res: Response) => {
    const startTime = Date.now();
    const checks: HealthCheckResult[] = [];
    
    // Database connectivity check
    try {
      const dbStart = Date.now();
      await db.execute(sql`select 1`);
      checks.push({
        service: 'database',
        status: 'healthy',
        responseTime: Date.now() - dbStart
      });
    } catch (error) {
      checks.push({
        service: 'database',
        status: 'unhealthy',
        responseTime: Date.now() - dbStart,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Critical table structure check
    try {
      const tableStart = Date.now();
      await db.select().from(users).limit(1);
      checks.push({
        service: 'user_table',
        status: 'healthy',
        responseTime: Date.now() - tableStart
      });
    } catch (error) {
      checks.push({
        service: 'user_table',
        status: 'unhealthy',
        responseTime: Date.now() - tableStart,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Stripe API connectivity
    try {
      const stripeStart = Date.now();
      await stripe.prices.list({ limit: 1 });
      checks.push({
        service: 'stripe',
        status: 'healthy',
        responseTime: Date.now() - stripeStart
      });
    } catch (error) {
      checks.push({
        service: 'stripe',
        status: 'unhealthy',
        responseTime: Date.now() - stripeStart,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Environment variables check
    const requiredEnvVars = [
      'DATABASE_URL', 'STRIPE_SECRET_KEY', 'JWT_ACCESS_SECRET', 
      'JWT_REFRESH_SECRET', 'OPENAI_API_KEY'
    ];
    
    const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
    checks.push({
      service: 'environment',
      status: missingEnvVars.length === 0 ? 'healthy' : 'unhealthy',
      responseTime: 0,
      error: missingEnvVars.length > 0 ? `Missing: ${missingEnvVars.join(', ')}` : undefined,
      details: { missingVars: missingEnvVars }
    });

    const unhealthyServices = checks.filter(check => check.status === 'unhealthy');
    const overallStatus = unhealthyServices.length === 0 ? 'healthy' : 
                         unhealthyServices.length >= checks.length / 2 ? 'critical' : 'degraded';

    const response = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      totalResponseTime: Date.now() - startTime,
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0',
      requestId: req.requestId,
      checks
    };

    const statusCode = overallStatus === 'healthy' ? 200 : 
                      overallStatus === 'degraded' ? 200 : 503;

    res.status(statusCode).json(response);
  });

  // Dependency-specific health checks
  app.get('/health/database', async (req: Request, res: Response) => {
    try {
      const start = Date.now();
      await db.execute(sql`select version()`);
      
      res.json({
        status: 'healthy',
        responseTime: Date.now() - start,
        timestamp: new Date().toISOString(),
        requestId: req.requestId
      });
    } catch (error) {
      res.status(503).json({
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        requestId: req.requestId
      });
    }
  });

  app.get('/health/stripe', async (req: Request, res: Response) => {
    try {
      const start = Date.now();
      
      // Check if required price IDs exist
      const priceChecks = [];
      const priceIds = [
        process.env.VITE_STRIPE_MONTHLY_PRICE_ID,
        process.env.VITE_STRIPE_ANNUAL_PRICE_ID,
        process.env.VITE_STRIPE_DISCOUNT_PRICE_ID
      ].filter(Boolean);

      for (const priceId of priceIds) {
        try {
          await stripe.prices.retrieve(priceId as string);
          priceChecks.push({ priceId, status: 'valid' });
        } catch (error) {
          priceChecks.push({ 
            priceId, 
            status: 'invalid', 
            error: error instanceof Error ? error.message : 'Unknown' 
          });
        }
      }

      const hasInvalidPrices = priceChecks.some(check => check.status === 'invalid');
      
      res.status(hasInvalidPrices ? 503 : 200).json({
        status: hasInvalidPrices ? 'unhealthy' : 'healthy',
        responseTime: Date.now() - start,
        timestamp: new Date().toISOString(),
        requestId: req.requestId,
        priceChecks
      });
    } catch (error) {
      res.status(503).json({
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        requestId: req.requestId
      });
    }
  });

  // Ready probe for deployment systems
  app.get('/ready', async (req: Request, res: Response) => {
    try {
      await Promise.all([
        db.execute(sql`select 1`),
        stripe.prices.list({ limit: 1 })
      ]);
      
      res.json({ 
        status: 'ready',
        timestamp: new Date().toISOString(),
        requestId: req.requestId
      });
    } catch (error) {
      res.status(503).json({ 
        status: 'not ready',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        requestId: req.requestId
      });
    }
  });

  // Liveness probe
  app.get('/alive', (req: Request, res: Response) => {
    res.json({ 
      status: 'alive',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
      pid: process.pid,
      memory: process.memoryUsage()
    });
  });
}