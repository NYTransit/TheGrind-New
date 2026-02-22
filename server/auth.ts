import { storage } from "./storage";
import { emailService, EMAIL_SENDER_NAMES, EmailType } from "./services/emailService";
import { getEmailUrls, getSubscriptionUrls } from "./utils/domainUtils";
import type { Request, Response, NextFunction } from "express";

import crypto from "crypto";

// Magic link token utilities
export function generateMagicToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashMagicToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Authentication middleware
export function requireAuth(req: Request & { session: any }, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
}

// Test user middleware (requires real authentication)
export function ensureTestUser(req: Request & { session: any }, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({
      error: "Authentication required",
      code: "AUTH_REQUIRED",
      message: "Please sign in to access this resource"
    });
  }
  next();
}

// Session utilities
export function createSession(req: Request & { session: any }, userId: string) {
  req.session.userId = userId;
}

export function destroySession(req: Request & { session: any }) {
  req.session.destroy();
}

// Email sending service (using Brevo API)
class BrevoEmailService {
  private async sendEmail(to: string, subject: string, htmlContent: string, textContent?: string, emailType: EmailType = 'default') {
    const BREVO_API_KEY = process.env.BREVO_API_KEY;
    if (!BREVO_API_KEY) {
      console.error('BREVO_API_KEY not configured');
      return false;
    }

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'api-key': BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: {
            name: EMAIL_SENDER_NAMES[emailType],
            email: 'info@grindtestprep.com'
          },
          to: [{ email: to }],
          subject,
          htmlContent,
          textContent,
          // Disable click tracking to prevent Brevo from wrapping magic links
          disableUrlClick: true
        }),
      });

      if (response.ok) {
        console.log(`Email sent successfully to ${to}`);
        return true;
      } else {
        const error = await response.text();
        console.error('Failed to send email:', error);
        return false;
      }
    } catch (error) {
      console.error('Email sending error:', error);
      return false;
    }
  }

  async sendDiagnosticCompletionEmail(
    to: string,
    firstName: string,
    compositScore: number,
    mathScore: number,
    englishScore: number
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const subscriptionUrl = 'https://grindtestprep.com/auth/signup-subscription?plan=discount';
    
    const emailData = await emailService.generateDiagnosticCompletionEmail({
      firstName,
      compositScore,
      mathScore,
      englishScore,
      strengths: [], // Will be calculated in the service
      areasForGrowth: [], // Will be calculated in the service
      subscriptionUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'diagnostic-completion');
  }

  async sendDailyDropEmail(
    to: string,
    firstName: string,
    currentStreak: number,
    focusSection: string,
    magicLink: string,
    isTrialUser: boolean = false
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const { preferencesUrl, unsubscribeUrl, supportEmail } = getEmailUrls();
    const { upgradeUrl } = getSubscriptionUrls();
    
    const emailData = await emailService.generateDailyDropEmail({
      firstName,
      currentStreak,
      focusSection,
      magicLink,
      showTrialCTA: isTrialUser,
      upgradeUrl,
      supportEmail,
      preferencesUrl,
      unsubscribeUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'daily-drop');
  }

  async sendDailyDropCompletedEmail(
    to: string,
    firstName: string,
    scoreGainToday: string,
    skillsPracticed: string,
    currentStreak: number,
    isTrialUser: boolean = false
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const { preferencesUrl, unsubscribeUrl, supportEmail } = getEmailUrls();
    const { upgradeUrl } = getSubscriptionUrls();
    
    const emailData = await emailService.generateDailyDropCompletedEmail({
      firstName,
      scoreGainToday,
      skillsPracticed,
      currentStreak,
      satTip: '', // Will use default rotation
      showTrialCTA: isTrialUser,
      upgradeUrl,
      supportEmail,
      preferencesUrl,
      unsubscribeUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'daily-drop-completed');
  }

  async sendDailyDropMissedEmail(
    to: string,
    firstName: string,
    currentStreak: number,
    focusSection: string,
    magicLink: string
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const { preferencesUrl, unsubscribeUrl, supportEmail } = getEmailUrls();
    
    const emailData = await emailService.generateDailyDropMissedEmail({
      firstName,
      currentStreak,
      focusSection,
      magicLink,
      supportEmail,
      preferencesUrl,
      unsubscribeUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'daily-drop-missed');
  }

  async sendWeeklyDigestEmail(
    to: string,
    firstName: string,
    weeklyStats: {
      dropsCompleted: number;
      currentStreak: number;
      bestStreak: number;
      xpEarned: string;
      studyMinutes: number;
      scoreStart: number;
      scoreNow: number;
      scoreDelta: number;
      improvedSkills: string[];
      focusSkills: string[];
    },
    isTrialOrMonthly: boolean = false,
    isSATWeek: boolean = false
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const { preferencesUrl, unsubscribeUrl, supportEmail } = getEmailUrls();
    const { upgradeUrl } = getSubscriptionUrls();

    // Determine weekly message based on engagement
    let weeklyMessage = "Here's what you built this week and how to level up next.";
    if (weeklyStats.dropsCompleted >= 4) {
      weeklyMessage = "Strong week. You kept the streak and it shows.";
    } else if (weeklyStats.dropsCompleted <= 3) {
      weeklyMessage = "You made progress. More is waiting next week.";
    }

    // Generate next week plan
    const planMonWed = this.generateWeeklyPlan('mon-wed', weeklyStats.focusSkills);
    const planThu = this.generateWeeklyPlan('thu', weeklyStats.focusSkills);
    const planFri = this.generateWeeklyPlan('fri', weeklyStats.focusSkills);

    const emailData = await emailService.generateWeeklyDigestEmail({
      firstName,
      weeklyMessage,
      dropsCompleted: weeklyStats.dropsCompleted,
      currentStreak: weeklyStats.currentStreak,
      bestStreak: weeklyStats.bestStreak,
      xpEarned: weeklyStats.xpEarned,
      studyMinutes: weeklyStats.studyMinutes,
      scoreStart: weeklyStats.scoreStart,
      scoreNow: weeklyStats.scoreNow,
      scoreDelta: weeklyStats.scoreDelta,
      improvedSkills: weeklyStats.improvedSkills,
      focusSkills: weeklyStats.focusSkills,
      planMonWed,
      planThu,
      planFri,
      satTip: '', // Will use default rotation
      showCTA: isTrialOrMonthly,
      ctaText: "Sign up for an annual subscription and save 50%.",
      ctaButton: "$99 → $49 Annual Plan",
      upgradeUrl,
      isSATWeek,
      closingMessage: isSATWeek ? 
        "Final week countdown starts tomorrow. Stay focused and crush the SATs." :
        "Your next week starts tomorrow at 7 AM. Keep the streak alive and crush the SATs.",
      supportEmail,
      preferencesUrl,
      unsubscribeUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'weekly-digest');
  }

  async sendNewUserNotification(userData: {
    firstName: string;
    lastName: string;
    email: string;
    school?: string;
    username: string;
    registrationTime: string;
    registrationLocation: string;
    referralCode: string;
    referredBy?: string;
  }): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const emailContent = await emailService.generateNewUserNotificationEmail(userData);
    
    return this.sendEmail(
      'info@grindtestprep.com',
      emailContent.subject,
      emailContent.html,
      emailContent.text,
      'default'
    );
  }

  private generateWeeklyPlan(timeframe: string, focusSkills: string[]): string {
    const mainSkill = focusSkills[0] || 'mixed practice';
    
    switch (timeframe) {
      case 'mon-wed':
        return `Focus on ${mainSkill} fundamentals`;
      case 'thu':
        return `${mainSkill} practice with timing`;
      case 'fri':
        return `Review + light set on ${focusSkills[1] || 'vocabulary'}`;
      default:
        return 'Mixed practice';
    }
  }

  async sendPracticeTestReminderEmail(
    to: string,
    firstName: string,
    practiceTestLink: string
  ): Promise<boolean> {
    const { emailService } = await import('./services/emailService');
    
    const baseUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    const supportEmail = 'info@grindtestprep.com';
    const preferencesUrl = `${baseUrl}/email-preferences`;
    const unsubscribeUrl = `${baseUrl}/unsubscribe`;
    
    const emailData = await emailService.generatePracticeTestReminderEmail({
      firstName,
      practiceTestLink,
      supportEmail,
      preferencesUrl,
      unsubscribeUrl,
    });

    return this.sendEmail(to, emailData.subject, emailData.html, emailData.text, 'default');
  }

  async sendLoginNotification(userData: {
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    loginTime: string;
    loginLocation: string;
    loginIP: string;
    userAgent?: string;
  }): Promise<boolean> {
    const getUserName = (name: string) => name || 'User';
    const displayName = getUserName(userData.firstName) + (userData.lastName ? ` ${userData.lastName}` : '');
    
    const subject = `🔔 User Login: ${displayName} (${userData.username})`;
    
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #4F46E5; padding: 20px; color: white; text-align: center;">
          <h1 style="margin: 0; font-size: 24px;">🔔 User Login Alert</h1>
        </div>
        
        <div style="padding: 30px; background: #f9f9f9;">
          <h2 style="color: #333; margin-top: 0;">Login Details</h2>
          
          <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #4F46E5;">
            <p><strong>User:</strong> ${displayName} (${userData.username})</p>
            <p><strong>Email:</strong> ${userData.email}</p>
            <p><strong>Login Time:</strong> ${userData.loginTime}</p>
            <p><strong>Location:</strong> ${userData.loginLocation}</p>
            <p><strong>IP Address:</strong> ${userData.loginIP}</p>
            ${userData.userAgent ? `<p><strong>Device:</strong> ${userData.userAgent}</p>` : ''}
          </div>
          
          <div style="margin-top: 20px; padding: 15px; background: #EEF2FF; border-radius: 8px;">
            <p style="margin: 0; color: #4F46E5; font-weight: 500;">
              ✨ This is an automated notification sent whenever a user logs into The Grind.
            </p>
          </div>
        </div>
        
        <div style="background: #333; padding: 20px; color: white; text-align: center; font-size: 14px;">
          <p style="margin: 0;">© 2025 The Grind • SAT Prep Platform</p>
        </div>
      </div>
    `;
    
    const textContent = `
USER LOGIN ALERT

User: ${displayName} (${userData.username})
Email: ${userData.email}
Login Time: ${userData.loginTime}
Location: ${userData.loginLocation}
IP Address: ${userData.loginIP}
${userData.userAgent ? `Device: ${userData.userAgent}` : ''}

This is an automated notification sent whenever a user logs into The Grind.

© 2025 The Grind • SAT Prep Platform
    `;

    return this.sendEmail(
      'info@grindtestprep.com',
      subject,
      htmlContent,
      textContent,
      'login-notification'
    );
  }

}

export const brevoEmailService = new BrevoEmailService();

// Email verification service
export class EmailAuthService {
  async sendMagicLink(email: string, userData?: any, validMinutes: number = 30, purpose: 'signin' | 'signup' | 'welcome' = 'signin'): Promise<string> {
    // Enhanced security: Shorter expiration times based on purpose
    const expirationMinutes = purpose === 'signup' ? 60 : validMinutes; // Signup gets 1 hour, others get 30 min default
    const token = generateMagicToken();
    const tokenHash = hashMagicToken(token);
    const expiresAt = new Date(Date.now() + (expirationMinutes * 60 * 1000));
    
    // Enhanced security: Store token with purpose and additional metadata
    await storage.createMagicToken({
      tokenHash,
      email,
      userData: {
        ...userData,
        purpose,
        createdAt: new Date().toISOString(),
        ipAddress: userData?.ipAddress || 'unknown'
      },
      expiresAt,
    });
    
    // Send email via Brevo (with raw token)
    const firstName = userData?.firstName;
    const emailSent = await emailService.sendMagicLink(email, token, firstName);
    
    if (!emailSent) {
      throw new Error("Failed to send verification email");
    }
    
    console.log(`Magic link sent to ${email}`);
    
    return token;
  }
  
  async verifyMagicToken(token: string, ipAddress?: string): Promise<{ success: boolean; userData?: any; email?: string; errorReason?: string }> {
    const tokenHash = hashMagicToken(token);
    const stored = await storage.getMagicTokenByHash(tokenHash);
    
    if (!stored) {
      return { success: false, errorReason: 'token_not_found' };
    }
    
    if (new Date() > stored.expiresAt) {
      await storage.deleteMagicTokenByHash(tokenHash);
      return { success: false, errorReason: 'token_expired' };
    }
    
    // Enhanced security: Shorter grace period and better tracking
    if (stored.used && stored.usedAt) {
      const gracePeriodExpiresAt = new Date(stored.usedAt.getTime() + (2 * 60 * 1000)); // Reduced to 2 minutes
      if (new Date() > gracePeriodExpiresAt) {
        await storage.deleteMagicTokenByHash(tokenHash);
        return { success: false, errorReason: 'token_already_used' };
      }
    }
    
    // Mark token as used if not already (allows reuse within grace period)
    if (!stored.used) {
      await storage.markMagicTokenUsed(tokenHash);
    }
    
    return { success: true, userData: stored.userData, email: stored.email };
  }
  
  async createOrSignInUser(email: string): Promise<any> {
    // Check if user already exists
    const user = await storage.getUserByEmail(email);
    
    if (user) {
      return user;
    }
    
    // Create new user with minimal data for sign in
    const userData = {
      email: email.trim(),
      username: await this.generateUsername(email),
      status: "active",
      firstName: "",
      zipCode: "",
      birthYear: new Date().getFullYear() - 16, // Default to 16 years old
      grade: "11",
      plannedSatDate: "2025-12",
      agreeTerms: true,
    };
    
    return await storage.createUser(userData);
  }
  
  private async generateUsername(email: string): Promise<string> {
    const colors = [
      'Blue', 'Green', 'Silver', 'Golden', 'Crimson', 'Indigo', 'Coral', 'Teal', 
      'Ivory', 'Amber', 'Purple', 'Orange', 'Red', 'Yellow', 'Pink', 'Violet',
      'Cyan', 'Magenta', 'Turquoise', 'Azure', 'Emerald', 'Ruby', 'Sapphire'
    ];
    
    const animals = [
      'Tiger', 'Falcon', 'Otter', 'Panda', 'Lynx', 'Koala', 'Bison', 'Heron',
      'Gecko', 'Orca', 'Eagle', 'Wolf', 'Bear', 'Fox', 'Hawk', 'Deer', 'Lion',
      'Shark', 'Whale', 'Raven', 'Swan', 'Moose', 'Zebra', 'Dolphin', 'Seal'
    ];
    
    const reservedWords = [
      'admin', 'moderator', 'support', 'staff', 'thegrind', 'grind', 'sat', 
      'collegeboard', 'test', 'null', 'system', 'owner'
    ];
    
    // PII protection - check against email parts
    const emailLocal = email.split('@')[0].toLowerCase();
    const emailDomain = email.split('@')[1].toLowerCase().split('.')[0];
    const blockedSubstrings = [emailLocal, emailDomain].filter(s => s.length >= 3);
    
    const containsPII = (candidate: string): boolean => {
      const lower = candidate.toLowerCase();
      return blockedSubstrings.some(blocked => lower.includes(blocked));
    };
    
    const isReserved = (candidate: string): boolean => {
      const lower = candidate.toLowerCase();
      return reservedWords.some(reserved => lower.includes(reserved));
    };
    
    // Generate username with Color + Animal + 2 digits format
    let attempts = 0;
    while (attempts < 20) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      const animal = animals[Math.floor(Math.random() * animals.length)];
      const number = Math.floor(Math.random() * 100).toString().padStart(2, '0');
      
      const candidate = `${color}${animal}${number}`;
      
      // Safety checks
      if (containsPII(candidate) || isReserved(candidate)) {
        attempts++;
        continue;
      }
      
      // Check for uniqueness
      const existing = await storage.getUserByUsername(candidate);
      if (!existing) {
        return candidate;
      }
      
      attempts++;
    }
    
    // Fallback: if all attempts failed, add extra digits
    const color = colors[Math.floor(Math.random() * colors.length)];
    const animal = animals[Math.floor(Math.random() * animals.length)];
    const extraNumber = Math.floor(Math.random() * 100).toString().padStart(2, '0');
    return `${color}${animal}${extraNumber}${Math.floor(Math.random() * 100)}`;
  }
}

export const emailAuthService = new EmailAuthService();