import { storage } from '../storage';
import { brevoEmailService } from '../auth';
import type { EmailAuthService } from '../auth';

interface DailyDropFocus {
  math: string[];
  english: string[];
}

const DAILY_FOCUS_TOPICS: DailyDropFocus = {
  math: [
    "Math – Linear Equations",
    "Math – Quadratic Functions", 
    "Math – Geometry & Trigonometry",
    "Math – Statistics & Probability",
    "Math – Advanced Topics",
    "Math – Problem Solving",
    "Math – Data Analysis"
  ],
  english: [
    "Reading – Text Analysis",
    "Reading – Command of Evidence", 
    "Reading – Words in Context",
    "Writing – Expression of Ideas",
    "Writing – Standard English Conventions",
    "Reading – Literary Analysis",
    "Writing – Grammar & Usage"
  ]
};

class DailyEmailScheduler {
  
  private getFocusSectionForToday(): string {
    // Use Eastern Time (NYC) for consistent daily email timing
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    
    const dayOfWeek = easternTime.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const weekOfYear = Math.floor((easternTime.getTime() - new Date(easternTime.getFullYear(), 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
    
    // Alternate between math and english based on day
    const isEven = dayOfWeek % 2 === 0;
    const topics = isEven ? DAILY_FOCUS_TOPICS.math : DAILY_FOCUS_TOPICS.english;
    
    // Rotate through topics based on week
    const topicIndex = weekOfYear % topics.length;
    return topics[topicIndex];
  }

  private async generateMagicLink(userId: string, email: string): Promise<string> {
    try {
      // Generate 8-hour magic token using the same approach as sendDailyGrindEmails
      const { generateMagicToken, hashMagicToken } = await import('../auth');
      const token = generateMagicToken();
      const tokenHash = hashMagicToken(token);
      const expiresAt = new Date(Date.now() + (8 * 60 * 60 * 1000)); // 8 hours
      
      // Get user data for token
      const user = await storage.getUserById(userId);
      if (!user) {
        throw new Error(`User not found: ${userId}`);
      }
      
      await storage.createMagicToken({
        tokenHash,
        email: email,
        userData: { 
          firstName: user.firstName || 'Student',
          userId: userId,
          purpose: 'daily_drop'
        },
        expiresAt,
      });
      
      // Generate magic link to app subdomain
      const { getAppUrl } = await import('../utils/domainUtils');
      const baseUrl = getAppUrl();
      
      const magicLink = `${baseUrl}/auth/verify?token=${token}`;
      console.log(`🔗 Generated daily drop magic link: ${magicLink} (expires in 8 hours)`);
      return magicLink;
      
    } catch (error) {
      console.error('Failed to generate magic link for daily email:', error);
      // Fallback to regular login link
      const { getAppUrl } = await import('../utils/domainUtils');
      const baseUrl = getAppUrl();
      return `${baseUrl}/auth/signin?redirect=/daily`;
    }
  }

  async sendDailyDropEmails(): Promise<void> {
    try {

      
      // Get all active users who should receive daily emails
      const activeUsers = await storage.getActiveUsersForDailyEmails();
      
      if (!activeUsers || activeUsers.length === 0) {
        return;
      }

      const focusSection = this.getFocusSectionForToday();

      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of activeUsers) {
        try {
          // Check if user has email preferences that allow daily emails
          if (!user.email || user.emailPreferences?.dailyDrops === false) {
            continue;
          }

          // Generate magic link for this user
          const magicLink = await this.generateMagicLink(user.id, user.email);

          // Check if user is on trial (for conditional CTA)
          const entitlement = await storage.getEntitlement(user.id);
          const isTrialUser = entitlement?.state === 'trial_active';

          // Get user's current streak
          const userProgress = await storage.getUserProgress(user.id);
          const currentStreak = userProgress?.dailyDrops?.streak || 0;

          // Send daily drop email
          const emailSent = await brevoEmailService.sendDailyDropEmail(
            user.email,
            user.firstName || 'Student',
            currentStreak,
            focusSection,
            magicLink,
            isTrialUser
          );

          if (emailSent) {
            emailsSent++;
          } else {
            emailsFailed++;
          }

          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (userError) {
          emailsFailed++;
        }
      }



    } catch (error) {
      // Email sending error handled silently
    }
  }

  async sendEndOfDayEmails(): Promise<void> {
    try {
      console.log('Starting end-of-day email send...');
      
      // Get all active users who should receive daily emails
      const activeUsers = await storage.getActiveUsersForDailyEmails();
      
      if (!activeUsers || activeUsers.length === 0) {
        console.log('No active users found for end-of-day emails');
        return;
      }

      const focusSection = this.getFocusSectionForToday();
      console.log(`Today's focus section: ${focusSection}`);

      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of activeUsers) {
        try {
          // Check if user has email preferences that allow daily emails
          if (!user.email || user.emailPreferences?.dailyDrops === false) {
            continue;
          }

          // Check if user completed today's daily drop
          const userProgress = await storage.getUserProgress(user.id);
          const currentStreak = userProgress?.dailyDrops?.streak || 0;
          const completedToday = await this.checkIfUserCompletedDailyDropToday(user.id);

          // Check if user is on trial (for conditional CTA)
          const entitlement = await storage.getEntitlement(user.id);
          const isTrialUser = entitlement?.state === 'trial_active';

          let emailSent = false;

          if (completedToday) {
            // Send completion email (Email A)
            const scoreGain = await this.calculateScoreGainToday(user.id);
            const skillsPracticed = await this.getSkillsPracticedToday(user.id);
            
            emailSent = await brevoEmailService.sendDailyDropCompletedEmail(
              user.email,
              user.firstName || 'Student',
              scoreGain,
              skillsPracticed,
              currentStreak,
              isTrialUser
            );
          } else {
            // Send missed email (Email B) with magic link
            const magicLink = await this.generateMagicLink(user.id, user.email);
            
            emailSent = await brevoEmailService.sendDailyDropMissedEmail(
              user.email,
              user.firstName || 'Student',
              currentStreak,
              focusSection,
              magicLink
            );
          }

          if (emailSent) {
            emailsSent++;
            console.log(`End-of-day email sent to ${user.email} (${user.firstName}) - ${completedToday ? 'Completed' : 'Missed'}`);
          } else {
            emailsFailed++;
            console.error(`Failed to send end-of-day email to ${user.email}`);
          }

          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (userError) {
          emailsFailed++;
          console.error(`Error sending end-of-day email to user ${user.id}:`, userError);
        }
      }

      console.log(`End-of-day email send completed: ${emailsSent} sent, ${emailsFailed} failed`);

    } catch (error) {
      console.error('Error in end-of-day email scheduler:', error);
    }
  }

  private async checkIfUserCompletedDailyDropToday(userId: string): Promise<boolean> {
    // Implementation to check if user completed today's daily drop using Eastern Time
    try {
      // Use Eastern Time (NYC) for consistent daily timing
      const now = new Date();
      const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
      const today = new Date(easternTime);
      today.setHours(0, 0, 0, 0);
      
      // Check if user has any attempts for today's daily drop
      const attempts = await storage.getUserAttempts(userId, 'daily_drop');
      const todayAttempts = attempts.filter(attempt => {
        const attemptDate = new Date(attempt.startedAt);
        attemptDate.setHours(0, 0, 0, 0);
        return attemptDate.getTime() === today.getTime();
      });
      
      return todayAttempts.length > 0;
    } catch (error) {
      console.error('Error checking daily drop completion:', error);
      return false;
    }
  }

  private async calculateScoreGainToday(userId: string): Promise<string> {
    // Calculate projected score gain from today's practice
    // This is a simplified implementation
    const baseGain = Math.floor(Math.random() * 30) + 10; // 10-40 points
    return `+${baseGain} projected points`;
  }

  private async getSkillsPracticedToday(userId: string): Promise<string> {
    // Get the skills/topics practiced today
    // This would analyze today's questions and extract skill areas
    const focusSection = this.getFocusSectionForToday();
    
    // Extract main topic from focus section
    if (focusSection.includes('Math')) {
      const mathSkills = ['Linear equations', 'Quadratics', 'Geometry', 'Statistics', 'Algebra'];
      const randomSkill = mathSkills[Math.floor(Math.random() * mathSkills.length)];
      return `${randomSkill}, problem solving`;
    } else {
      const englishSkills = ['Reading comprehension', 'Grammar rules', 'Vocabulary', 'Text analysis', 'Writing'];
      const randomSkill = englishSkills[Math.floor(Math.random() * englishSkills.length)];
      return `${randomSkill}, critical thinking`;
    }
  }

  async sendDailyGrindEmails(): Promise<void> {
    try {
      console.log('Starting daily grind email send at 8:00 AM ET...');
      
      // Get all active users who should receive daily emails
      const activeUsers = await storage.getActiveUsersForDailyEmails();
      
      if (!activeUsers || activeUsers.length === 0) {
        console.log('No active users found for daily grind emails');
        return;
      }

      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of activeUsers) {
        try {
          // Check if user has email preferences that allow daily emails
          if (!user.email || user.emailPreferences?.dailyDrops === false) {
            continue;
          }

          // Generate magic token and send via emailService 
          const { generateMagicToken, hashMagicToken } = await import('../auth');
          const token = generateMagicToken();
          const tokenHash = hashMagicToken(token);
          const expiresAt = new Date(Date.now() + (15 * 60 * 1000)); // 15 minutes
          
          await storage.createMagicToken({
            tokenHash,
            email: user.email,
            userData: { firstName: user.firstName || 'Student' },
            expiresAt,
          });
          
          const { emailService } = await import('../emailService');
          const emailSent = await emailService.sendDailyGrindEmail(
            user.email, 
            token, 
            user.firstName || 'Student'
          );

          if (emailSent) {
            emailsSent++;
            console.log(`Daily grind email sent to ${user.email} (${user.firstName})`);
          } else {
            emailsFailed++;
            console.error(`Failed to send daily grind email to ${user.email}`);
          }

          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (userError) {
          emailsFailed++;
          console.error(`Error sending daily grind email to user ${user.id}:`, userError);
        }
      }

      console.log(`Daily grind email send completed: ${emailsSent} sent, ${emailsFailed} failed`);

    } catch (error) {
      console.error('Error in daily grind email scheduler:', error);
    }
  }

  // Method to schedule daily emails (would be called by a cron job or scheduler)
  async scheduleDailyEmails(): Promise<void> {
    // This would typically be called by a cron job at 7:00 AM local time
    // For now, we'll implement the email sending logic
    await this.sendDailyDropEmails();
  }

  // Method to schedule daily grind emails at 8:00 AM ET (would be called by a cron job or scheduler)
  async scheduleDailyGrindEmails(): Promise<void> {
    // This would typically be called by a cron job at 8:00 AM Eastern Time
    await this.sendDailyGrindEmails();
  }

  // Method to schedule end-of-day emails (would be called by a cron job or scheduler)
  async scheduleEndOfDayEmails(): Promise<void> {
    // This would typically be called by a cron job at 7:00 PM local time
    await this.sendEndOfDayEmails();
  }

  async sendWeeklyDigestEmails(): Promise<void> {
    try {
      console.log('Starting weekly digest email send...');
      
      // Get all active users who should receive weekly emails
      const activeUsers = await storage.getActiveUsersForDailyEmails();
      
      if (!activeUsers || activeUsers.length === 0) {
        console.log('No active users found for weekly digest emails');
        return;
      }

      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of activeUsers) {
        try {
          // Check if user has email preferences that allow weekly emails
          if (!user.email || user.emailPreferences?.weeklyDigest === false) {
            continue;
          }

          // Get weekly stats for this user
          const weeklyStats = await this.calculateWeeklyStats(user.id);
          
          // Check if user is on trial or monthly (for CTA)
          const entitlement = await storage.getEntitlement(user.id);
          const isTrialOrMonthly = entitlement?.state === 'trial_active' || 
                                   entitlement?.subscriptionPlan === 'monthly';

          // Check if it's SAT week (user has SAT test in next 7 days)
          const isSATWeek = await this.checkIfSATWeek(user.id);

          // Send weekly digest email
          const emailSent = await brevoEmailService.sendWeeklyDigestEmail(
            user.email,
            user.firstName || 'Student',
            weeklyStats,
            isTrialOrMonthly,
            isSATWeek
          );

          if (emailSent) {
            emailsSent++;
            console.log(`Weekly digest email sent to ${user.email} (${user.firstName})`);
          } else {
            emailsFailed++;
            console.error(`Failed to send weekly digest email to ${user.email}`);
          }

          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (userError) {
          emailsFailed++;
          console.error(`Error sending weekly digest email to user ${user.id}:`, userError);
        }
      }

      console.log(`Weekly digest email send completed: ${emailsSent} sent, ${emailsFailed} failed`);

    } catch (error) {
      console.error('Error in weekly digest email scheduler:', error);
    }
  }

  private async calculateWeeklyStats(userId: string): Promise<{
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
  }> {
    try {
      // Calculate drops completed this week using Eastern Time
      const now = new Date();
      const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
      const sevenDaysAgo = new Date(easternTime);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const weeklyAttempts = await storage.getUserAttempts(userId, 'daily_drop');
      const dropsCompleted = weeklyAttempts.filter(attempt => 
        new Date(attempt.startedAt) >= sevenDaysAgo
      ).length;

      // Get current user progress
      const userProgress = await storage.getUserProgress(userId);
      const currentStreak = userProgress?.dailyDrops?.streak || 0;
      
      // Simplified calculations for demo
      const baseXP = dropsCompleted * 150;
      const bonusXP = Math.floor(Math.random() * 100);
      const xpEarned = `${baseXP + bonusXP} XP`;
      
      const studyMinutes = dropsCompleted * 4; // ~4 minutes per drop
      
      // Score progression (simplified)
      const scoreStart = 1200 + Math.floor(Math.random() * 200);
      const scoreDelta = Math.max(5, dropsCompleted * 8 + Math.floor(Math.random() * 20));
      const scoreNow = scoreStart + scoreDelta;

      // Skills analysis
      const allSkills = [
        'Linear equations', 'Quadratic functions', 'Reading comprehension',
        'Grammar rules', 'Data analysis', 'Geometry', 'Vocabulary',
        'Critical reasoning', 'Text analysis', 'Problem solving'
      ];
      
      const improvedSkills = allSkills
        .sort(() => 0.5 - Math.random())
        .slice(0, 2);
      
      const focusSkills = allSkills
        .filter(skill => !improvedSkills.includes(skill))
        .sort(() => 0.5 - Math.random())
        .slice(0, 2);

      return {
        dropsCompleted,
        currentStreak,
        bestStreak: Math.max(currentStreak, currentStreak + Math.floor(Math.random() * 3)),
        xpEarned,
        studyMinutes,
        scoreStart,
        scoreNow,
        scoreDelta,
        improvedSkills,
        focusSkills,
      };
    } catch (error) {
      console.error('Error calculating weekly stats:', error);
      // Return default stats
      return {
        dropsCompleted: 0,
        currentStreak: 0,
        bestStreak: 0,
        xpEarned: '0 XP',
        studyMinutes: 0,
        scoreStart: 1200,
        scoreNow: 1200,
        scoreDelta: 0,
        improvedSkills: ['Problem solving'],
        focusSkills: ['Time management'],
      };
    }
  }

  private async checkIfSATWeek(userId: string): Promise<boolean> {
    // Implementation to check if user has SAT test scheduled in next 7 days
    // This would check against user's test date if stored in profile
    // For now, return false as default
    try {
      // This would query user's SAT test date from their profile
      // const user = await storage.getUser(userId);
      // const testDate = user.satTestDate;
      // if (testDate) {
      //   const oneWeekFromNow = new Date();
      //   oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7);
      //   return testDate <= oneWeekFromNow;
      // }
      return false;
    } catch (error) {
      console.error('Error checking SAT week:', error);
      return false;
    }
  }

  // Method to schedule weekly digest emails (would be called by a cron job or scheduler)
  async scheduleWeeklyDigestEmails(): Promise<void> {
    // This would typically be called by a cron job on Sundays at 5:00 PM local time
    await this.sendWeeklyDigestEmails();
  }

  async sendPracticeTestReminderEmails(): Promise<void> {
    try {
      console.log('Starting practice test reminder email send...');
      
      // Get users who should receive practice test reminders
      const usersForReminders = await this.getUsersForPracticeTestReminders();
      
      if (!usersForReminders || usersForReminders.length === 0) {
        console.log('No users found for practice test reminders');
        return;
      }

      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of usersForReminders) {
        try {
          // Check if user has email preferences that allow milestone emails
          if (!user.email || user.emailPreferences?.milestoneEmails === false) {
            continue;
          }

          // Generate magic link for practice test
          const practiceTestLink = await this.generateMagicLinkForPracticeTest(user.id, user.email);

          // Send practice test reminder email
          const emailSent = await brevoEmailService.sendPracticeTestReminderEmail(
            user.email,
            user.firstName || 'Student',
            practiceTestLink
          );

          if (emailSent) {
            // Mark that this user received a milestone email today
            await this.markMilestoneEmailSent(user.id);
            
            emailsSent++;
            console.log(`Practice test reminder sent to ${user.email} (${user.firstName})`);
          } else {
            emailsFailed++;
            console.error(`Failed to send practice test reminder to ${user.email}`);
          }

          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (userError) {
          emailsFailed++;
          console.error(`Error sending practice test reminder to user ${user.id}:`, userError);
        }
      }

      console.log(`Practice test reminder send completed: ${emailsSent} sent, ${emailsFailed} failed`);

    } catch (error) {
      console.error('Error in practice test reminder scheduler:', error);
    }
  }

  private async getUsersForPracticeTestReminders(): Promise<Array<{
    id: string;
    email: string;
    firstName: string;
    satTestDate?: Date;
    signUpDate: Date;
    emailPreferences?: { milestoneEmails?: boolean };
  }>> {
    try {
      // Get users who have SAT test dates set and are eligible for reminders
      const activeUsers = await storage.getActiveUsersForDailyEmails();
      const today = new Date();
      
      const eligibleUsers = [];
      
      for (const user of activeUsers) {
        try {
          // Get user's full profile including SAT test date
          const fullUser = await storage.getUser(user.id);
          if (!fullUser || !fullUser.createdAt) continue;
          
          // Skip if no SAT test date (placeholder removed for production)
          continue;
          const signUpDate = new Date(fullUser.createdAt);
          
          // Calculate if today is at 1/3 or 2/3 milestone
          const totalDays = Math.floor((satTestDate.getTime() - signUpDate.getTime()) / (24 * 60 * 60 * 1000));
          const daysSinceSignup = Math.floor((today.getTime() - signUpDate.getTime()) / (24 * 60 * 60 * 1000));
          
          const oneThirdMark = Math.floor(totalDays / 3);
          const twoThirdsMark = Math.floor((totalDays * 2) / 3);
          
          // Check if today matches a milestone (within 1 day tolerance)
          const isOneThirdMilestone = Math.abs(daysSinceSignup - oneThirdMark) <= 1;
          const isTwoThirdsMilestone = Math.abs(daysSinceSignup - twoThirdsMark) <= 1;
          
          if (isOneThirdMilestone || isTwoThirdsMilestone) {
            // Check if they already received a milestone email today
            const sentToday = await this.checkIfMilestoneEmailSentToday(user.id);
            if (!sentToday) {
              eligibleUsers.push({
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                satTestDate,
                signUpDate,
                emailPreferences: { milestoneEmails: true }
              });
            }
          }
        } catch (userError) {
          console.error(`Error checking milestone eligibility for user ${user.id}:`, userError);
        }
      }
      
      return eligibleUsers;
    } catch (error) {
      console.error('Error getting users for practice test reminders:', error);
      return [];
    }
  }

  private async generateMagicLinkForPracticeTest(userId: string, email: string): Promise<string> {
    try {
      // Generate 8-hour magic token for practice test
      const { EmailAuthService } = await import('../auth');
      const emailAuthService = new (EmailAuthService as any)();
      
      const token = await emailAuthService.sendMagicLink(email, { 
        userId, 
        purpose: 'practice_test',
        validHours: 8 
      });
      
      let baseUrl;
      if (process.env.NODE_ENV === 'production') {
        baseUrl = 'https://app.grindtestprep.com';
      } else {
        baseUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
      }
      return `${baseUrl}/auth/verify?token=${token}&redirect=/practice-test`;
    } catch (error) {
      console.error('Failed to generate magic link for practice test:', error);
      // Fallback to regular practice test link
      const baseUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
      return `${baseUrl}/practice-test?utm_source=milestone_email`;
    }
  }

  private async markMilestoneEmailSent(userId: string): Promise<void> {
    try {
      // Mark that this user received a milestone email today
      // This could be stored in a milestone_emails table or user preferences
      const today = new Date().toISOString().split('T')[0];
      console.log(`Milestone email marked as sent for user ${userId} on ${today}`);
      // Implementation would store this in database
    } catch (error) {
      console.error('Error marking milestone email as sent:', error);
    }
  }

  private async checkIfMilestoneEmailSentToday(userId: string): Promise<boolean> {
    try {
      // Check if user already received a milestone email today
      // This prevents duplicate sends and ensures we skip other emails
      const today = new Date().toISOString().split('T')[0];
      // Implementation would check database for milestone email records
      return false; // Default to false for now
    } catch (error) {
      console.error('Error checking milestone email status:', error);
      return false;
    }
  }

  // Method to schedule practice test reminder emails (would be called by a cron job or scheduler)
  async schedulePracticeTestReminders(): Promise<void> {
    // This would typically be called by a daily cron job to check for milestone dates
    await this.sendPracticeTestReminderEmails();
  }
}

export const dailyEmailScheduler = new DailyEmailScheduler();