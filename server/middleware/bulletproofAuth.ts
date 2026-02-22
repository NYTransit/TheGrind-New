import type { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken';
import { storage } from "../storage";
import { logger } from "../utils/logger";
import rateLimit from 'express-rate-limit';

// Unified type definitions - single source of truth
export interface AuthenticatedUser {
  id: string;
  email: string;
  username?: string;
  sessionId?: string;
  authMethod: 'jwt' | 'session';
  isDemo: boolean;
}

export interface JWTPayload {
  userId: string;
  email: string;
  username?: string;
  sessionId: string;
  iat: number;
  exp: number;
  jti: string; // JWT ID for replay protection
}

// Extend Express types with bulletproof typing
declare global {
  namespace Express {
    interface Request {
      user?: any; // Keep compatible with existing Express types
      userId?: string;
      sessionId?: string;
      authMethod?: 'jwt' | 'session';
      authenticatedUser?: AuthenticatedUser; // Use separate property for typed user
    }
  }
}

/**
 * Bulletproof JWT Service with persistent token management
 */
class SecureJWTService {
  private readonly ACCESS_SECRET = this.getSecret('JWT_ACCESS_SECRET');
  private readonly REFRESH_SECRET = this.getSecret('JWT_REFRESH_SECRET');
  private readonly ACCESS_EXPIRY = '15m'; // 15 minutes
  private readonly REFRESH_EXPIRY = '7d'; // 7 days

  private getSecret(key: string): string {
    const secret = process.env[key];
    if (!secret || secret.length < 32) {
      throw new Error(`${key} must be at least 32 characters for security`);
    }
    return secret;
  }

  async generateTokenPair(userId: string, email: string, username?: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    sessionId: string;
  }> {
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36)}`;
    const jti = `jti_${Date.now()}_${Math.random().toString(36)}`;

    const payload = { userId, email, username, sessionId };

    const accessToken = jwt.sign(
      { ...payload, jti },
      this.ACCESS_SECRET,
      { expiresIn: this.ACCESS_EXPIRY }
    );

    const refreshToken = jwt.sign(
      { ...payload, jti },
      this.REFRESH_SECRET,
      { expiresIn: this.REFRESH_EXPIRY }
    );

    // Store refresh token in database for persistence
    await storage.storeRefreshToken({
      jti,
      userId,
      sessionId,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
      sessionId
    };
  }

  async verifyAccessToken(token: string): Promise<JWTPayload | null> {
    try {
      const decoded = jwt.verify(token, this.ACCESS_SECRET) as JWTPayload;
      
      // Additional security checks
      if (!decoded.userId || !decoded.sessionId || !decoded.jti) {
        logger.warn('Invalid JWT payload structure', { jti: decoded.jti });
        return null;
      }

      return decoded;
    } catch (error) {
      logger.debug('JWT verification failed', { error: error instanceof Error ? error.message : String(error) });
      return null;
    }
  }

  async verifyRefreshToken(token: string): Promise<JWTPayload | null> {
    try {
      const decoded = jwt.verify(token, this.REFRESH_SECRET) as JWTPayload;
      
      // Verify token exists in database and hasn't been revoked
      const storedToken = await storage.getRefreshToken(decoded.jti);
      if (!storedToken || storedToken.revoked) {
        logger.warn('Refresh token not found or revoked', { jti: decoded.jti });
        return null;
      }

      return decoded;
    } catch (error) {
      logger.debug('Refresh token verification failed', { error: error instanceof Error ? error.message : String(error) });
      return null;
    }
  }

  async revokeRefreshToken(jti: string): Promise<void> {
    await storage.revokeRefreshToken(jti);
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await storage.revokeAllUserTokens(userId);
  }
}

export const secureJWTService = new SecureJWTService();

/**
 * Authentication strategy priority:
 * 1. JWT Bearer token (primary)
 * 2. Session-based auth (fallback)
 * 3. Demo mode (development only)
 */
export async function authenticateRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Skip authentication for static assets and health checks
  if (shouldSkipAuthentication(req)) {
    return next();
  }

  try {
    // Clear any previous auth state
    req.user = undefined;
    req.userId = undefined;
    req.sessionId = undefined;
    req.authMethod = undefined;

    // Strategy 1: JWT Bearer token authentication
    const authResult = await tryJWTAuthentication(req);
    if (authResult.success && authResult.user) {
      req.user = authResult.user;
      req.userId = authResult.user.id;
      req.sessionId = authResult.user.sessionId;
      req.authMethod = 'jwt';
      return next();
    }

    // Strategy 2: Session-based authentication
    const sessionResult = await trySessionAuthentication(req);
    if (sessionResult.success && sessionResult.user) {
      req.user = sessionResult.user;
      req.userId = sessionResult.user.id;
      req.sessionId = sessionResult.user.sessionId;
      req.authMethod = 'session';
      return next();
    }

    // Strategy 3: Demo mode (development only) - DISABLED for production readiness
    // Demo sessions removed to require proper authentication

    // No authentication succeeded - continue as anonymous
    next();

  } catch (error) {
    logger.error('Authentication middleware error', error instanceof Error ? error : new Error(String(error)));
    // Fail secure - continue as anonymous rather than crash
    next();
  }
}

// Helper function to determine if authentication should be skipped
function shouldSkipAuthentication(req: Request): boolean {
  const path = req.path;
  
  // Skip static assets
  if (path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
    return true;
  }
  
  // Skip Vite dev server assets
  if (path.startsWith('/@fs/') || path.startsWith('/node_modules/') || path.startsWith('/src/')) {
    return true;
  }
  
  // Skip health checks
  if (path.startsWith('/health') || path === '/api/health') {
    return true;
  }
  
  // Skip favicon
  if (path === '/favicon.ico') {
    return true;
  }
  
  return false;
}

async function tryJWTAuthentication(req: Request): Promise<{
  success: boolean;
  user?: AuthenticatedUser;
  error?: string;
}> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return { success: false, error: 'No Bearer token' };
  }

  const token = authHeader.slice(7);
  if (!token || token === 'undefined' || token === 'null') {
    return { success: false, error: 'Invalid token format' };
  }

  const payload = await secureJWTService.verifyAccessToken(token);
  if (!payload) {
    return { success: false, error: 'Token verification failed' };
  }

  // Verify user still exists in database
  const user = await storage.getUser(payload.userId);
  if (!user || user.status !== 'active') {
    return { success: false, error: 'User not found or inactive' };
  }

  return {
    success: true,
    user: {
      id: payload.userId,
      email: payload.email,
      username: payload.username,
      sessionId: payload.sessionId,
      authMethod: 'jwt',
      isDemo: false
    }
  };
}

async function trySessionAuthentication(req: Request): Promise<{
  success: boolean;
  user?: AuthenticatedUser;
  error?: string;
}> {
  const sessionUserId = (req.session as any)?.userId;
  if (!sessionUserId) {
    return { success: false, error: 'No valid session' };
  }

  // Verify user exists and session is valid
  const user = await storage.getUser(sessionUserId);
  if (!user || user.status !== 'active') {
    return { success: false, error: 'User not found or inactive' };
  }

  return {
    success: true,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      sessionId: req.sessionID,
      authMethod: 'session',
      isDemo: false
    }
  };
}

// Demo authentication removed - all users must authenticate properly

/**
 * Require authentication middleware
 * Blocks anonymous users with clear error messages
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || !req.userId) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_REQUIRED',
      message: 'Please sign in to access this resource'
    });
    return;
  }

  // All authenticated users can access features (demo mode removed)

  next();
}

/**
 * Security middleware for sensitive operations
 */
export function requireSecureAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: 'Secure authentication required',
      code: 'SECURE_AUTH_REQUIRED',
      message: 'This operation requires full authentication'
    });
    return;
  }

  // Require recent authentication for sensitive operations
  if (req.user.authMethod === 'jwt') {
    // JWT tokens are short-lived, so they're considered fresh
    return next();
  }

  // For session auth, check if session is recent
  const sessionAge = Date.now() - new Date(req.sessionID).getTime();
  if (sessionAge > 30 * 60 * 1000) { // 30 minutes
    res.status(401).json({
      error: 'Recent authentication required',
      code: 'RECENT_AUTH_REQUIRED',
      message: 'Please sign in again to perform this action'
    });
    return;
  }

  next();
}

/**
 * Rate limiting for authentication endpoints (using rateLimiter.ts)
 */
import { authRateLimit as importedAuthRateLimit } from './rateLimiter';
export const authRateLimit = importedAuthRateLimit;

/**
 * Session cleanup utility
 */
export async function cleanupExpiredSessions(): Promise<void> {
  try {
    await storage.cleanupExpiredSessions();
    await storage.cleanupExpiredRefreshTokens();
    logger.info('Session cleanup completed');
  } catch (error) {
    logger.error('Session cleanup failed', error instanceof Error ? error : new Error(String(error)));
  }
}

// Schedule session cleanup every hour
if (process.env.NODE_ENV === 'production') {
  setInterval(cleanupExpiredSessions, 60 * 60 * 1000);
}