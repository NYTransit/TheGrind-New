import type { Request, Response, NextFunction } from "express";

interface RequestLog {
  method: string;
  url: string;
  userAgent?: string;
  ip: string;
  timestamp: string;
  responseTime?: number;
  statusCode?: number;
  errorMessage?: string;
  userId?: string;
}

/**
 * Enhanced request logging middleware
 */
export function requestLogger() {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    
    const logData: RequestLog = {
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      timestamp: new Date().toISOString(),
      userId: (req as any).user?.id
    };

    // Log the request
    if (req.path.startsWith('/api')) {
      console.log(`🔵 ${logData.method} ${logData.url} - ${logData.ip}`);
    }

    // Capture response
    const originalSend = res.send;
    res.send = function(body) {
      logData.responseTime = Date.now() - startTime;
      logData.statusCode = res.statusCode;
      
      // Log errors and slow requests
      if (res.statusCode >= 400) {
        try {
          const bodyObj = typeof body === 'string' ? JSON.parse(body) : body;
          logData.errorMessage = bodyObj?.message || bodyObj?.error || 'Unknown error';
        } catch {
          logData.errorMessage = 'Parse error';
        }
        
        console.error(`🔴 ${logData.method} ${logData.url} ${logData.statusCode} - ${logData.errorMessage} (${logData.responseTime}ms)`);
      } else if (logData.responseTime && logData.responseTime > 5000) {
        console.warn(`🟡 SLOW: ${logData.method} ${logData.url} ${logData.statusCode} (${logData.responseTime}ms)`);
      } else if (req.path.startsWith('/api')) {
        console.log(`🟢 ${logData.method} ${logData.url} ${logData.statusCode} (${logData.responseTime}ms)`);
      }
      
      return originalSend.call(this, body);
    };

    next();
  };
}

/**
 * Rate limiting helper for monitoring
 */
export function detectAnomalousRequests() {
  const requestCounts = new Map<string, { count: number, lastReset: number }>();
  const WINDOW_MS = 60000; // 1 minute
  const MAX_REQUESTS = 100; // per minute per IP
  
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    
    if (!requestCounts.has(ip)) {
      requestCounts.set(ip, { count: 0, lastReset: now });
    }
    
    const record = requestCounts.get(ip)!;
    
    // Reset counter if window has passed
    if (now - record.lastReset > WINDOW_MS) {
      record.count = 0;
      record.lastReset = now;
    }
    
    record.count++;
    
    // Log suspicious activity
    if (record.count > MAX_REQUESTS) {
      console.warn(`⚠️  HIGH REQUEST RATE: ${ip} - ${record.count} requests in last minute`);
      
      // Could implement rate limiting here
      // return res.status(429).json({ message: 'Too many requests' });
    }
    
    next();
  };
}