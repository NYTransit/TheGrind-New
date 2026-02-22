import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      startTime?: number;
    }
  }
}

/**
 * Request ID propagation and timing middleware
 */
export function requestTracker() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Generate unique request ID
    req.requestId = randomUUID();
    req.startTime = Date.now();
    
    // Add request ID to response headers for debugging
    res.setHeader('X-Request-ID', req.requestId);
    
    // Log request entry with full context
    console.log(`🔵 [${req.requestId}] ${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: (req as any).user?.id,
      timestamp: new Date().toISOString()
    });
    
    // Wrap response to capture final status
    const originalSend = res.send;
    res.send = function(body) {
      const duration = Date.now() - (req.startTime || 0);
      const statusIcon = res.statusCode >= 500 ? '🔴' : 
                        res.statusCode >= 400 ? '🟡' : '🟢';
      
      console.log(`${statusIcon} [${req.requestId}] ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);
      
      return originalSend.call(this, body);
    };
    
    next();
  };
}

/**
 * Enhanced error logger that captures full context
 */
export function errorLogger() {
  return (error: any, req: Request, res: Response, next: NextFunction) => {
    const errorContext = {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      ip: req.ip,
      userId: (req as any).user?.id,
      userAgent: req.get('User-Agent'),
      body: req.body,
      query: req.query,
      headers: {
        'content-type': req.get('Content-Type'),
        'authorization': req.get('Authorization') ? '[REDACTED]' : undefined,
        'stripe-signature': req.get('stripe-signature') ? '[PRESENT]' : undefined
      },
      timestamp: new Date().toISOString(),
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        code: error.code,
        statusCode: error.statusCode
      }
    };
    
    console.error(`❌ [${req.requestId}] 500 ERROR:`, errorContext);
    
    next(error);
  };
}