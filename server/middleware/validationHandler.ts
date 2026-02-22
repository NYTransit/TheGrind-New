import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

interface ValidationOptions {
  body?: z.ZodSchema;
  query?: z.ZodSchema;
  params?: z.ZodSchema;
}

/**
 * Enhanced validation middleware following 500 error checklist
 */
export function validateRequest(options: ValidationOptions) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate request body
      if (options.body) {
        try {
          req.body = options.body.parse(req.body);
        } catch (error) {
          if (error instanceof z.ZodError) {
            console.error(`❌ [${req.requestId}] Body validation failed:`, {
              path: req.path,
              errors: error.errors,
              receivedBody: req.body
            });
            
            return res.status(400).json({
              message: "Invalid request body",
              errors: error.errors.map(err => ({
                field: err.path.join('.'),
                message: err.message,
                received: err.received
              })),
              requestId: req.requestId
            });
          }
          throw error;
        }
      }

      // Validate query parameters
      if (options.query) {
        try {
          req.query = options.query.parse(req.query);
        } catch (error) {
          if (error instanceof z.ZodError) {
            console.error(`❌ [${req.requestId}] Query validation failed:`, {
              path: req.path,
              errors: error.errors,
              receivedQuery: req.query
            });
            
            return res.status(400).json({
              message: "Invalid query parameters",
              errors: error.errors.map(err => ({
                field: err.path.join('.'),
                message: err.message,
                received: err.received
              })),
              requestId: req.requestId
            });
          }
          throw error;
        }
      }

      // Validate URL parameters
      if (options.params) {
        try {
          req.params = options.params.parse(req.params);
        } catch (error) {
          if (error instanceof z.ZodError) {
            console.error(`❌ [${req.requestId}] Params validation failed:`, {
              path: req.path,
              errors: error.errors,
              receivedParams: req.params
            });
            
            return res.status(400).json({
              message: "Invalid URL parameters",
              errors: error.errors.map(err => ({
                field: err.path.join('.'),
                message: err.message,
                received: err.received
              })),
              requestId: req.requestId
            });
          }
          throw error;
        }
      }

      next();
    } catch (error) {
      console.error(`❌ [${req.requestId}] Validation middleware error:`, error);
      next(error);
    }
  };
}

/**
 * Body size and content type validation
 */
export function validatePayload() {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Check content length (default Express limit is 100kb)
      const contentLength = parseInt(req.get('content-length') || '0');
      const maxSize = 10 * 1024 * 1024; // 10MB limit
      
      if (contentLength > maxSize) {
        console.error(`❌ [${req.requestId}] Payload too large: ${contentLength} bytes`);
        return res.status(413).json({
          message: "Payload too large",
          maxSize: `${maxSize / (1024 * 1024)}MB`,
          received: `${Math.round(contentLength / (1024 * 1024) * 100) / 100}MB`,
          requestId: req.requestId
        });
      }

      // Validate JSON content type for POST/PUT/PATCH
      if (['POST', 'PUT', 'PATCH'].includes(req.method) && 
          req.get('content-type') && 
          !req.get('content-type')?.includes('application/json') &&
          !req.get('content-type')?.includes('multipart/form-data')) {
        
        console.error(`❌ [${req.requestId}] Invalid content type: ${req.get('content-type')}`);
        return res.status(415).json({
          message: "Unsupported content type",
          expected: "application/json",
          received: req.get('content-type'),
          requestId: req.requestId
        });
      }

      next();
    } catch (error) {
      console.error(`❌ [${req.requestId}] Payload validation error:`, error);
      next(error);
    }
  };
}