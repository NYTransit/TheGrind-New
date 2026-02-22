import { storage } from "../storage";

export interface PredictiveScore {
  english: number;
  math: number;
  composite: number;
  confidence: "low" | "medium" | "high";
  lastUpdated: Date;
}

export class ScoringService {
  async calculatePredictiveScore(userId: string): Promise<PredictiveScore> {
    // First check for completed diagnostic baseline scores
    const diagnosticSessions = await storage.getUserDiagnosticSessions(userId);
    const englishDiagnostic = diagnosticSessions.find((s: any) => s.section === "english" && s.isComplete);
    const mathDiagnostic = diagnosticSessions.find((s: any) => s.section === "math" && s.isComplete);

    let englishScore: number;
    let mathScore: number;
    let confidence: "low" | "medium" | "high";

    if (englishDiagnostic && mathDiagnostic) {
      // Use diagnostic baseline scores as starting point
      englishScore = englishDiagnostic.baselineScore || 500;
      mathScore = mathDiagnostic.baselineScore || 500;
      
      // Only round if scores exist
      if (englishScore !== null) {
        englishScore = Math.round(englishScore / 10) * 10;
      }
      if (mathScore !== null) {
        mathScore = Math.round(mathScore / 10) * 10;
      }
      
      // Get recent practice performance to adjust baseline
      const recentAttempts = await storage.getUserAttempts(userId);
      const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const recentPerformance = recentAttempts
        .filter(attempt => attempt.startedAt >= last30Days && attempt.mode === "practice")
        .slice(0, 50);

      // Apply practice adjustments to baseline scores
      if (recentPerformance.length > 0) {
        const englishPractice = recentPerformance.filter(a => a.track === "english");
        const mathPractice = recentPerformance.filter(a => a.track === "math");
        
        if (englishPractice.length > 0) {
          const englishAdjustment = this.calculatePracticeAdjustment(englishPractice);
          englishScore = Math.max(200, Math.min(800, englishScore + englishAdjustment));
        }
        
        if (mathPractice.length > 0) {
          const mathAdjustment = this.calculatePracticeAdjustment(mathPractice);
          mathScore = Math.max(200, Math.min(800, mathScore + mathAdjustment));
        }
        
        // Round final scores to multiples of 10
        englishScore = Math.round(englishScore / 10) * 10;
        mathScore = Math.round(mathScore / 10) * 10;

        confidence = this.calculateConfidence(recentPerformance);
      } else {
        // No practice yet, use diagnostic confidence
        confidence = "medium";
      }
    } else {
      // Fall back to level-based calculation if no diagnostics completed
      const userLevels = await storage.getUserLevels(userId);
      
      if (userLevels.length === 0) {
        // No user activity yet - return default scores until they start practicing
        return {
          english: 500,
          math: 500,
          composite: 1000,
          confidence: "low",
          lastUpdated: new Date(),
        };
      }

      const englishLevel = userLevels.find(l => l.track === "english");
      const mathLevel = userLevels.find(l => l.track === "math");

      // Get recent performance (last 50 items)
      const recentAttempts = await storage.getUserAttempts(userId);
      const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const recentPerformance = recentAttempts
        .filter(attempt => attempt.startedAt >= last30Days)
        .slice(0, 50);

      englishScore = Math.floor(this.calculateTrackScore(
        englishLevel?.level || 1,
        recentPerformance.filter(a => a.track === "english")
      ));

      mathScore = Math.floor(this.calculateTrackScore(
        mathLevel?.level || 1,
        recentPerformance.filter(a => a.track === "math")
      ));

      confidence = this.calculateConfidence(recentPerformance);
    }

    // Calculate composite score
    const compositeScore = Math.floor(englishScore) + Math.floor(mathScore);

    return {
      english: Math.floor(englishScore),
      math: Math.floor(mathScore),
      composite: compositeScore,
      confidence,
      lastUpdated: new Date(),
    };
  }

  private calculateTrackScore(level: number, attempts: any[]): number {
    // Base score from level
    const levelMapping: Record<number, number> = {
      1: 500, 2: 520, 3: 540, 4: 560, 5: 580, 6: 600,
      7: 620, 8: 640, 9: 660, 10: 680, 11: 700, 12: 740
    };

    let baseScore = levelMapping[level] || 500;

    if (attempts.length === 0) {
      return baseScore;
    }

    // Adjust based on recent accuracy
    const accuracy = attempts.filter(a => a.correct).length / attempts.length;
    const accuracyAdjustment = (accuracy - 0.65) * 100; // Baseline expectation is 65%

    // Adjust based on timing performance
    const slowAttempts = attempts.filter(a => a.timingBucket === "slow").length;
    const timingPenalty = (slowAttempts / attempts.length) * 30; // Penalty for consistently slow

    // Apply adjustments with daily swing cap (20 points max)
    const adjustment = Math.max(-20, Math.min(20, accuracyAdjustment - timingPenalty));
    
    // Return whole number score (SAT doesn't use decimals)
    return Math.floor(Math.max(200, Math.min(800, baseScore + adjustment)));
  }

  private calculatePracticeAdjustment(attempts: any[]): number {
    if (attempts.length === 0) return 0;

    // Adjust based on recent accuracy
    const accuracy = attempts.filter(a => a.correct).length / attempts.length;
    const accuracyAdjustment = (accuracy - 0.65) * 50; // Practice performance affects scores

    // Adjust based on timing performance
    const slowAttempts = attempts.filter(a => a.timingBucket === "slow").length;
    const timingPenalty = (slowAttempts / attempts.length) * 20;

    // Apply adjustments with cap (10 points max change from practice)
    return Math.max(-10, Math.min(10, accuracyAdjustment - timingPenalty));
  }

  private calculateConfidence(attempts: any[]): "low" | "medium" | "high" {
    if (attempts.length < 10) return "low";
    if (attempts.length < 30) return "medium";
    
    // High confidence if we have good sample size and consistent performance
    const accuracy = attempts.filter(a => a.correct).length / attempts.length;
    const hasConsistentTiming = attempts.filter(a => a.timingBucket === "timeout").length / attempts.length < 0.1;
    
    return (accuracy > 0.6 && hasConsistentTiming) ? "high" : "medium";
  }

  async updatePredictiveScores(): Promise<void> {
    // This would be called by a background job to update all user scores
    // Implementation would iterate through active users and update their scores

  }

  getLevelRequirements(level: number): { xpThreshold: number; accuracyThreshold: number } {
    const xpMapping: Record<number, number> = {
      1: 0, 2: 100, 3: 250, 4: 450, 5: 700, 6: 1000,
      7: 1350, 8: 1750, 9: 2200, 10: 2700, 11: 3250, 12: 3850
    };

    return {
      xpThreshold: xpMapping[level] || 0,
      accuracyThreshold: 0.65, // 65% accuracy required for level up
    };
  }

  async checkLevelUp(userId: string, track: "english" | "math"): Promise<boolean> {
    const userLevels = await storage.getUserLevels(userId);
    const currentLevel = userLevels.find(l => l.track === track);
    
    if (!currentLevel || currentLevel.level >= 12) {
      return false; // Already at max level
    }

    const requirements = this.getLevelRequirements(currentLevel.level + 1);
    
    // Check XP requirement
    if ((currentLevel.xp || 0) < requirements.xpThreshold) {
      return false;
    }

    // Check accuracy requirement (last 20 items)
    const recentAttempts = await storage.getUserAttempts(userId, undefined, track);
    const last20 = recentAttempts.slice(0, 20);
    
    if (last20.length < 20) {
      return false; // Not enough attempts
    }

    const accuracy = last20.filter(a => a.correct).length / last20.length;
    
    if (accuracy >= requirements.accuracyThreshold) {
      // Level up!
      await storage.updateUserLevel(userId, track, currentLevel.level + 1, currentLevel.xp || 0);
      
      // Invalidate user progress cache for immediate updates
      const { userProgressCache } = await import('../services/cacheManager.js');
      userProgressCache.invalidatePattern(`progress:${userId}*`);

      
      return true;
    }

    return false;
  }
}

export const scoringService = new ScoringService();
