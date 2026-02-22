/**
 * Crosswalk Service
 * 
 * Provides business logic for unified skill tracking and recommendations
 * between diagnostic and daily drop systems using the master crosswalk.
 */

import { storage } from "../storage";
import { type Attempt } from "../../shared/schema.js";
import {
  MasterSkillId,
  ScoreBand,
  diagnosticLevelToScoreBand,
  scoreBandToDiagnosticLevel,
  findMasterSkillByDiagnostic,
  findMasterSkillByDailyDrop,
  getDailyDropSlotKey,
  generateDailyDropRecommendations,
  type DiagnosticResult,
  type DailyDropRecommendation
} from "../../shared/crosswalk.js";

export interface UserSkillProfile {
  userId: string;
  masterSkillId: MasterSkillId;
  diagnosticLevel?: number;
  diagnosticConfidence?: number;
  dailyDropScoreBand?: ScoreBand;
  lastDiagnosticAt?: Date;
  lastPracticeAt?: Date;
  totalAttempts: number;
  successRate: number;
  averageTimeSeconds: number;
}

export interface UnifiedProgressReport {
  userId: string;
  mathProfile: UserSkillProfile[];
  englishProfile: UserSkillProfile[];
  overallMathLevel: ScoreBand;
  overallEnglishLevel: ScoreBand;
  recommendations: DailyDropRecommendation[];
  lastUpdated: Date;
}

export class CrosswalkService {
  /**
   * Analyzes diagnostic session results and creates unified skill profiles
   */
  async createSkillProfileFromDiagnostic(
    userId: string,
    sessionId: string
  ): Promise<UserSkillProfile[]> {
    const diagnosticAttempts = await storage.getAttemptsByUserAndMode(userId, "diagnostic");
    
    // Group attempts by skill (domain + subskill)
    const skillGroups = new Map<string, Attempt[]>();
    
    for (const attempt of diagnosticAttempts) {
      const item = await storage.getItemById(attempt.itemId);
      if (!item) continue;
      
      const skillKey = `${item.domain}|${item.subskill}`;
      if (!skillGroups.has(skillKey)) {
        skillGroups.set(skillKey, []);
      }
      skillGroups.get(skillKey)!.push(attempt);
    }
    
    // Create skill profiles
    const profiles: UserSkillProfile[] = [];
    
    for (const [skillKey, attempts] of Array.from(skillGroups.entries())) {
      const [domain, subskill] = skillKey.split('|');
      const masterSkillId = findMasterSkillByDiagnostic(domain, subskill);
      
      if (!masterSkillId) continue;
      
      // Calculate performance metrics
      const correctAttempts = attempts.filter((a: Attempt) => a.correct);
      const successRate = correctAttempts.length / attempts.length;
      const averageTimeSeconds = attempts.reduce((sum: number, a: Attempt) => sum + (a.seconds || 0), 0) / attempts.length;
      
      // Determine representative level (most recent or highest with good confidence)
      const lastAttempt = attempts[attempts.length - 1];
      const lastItem = await storage.getItemById(lastAttempt.itemId);
      
      if (!lastItem) continue;
      
      const dailyDropScoreBand = diagnosticLevelToScoreBand(
        lastItem.levelTag,
        lastItem.levelConfidence ? Number(lastItem.levelConfidence) : undefined
      );
      
      profiles.push({
        userId,
        masterSkillId,
        diagnosticLevel: lastItem.levelTag,
        diagnosticConfidence: lastItem.levelConfidence ? Number(lastItem.levelConfidence) : undefined,
        dailyDropScoreBand,
        lastDiagnosticAt: lastAttempt.endedAt || lastAttempt.startedAt,
        totalAttempts: attempts.length,
        successRate,
        averageTimeSeconds
      });
    }
    
    return profiles;
  }
  
  /**
   * Updates skill profile based on daily drop practice performance
   */
  async updateSkillProfileFromPractice(
    userId: string,
    slotKey: string,
    performance: { correct: boolean; timeSeconds: number }
  ): Promise<void> {
    const masterSkillId = findMasterSkillByDailyDrop(slotKey);
    if (!masterSkillId) return;
    
    // This would update user skill tracking in the database
    // For now, we'll implement basic tracking via attempts table
    // In a full implementation, we'd have a dedicated user_skill_profiles table
  }
  
  /**
   * Generates comprehensive progress report with recommendations
   */
  async generateProgressReport(userId: string): Promise<UnifiedProgressReport> {
    const skillProfiles = await this.createSkillProfileFromDiagnostic(userId, ""); // Will use all diagnostic data
    
    // Separate math and english profiles
    const mathProfile = skillProfiles.filter(p => p.masterSkillId.startsWith('MATH_'));
    const englishProfile = skillProfiles.filter(p => p.masterSkillId.startsWith('READ_') || p.masterSkillId.startsWith('WRIT_'));
    
    // Calculate overall levels (weighted average of score bands)
    const overallMathLevel = this.calculateOverallLevel(mathProfile);
    const overallEnglishLevel = this.calculateOverallLevel(englishProfile);
    
    // Generate recommendations based on performance
    const diagnosticResults: DiagnosticResult[] = skillProfiles.map(profile => ({
      domain: this.getDomainFromMasterSkill(profile.masterSkillId),
      subskill: this.getSubskillFromMasterSkill(profile.masterSkillId),
      levelTag: profile.diagnosticLevel || 6,
      levelConfidence: profile.diagnosticConfidence,
      performance: profile.successRate < 0.6 ? 'developing' : profile.successRate < 0.8 ? 'average' : 'strong'
    }));
    
    const recommendations = generateDailyDropRecommendations(diagnosticResults);
    
    return {
      userId,
      mathProfile,
      englishProfile,
      overallMathLevel,
      overallEnglishLevel,
      recommendations,
      lastUpdated: new Date()
    };
  }
  
  /**
   * Gets daily drop questions for specific skill and level
   */
  async getDailyDropQuestionsForSkill(
    masterSkillId: MasterSkillId,
    scoreBand: ScoreBand,
    count: number = 5
  ): Promise<any[]> {
    const slotKey = getDailyDropSlotKey(masterSkillId, scoreBand);
    
    // This would query the generated daily drop questions
    // For now, we'll return a placeholder that would integrate with the actual question bank
    return [];
  }
  
  private calculateOverallLevel(profiles: UserSkillProfile[]): ScoreBand {
    if (profiles.length === 0) return "500-539";
    
    // Convert score bands to numeric values for averaging
    const scoreBandValues = {
      "500-539": 520,
      "540-579": 560,
      "580-619": 600,
      "620-659": 640,
      "660-699": 680,
      "700-739": 720,
      "740-760": 750
    };
    
    const averageScore = profiles.reduce((sum, p) => {
      return sum + (p.dailyDropScoreBand ? scoreBandValues[p.dailyDropScoreBand] : 520);
    }, 0) / profiles.length;
    
    // Convert back to score band
    if (averageScore < 540) return "500-539";
    if (averageScore < 580) return "540-579";
    if (averageScore < 620) return "580-619";
    if (averageScore < 660) return "620-659";
    if (averageScore < 700) return "660-699";
    if (averageScore < 740) return "700-739";
    return "740-760";
  }
  
  private getDomainFromMasterSkill(masterSkillId: MasterSkillId): string {
    if (masterSkillId.startsWith('MATH_ALG_')) return "Heart of Algebra";
    if (masterSkillId.startsWith('MATH_PSD_')) return "Problem Solving and Data Analysis";
    if (masterSkillId.startsWith('MATH_ADV_')) return "Passport to Advanced Math";
    if (masterSkillId.startsWith('MATH_GEO_')) return "Geometry and Trigonometry";
    if (masterSkillId.startsWith('READ_')) return "Reading";
    if (masterSkillId.startsWith('WRIT_')) return "Writing and Language";
    return "Unknown";
  }
  
  private getSubskillFromMasterSkill(masterSkillId: MasterSkillId): string {
    // Extract subskill from master skill ID pattern
    const parts = masterSkillId.split('_');
    return parts[parts.length - 2]?.toLowerCase() || "unknown";
  }
}

export const crosswalkService = new CrosswalkService();