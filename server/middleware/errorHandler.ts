import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

/**
 * Comprehensive error handler middleware
 */
export function errorHandler(
  error: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): Response | void {
  // Log the error with context
  console.error(`❌ ${req.method} ${req.path} - ${error.name}:`, {
    message: error.message,
    stack: error.stack,
    body: req.body,
    query: req.query,
    headers: req.headers,
    userId: (req as any).user?.id,
    timestamp: new Date().toISOString(),
  });

  // Handle different error types
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Invalid input data",
      errors: error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
        code: e.code
      }))
    });
  }

  // Stripe errors
  if (error.name === 'StripeInvalidRequestError') {
    return res.status(400).json({
      success: false,
      message: "Payment processing error",
      error: error.message,
      code: error.code
    });
  }

  // Database errors
  if (error.code === '23505') { // Unique constraint violation
    return res.status(409).json({
      success: false,
      message: "Duplicate entry - this record already exists",
      code: 'DUPLICATE_ENTRY'
    });
  }

  if (error.code === '23503') { // Foreign key violation
    return res.status(400).json({
      success: false,
      message: "Invalid reference - related record not found",
      code: 'INVALID_REFERENCE'
    });
  }

  if (error.code === '42P01') { // Relation does not exist
    return res.status(500).json({
      success: false,
      message: "Database schema error - please contact support",
      code: 'SCHEMA_ERROR'
    });
  }

  // Authentication errors
  if (error.message.includes('Unauthorized') || error.statusCode === 401) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
      code: 'UNAUTHORIZED'
    });
  }

  // Validation errors
  if (error.statusCode === 400) {
    return res.status(400).json({
      success: false,
      message: error.message || "Bad request",
      code: 'VALIDATION_ERROR'
    });
  }

  // Default 500 error
  const statusCode = error.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 
      ? "Internal server error - please try again or contact support" 
      : error.message,
    code: error.code || 'INTERNAL_ERROR',
    ...(isDevelopment && {
      stack: error.stack,
      details: error.details
    })
  });
}

/**
 * Async error wrapper to catch promise rejections
 */
export function asyncHandler<T extends Request, U extends Response>(
  fn: (req: T, res: U, next: NextFunction) => Promise<any>
) {
  return (req: T, res: U, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * 404 handler
 */
export function notFoundHandler(req: Request, res: Response): Response {
  return res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
    code: 'NOT_FOUND'
  });
}