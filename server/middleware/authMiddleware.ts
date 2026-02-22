import type { Request, Response, NextFunction } from "express";
import { jwtAuthService } from "../services/jwtAuthService";
import { storage } from "../storage";
import { brevoEmailService } from "../auth";
import { getRegistrationIPData } from "../services/ipGeolocation";

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

/**
 * Middleware to ensure user is authenticated via JWT or session
 */
export async function ensureAuthenticated(req: Request, res: Response, next: NextFunction): Promise<void | Response> {
  let userId = null;
  
  // Try JWT authentication first
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    
    // Check if it's a session token
    if (token.startsWith('grind_session_')) {
      try {
        const session = await storage.getSession(token);
        if (session) {
          const user = await storage.getUser(session.userId);
          if (user) {
            userId = session.userId;
            req.user = {
              id: user.id,
              email: user.email,
              username: user.username || user.email
            };
          }
        }
      } catch (error) {
        console.error('Session token validation error:', error);
      }
    } else {
      // Regular JWT token
      const payload = jwtAuthService.verifyAccessToken(token);
      if (payload) {
        userId = payload.userId;
        req.user = {
          id: payload.userId,
          email: payload.email,
          username: payload.email
        };
      }
    }
  }

  // Also check for session token in cookies if not found in header
  if (!userId && req.cookies?.grind_session_token) {
    const sessionToken = req.cookies.grind_session_token;
    try {
      const session = await storage.getSession(sessionToken);
      if (session) {
        const user = await storage.getUser(session.userId);
        if (user) {
          userId = session.userId;
          req.user = {
            id: user.id,
            email: user.email,
            username: user.username || user.email
          };
        }
      }
    } catch (error) {
      console.error('Cookie session token validation error:', error);
    }
  }
  
  // Fallback to session authentication
  if (!userId && (req as any).session?.userId) {
    userId = (req as any).session.userId;
    req.user = {
      id: userId,
      email: (req as any).session.email || '',
      username: (req as any).session.username || ''
    };
  }
  
  if (!userId) {
    return res.status(401).json({ 
      message: "Unauthorized",
      requestId: (req as any).requestId 
    });
  }

  // Send login notification email
  try {
    const user = await storage.getUser(userId);
    if (user) {
      // Get IP and location data
      const ipData = await getRegistrationIPData(req);
      const loginTime = new Date().toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short'
      });
      
      const loginLocation = `${ipData.city || 'Unknown'}, ${ipData.region || 'Unknown'}, ${ipData.country || 'Unknown'}`;
      
      // Send async notification (don't wait for it)
      brevoEmailService.sendLoginNotification({
        firstName: user.firstName || 'User',
        lastName: '',
        email: user.email,
        username: user.username || user.email,
        loginTime,
        loginLocation,
        loginIP: ipData.ip,
        userAgent: req.headers['user-agent']
      }).catch(error => {
        console.error('Failed to send login notification:', error);
      });
    }
  } catch (error) {
    console.error('Error getting user data for login notification:', error);
  }
  
  next();
}