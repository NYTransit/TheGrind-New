import type { Express, Request, Response } from "express";
import { asyncHandler } from "../middleware/errorHandler";

/**
 * Monitoring and diagnostics routes following 500 error checklist
 */
export function registerMonitoringRoutes(app: Express): void {
  
  // Environment variables check
  app.get("/api/monitor/env", asyncHandler(async (req: Request, res: Response) => {
    const requiredVars = [
      'DATABASE_URL', 'STRIPE_SECRET_KEY', 'JWT_ACCESS_SECRET', 
      'JWT_REFRESH_SECRET', 'OPENAI_API_KEY'
    ];
    
    const optionalVars = [
      'VITE_STRIPE_PUBLIC_KEY', 'VITE_STRIPE_MONTHLY_PRICE_ID',
      'VITE_STRIPE_ANNUAL_PRICE_ID', 'VITE_STRIPE_DISCOUNT_PRICE_ID'
    ];
    
    const envStatus = {
      required: requiredVars.map(envVar => ({
        name: envVar,
        present: !!process.env[envVar],
        value: process.env[envVar] ? '[REDACTED]' : undefined
      })),
      optional: optionalVars.map(envVar => ({
        name: envVar,
        present: !!process.env[envVar],
        value: process.env[envVar] ? '[REDACTED]' : undefined
      }))
    };
    
    const missingRequired = envStatus.required.filter(env => !env.present);
    
    res.json({
      status: missingRequired.length === 0 ? 'healthy' : 'unhealthy',
      environment: process.env.NODE_ENV,
      missingRequired: missingRequired.map(env => env.name),
      envStatus,
      requestId: req.requestId,
      timestamp: new Date().toISOString()
    });
  }));

  // Database schema validation
  app.get("/api/monitor/schema", asyncHandler(async (req: Request, res: Response) => {
    const { db } = await import("../db");
    
    // Check critical tables exist
    const tables = [
      'users', 'user_levels', 'items', 'attempts', 'entitlements', 
      'school_domains', 'entitlement_audit'
    ];
    
    const tableChecks = [];
    
    for (const tableName of tables) {
      try {
        const result = await db.execute(`
          SELECT column_name, data_type, is_nullable 
          FROM information_schema.columns 
          WHERE table_name = '${tableName}' 
          ORDER BY ordinal_position
        `);
        
        tableChecks.push({
          table: tableName,
          status: 'exists',
          columns: result.length
        });
      } catch (error) {
        tableChecks.push({
          table: tableName,
          status: 'missing',
          error: error instanceof Error ? error.message : 'Unknown'
        });
      }
    }
    
    const missingTables = tableChecks.filter(check => check.status === 'missing');
    
    res.json({
      status: missingTables.length === 0 ? 'healthy' : 'unhealthy',
      missingTables: missingTables.map(t => t.table),
      tableChecks,
      requestId: req.requestId,
      timestamp: new Date().toISOString()
    });
  }));

  // Route diagnostics
  app.get("/api/monitor/routes", asyncHandler(async (req: Request, res: Response) => {
    const routes = [
      { path: '/api/auth/user', method: 'GET', description: 'User authentication' },
      { path: '/api/stripe/create-checkout', method: 'POST', description: 'Stripe checkout' },
      { path: '/api/stripe/verify-payment', method: 'POST', description: 'Payment verification' },
      { path: '/health', method: 'GET', description: 'Health check' },
      { path: '/api/diagnostic/start', method: 'POST', description: 'Start diagnostic' },
      { path: '/api/practice/question', method: 'GET', description: 'Practice questions' }
    ];
    
    res.json({
      status: 'healthy',
      registeredRoutes: routes,
      totalRoutes: routes.length,
      requestId: req.requestId,
      timestamp: new Date().toISOString()
    });
  }));

  // Error simulation for testing (development only)
  if (process.env.NODE_ENV === 'development') {
    app.get("/api/monitor/test-error", asyncHandler(async (req: Request, res: Response) => {
      const errorType = req.query.type as string || 'generic';
      
      switch (errorType) {
        case 'validation':
          throw new Error('Test validation error');
        case 'database':
          const { db } = await import("../db");
          await db.execute('SELECT * FROM nonexistent_table');
          break;
        case 'stripe':
          const Stripe = await import('stripe');
          const stripe = new Stripe.default('invalid_key', { apiVersion: "2025-07-30.basil" });
          await stripe.prices.list();
          break;
        case 'timeout':
          await new Promise(resolve => setTimeout(resolve, 10000));
          break;
        default:
          throw new Error('Test generic error');
      }
      
      res.json({ message: 'Error test completed' });
    }));
  }

  // Performance metrics
  app.get("/api/monitor/metrics", asyncHandler(async (req: Request, res: Response) => {
    const metrics = {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      pid: process.pid,
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      requestId: req.requestId,
      timestamp: new Date().toISOString()
    };
    
    res.json(metrics);
  }));
}