import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger';

// Standard error interface
export interface StandardError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
  isOperational?: boolean;
}

// Error types
export class ValidationError extends Error implements StandardError {
  statusCode = 400;
  code = 'VALIDATION_ERROR';
  isOperational = true;
  
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends Error implements StandardError {
  statusCode = 401;
  code = 'AUTHENTICATION_ERROR';
  isOperational = true;
  
  constructor(message: string = 'Authentication required') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends Error implements StandardError {
  statusCode = 403;
  code = 'AUTHORIZATION_ERROR';
  isOperational = true;
  
  constructor(message: string = 'Insufficient permissions') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends Error implements StandardError {
  statusCode = 404;
  code = 'NOT_FOUND';
  isOperational = true;
  
  constructor(message: string = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error implements StandardError {
  statusCode = 409;
  code = 'CONFLICT';
  isOperational = true;
  
  constructor(message: string = 'Resource conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}

export class DatabaseError extends Error implements StandardError {
  statusCode = 500;
  code = 'DATABASE_ERROR';
  isOperational = true;
  
  constructor(message: string = 'Database operation failed') {
    super(message);
    this.name = 'DatabaseError';
  }
}

export class ExternalServiceError extends Error implements StandardError {
  statusCode = 502;
  code = 'EXTERNAL_SERVICE_ERROR';
  isOperational = true;
  
  constructor(message: string = 'External service unavailable') {
    super(message);
    this.name = 'ExternalServiceError';
  }
}

// Standard error response format
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    requestId?: string;
    timestamp: string;
  };
}

// Generate request ID for tracking
function generateRequestId(): string {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
}

// Standardized error handler middleware
export function standardErrorHandler(
  err: StandardError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const requestId = generateRequestId();
  
  // Log the error with context
  const errorContext = {
    requestId,
    method: req.method,
    path: req.path,
    userId: req.session?.userId,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  };
  
  if (err.isOperational) {
    logger.warn('Operational error occurred', {
      ...errorContext,
      error: {
        name: err.name,
        message: err.message,
        code: err.code,
        statusCode: err.statusCode
      }
    });
  } else {
    logger.error('Unexpected error occurred', {
      ...errorContext,
      error: {
        name: err.name,
        message: err.message,
        stack: err.stack
      }
    });
  }
  
  // Determine status code
  const statusCode = err.statusCode || 500;
  
  // Prepare error response
  const errorResponse: ErrorResponse = {
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred',
      requestId,
      timestamp: new Date().toISOString()
    }
  };
  
  // Include details in development mode or for validation errors
  if (process.env.NODE_ENV === 'development' || err instanceof ValidationError) {
    errorResponse.error.details = err.details;
  }
  
  // Send error response
  res.status(statusCode).json(errorResponse);
}

// Async error wrapper for route handlers
export function asyncHandler<T extends Request, U extends Response>(
  fn: (req: T, res: U, next: NextFunction) => Promise<any>
) {
  return (req: T, res: U, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Validation error handler for Zod
export function handleValidationError(error: z.ZodError): ValidationError {
  const details = error.errors.map(err => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code
  }));
  
  return new ValidationError('Validation failed', details);
}

// Database error mapper
export function handleDatabaseError(error: any): DatabaseError | ConflictError {
  // Check for specific database constraint violations
  if (error.code === '23505') { // Unique constraint violation
    return new ConflictError('Resource already exists');
  }
  
  if (error.code === '23503') { // Foreign key constraint violation
    return new ValidationError('Referenced resource does not exist');
  }
  
  if (error.code === '23502') { // Not null constraint violation
    return new ValidationError('Required field is missing');
  }
  
  return new DatabaseError('Database operation failed');
}

// 404 handler for unmatched routes
export function notFoundHandler(req: Request, res: Response): void {
  throw new NotFoundError(`Route ${req.method} ${req.path} not found`);
}

// Success response helper
export function successResponse<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode: number = 200
): void {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
}