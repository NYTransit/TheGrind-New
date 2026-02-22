import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users } from "../../shared/schema";

interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  services: {
    database: 'healthy' | 'unhealthy';
    stripe: 'healthy' | 'unhealthy';
    auth: 'healthy' | 'unhealthy';
  };
  errors: string[];
}

/**
 * Comprehensive health check endpoint
 */
export function registerHealthCheck(app: Express): void {
  app.get('/health', async (req: Request, res: Response) => {
    const startTime = Date.now();
    const errors: string[] = [];
    
    const healthStatus: HealthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      services: {
        database: 'healthy',
        stripe: 'healthy',
        auth: 'healthy'
      },
      errors: []
    };

    // Test database connection
    try {
      await db.execute('SELECT 1');
    } catch (error) {
      healthStatus.services.database = 'unhealthy';
      errors.push(`Database error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    // Test critical tables exist
    try {
      await db.select().from(users).limit(1);
    } catch (error) {
      healthStatus.services.database = 'unhealthy';
      errors.push(`Storage error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    // Test Stripe configuration
    try {
      if (!process.env.STRIPE_SECRET_KEY) {
        throw new Error('STRIPE_SECRET_KEY not configured');
      }
    } catch (error) {
      healthStatus.services.stripe = 'unhealthy';
      errors.push(`Stripe error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    // Test auth configuration
    try {
      if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
        throw new Error('JWT secrets not configured');
      }
    } catch (error) {
      healthStatus.services.auth = 'unhealthy';
      errors.push(`Auth error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    // Determine overall status
    const unhealthyServices = Object.values(healthStatus.services).filter(s => s === 'unhealthy').length;
    if (unhealthyServices > 0) {
      healthStatus.status = unhealthyServices >= 2 ? 'unhealthy' : 'degraded';
    }

    healthStatus.errors = errors;

    const responseTime = Date.now() - startTime;
    const statusCode = healthStatus.status === 'healthy' ? 200 : 
                      healthStatus.status === 'degraded' ? 200 : 503;

    res.status(statusCode).json({
      ...healthStatus,
      responseTime: `${responseTime}ms`
    });

    // Log health check results
    if (healthStatus.status !== 'healthy') {
      console.warn(`🔍 Health check ${healthStatus.status}:`, errors);
    }
  });

  // Readiness probe for Kubernetes/deployment systems
  app.get('/ready', async (req: Request, res: Response) => {
    try {
      // Quick database check
      await db.execute('SELECT 1');
      res.status(200).json({ status: 'ready' });
    } catch (error) {
      res.status(503).json({ 
        status: 'not ready', 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Liveness probe for Kubernetes/deployment systems
  app.get('/alive', (req: Request, res: Response) => {
    res.status(200).json({ 
      status: 'alive',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });
}