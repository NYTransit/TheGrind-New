import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';

export interface TokenPayload {
  userId: string;
  email?: string;
  type: 'access' | 'refresh';
}

export class JWTAuthService {
  private readonly ACCESS_TOKEN_SECRET = this.getRequiredSecret('JWT_ACCESS_SECRET');
  private readonly REFRESH_TOKEN_SECRET = this.getRequiredSecret('JWT_REFRESH_SECRET');

  private getRequiredSecret(key: string): string {
    const secret = process.env[key];
    if (!secret) {
      throw new Error(`Missing required environment variable: ${key}. This secret must be set for security.`);
    }
    if (secret.includes('change-me') || secret.length < 32) {
      throw new Error(`Environment variable ${key} must be a secure secret (minimum 32 characters)`);
    }
    return secret;
  }
  // Extended session duration for high school students who forget they're logged in
  private readonly ACCESS_TOKEN_EXPIRY = '2h'; // 2 hours (was 15 minutes)
  private readonly REFRESH_TOKEN_EXPIRY = '30d'; // 30 days (was 7 days)

  // In production, store refresh tokens in database with user association
  private refreshTokens = new Set<string>();

  generateAccessToken(payload: Omit<TokenPayload, 'type'>): string {
    return jwt.sign(
      { ...payload, type: 'access' },
      this.ACCESS_TOKEN_SECRET,
      { expiresIn: this.ACCESS_TOKEN_EXPIRY }
    );
  }

  generateRefreshToken(payload: Omit<TokenPayload, 'type'>): string {
    const refreshToken = jwt.sign(
      { ...payload, type: 'refresh', jti: randomBytes(16).toString('hex') },
      this.REFRESH_TOKEN_SECRET,
      { expiresIn: this.REFRESH_TOKEN_EXPIRY }
    );
    
    this.refreshTokens.add(refreshToken);
    return refreshToken;
  }

  verifyAccessToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.ACCESS_TOKEN_SECRET) as TokenPayload;
      return decoded.type === 'access' ? decoded : null;
    } catch {
      return null;
    }
  }

  verifyRefreshToken(token: string): TokenPayload | null {
    try {
      if (!this.refreshTokens.has(token)) {
        return null;
      }
      
      const decoded = jwt.verify(token, this.REFRESH_TOKEN_SECRET) as TokenPayload;
      return decoded.type === 'refresh' ? decoded : null;
    } catch {
      return null;
    }
  }

  revokeRefreshToken(token: string): void {
    this.refreshTokens.delete(token);
  }

  generateTokenPair(userId: string, email?: string) {
    const payload = { userId, email };
    return {
      accessToken: this.generateAccessToken(payload),
      refreshToken: this.generateRefreshToken(payload),
      expiresIn: 15 * 60 // 15 minutes in seconds
    };
  }
}

export const jwtAuthService = new JWTAuthService();