import { db } from "../db";
import { users, diagnosticSessions, userLevels } from "../../shared/schema";
import { eq, and } from "drizzle-orm";

// Simple score to level conversion
function convertScoreToLevel(score: number): number {
  if (score >= 700) return 12;
  if (score >= 680) return 11;
  if (score >= 660) return 10;
  if (score >= 640) return 9;
  if (score >= 620) return 8;
  if (score >= 600) return 7;
  if (score >= 580) return 6;
  if (score >= 560) return 5;
  if (score >= 540) return 4;
  if (score >= 520) return 3;
  if (score >= 500) return 2;
  if (score >= 480) return 1;
  return 1;
}

export class SimpleBaselineService {
  
  /**
   * Check if user has completed baseline sections based on scores existing
   */
  async checkBaselineCompletion(userId: string) {
    // Get all completed diagnostic sessions with scores
    const completedSessions = await db
      .select({
        section: diagnosticSessions.section,
        baselineScore: diagnosticSessions.baselineScore,
        endTime: diagnosticSessions.endTime
      })
      .from(diagnosticSessions)
      .where(
        and(
          eq(diagnosticSessions.userId, userId),
          eq(diagnosticSessions.isComplete, true)
        )
      );

    const mathSession = completedSessions.find(s => s.section === 'math' && s.baselineScore);
    const englishSession = completedSessions.find(s => s.section === 'english' && s.baselineScore);

    const hasCompletedMath = !!mathSession;
    const hasCompletedEnglish = !!englishSession;
    const hasCompletedBoth = hasCompletedMath && hasCompletedEnglish;

    return {
      hasCompletedMath,
      hasCompletedEnglish, 
      hasCompletedBoth,
      mathScore: mathSession?.baselineScore || null,
      englishScore: englishSession?.baselineScore || null
    };
  }

  /**
   * Update user's baseline completion status and levels based on scores
   */
  async updateUserBaselineStatus(userId: string) {
    const status = await this.checkBaselineCompletion(userId);
    
    console.log(`📊 Baseline status for user ${userId}:`, status);

    // If both sections completed, update baseline_completed flag
    if (status.hasCompletedBoth) {
      await db
        .update(users)
        .set({ baselineCompleted: true })
        .where(eq(users.id, userId));
      
      console.log(`✅ Updated baseline_completed = true for user ${userId}`);
    }

    // Update user levels based on scores
    if (status.mathScore) {
      const mathLevel = convertScoreToLevel(status.mathScore);
      await db
        .update(userLevels)
        .set({ 
          level: mathLevel,
          lastChangeAt: new Date()
        })
        .where(
          and(
            eq(userLevels.userId, userId),
            eq(userLevels.track, 'math')
          )
        );
      
      console.log(`📊 Updated math level to ${mathLevel} (score: ${status.mathScore}) for user ${userId}`);
    }

    if (status.englishScore) {
      const englishLevel = convertScoreToLevel(status.englishScore);
      await db
        .update(userLevels)
        .set({ 
          level: englishLevel,
          lastChangeAt: new Date()
        })
        .where(
          and(
            eq(userLevels.userId, userId),
            eq(userLevels.track, 'english')
          )
        );
      
      console.log(`📚 Updated english level to ${englishLevel} (score: ${status.englishScore}) for user ${userId}`);
    }

    return {
      baselineCompleted: status.hasCompletedBoth,
      mathLevel: status.mathScore ? convertScoreToLevel(status.mathScore) : null,
      englishLevel: status.englishScore ? convertScoreToLevel(status.englishScore) : null,
      mathScore: status.mathScore,
      englishScore: status.englishScore
    };
  }

  /**
   * Process baseline completion when a diagnostic session ends
   */
  async processBaselineCompletion(userId: string) {
    console.log(`🎯 Processing baseline completion for user ${userId}`);
    return await this.updateUserBaselineStatus(userId);
  }
}

export const simpleBaselineService = new SimpleBaselineService();