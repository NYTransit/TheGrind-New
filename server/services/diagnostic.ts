import { storage } from "../storage";
import { Item, diagnosticSessions } from "../../shared/schema.js";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import { eq, and } from "drizzle-orm";

export interface DiagnosticSession {
  sessionId: string;
  userId: string;
  section: "english" | "math";
  currentLevel: number;
  questionsAsked: number;
  consecutiveStrong: number;
  consecutiveWeak: number;
  consecutiveWeakAtLevel: number;
  anchorLevel?: number;
  ceilingLevel?: number;
  results: DiagnosticResult[];
  isComplete: boolean;
  stopRule?: "a" | "b" | "c";
  baselineScore?: number;
  baselineBand?: string;
  fluencyIndicator?: number; // percentage of Strong responses
  startTime: Date;
  endTime?: Date;
  confirmNeededAtLevel?: number; // For +80 confirmation
}

export interface DiagnosticResult {
  questionId: string;
  presentedLevel: number;
  selectedChoice: string;
  isCorrect: boolean;
  responseTimeMs: number;
  timingBucket: "fast" | "on-pace" | "slow";
  performanceState: "strong" | "moderate" | "weak";
  levelChangeApplied: -80 | -40 | 0 | 40 | 80;
  reversalFlag: boolean;
  timestamp: Date;
}

export class DiagnosticEngine {
  private readonly LEVELS = [500, 540, 580, 620, 660, 700, 740];
  private readonly MIN_QUESTIONS = 10;
  private readonly MAX_QUESTIONS = 12;
  private readonly START_LEVEL = 500;
  private readonly TOP_LEVEL = 740;
  
  // V2 Streamlined: 3 timing states only
  private readonly TIMING_THRESHOLDS = {
    english: { fast: 45, onPace: 90 }, // Fast: <45s, On-Pace: 45-90s, Slow: >90s
    math: { fast: 60, onPace: 120 }    // Fast: <60s, On-Pace: 60-120s, Slow: >120s
  };

  // Session storage using in-memory map for now
  private static sessions = new Map<string, DiagnosticSession>();
  
  // Reconstruct diagnostic session from database attempts for completion checking
  async reconstructSessionFromAttempts(userId: string, section: "english" | "math"): Promise<DiagnosticSession | null> {
    const attempts = await storage.getUserAttempts(userId, "diagnostic", section);
    if (attempts.length === 0) return null;

    // Sort attempts by time to reconstruct session progression
    attempts.sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());

    const sessionId = `reconstructed-${userId}-${section}`;
    let currentLevel = attempts[attempts.length - 1].levelAfter || 500;

    // Build results array with V2 structure
    const results: DiagnosticResult[] = [];
    for (let i = 0; i < attempts.length; i++) {
      const attempt = attempts[i];
      // Convert old timing bucket to new V2 format
      const oldTiming = attempt.timingBucket as "rapid" | "on-pace" | "slow" | "very-slow" | "timeout";
      let newTiming: "fast" | "on-pace" | "slow";
      if (oldTiming === "rapid") newTiming = "fast";
      else if (oldTiming === "on-pace") newTiming = "on-pace";
      else newTiming = "slow";
      
      const performanceState = this.getPerformanceState(attempt.correct || false, newTiming);
      
      // Calculate level change from this attempt
      const nextLevel = i < attempts.length - 1 ? attempts[i + 1].servedLevel : (attempt.levelAfter || attempt.servedLevel);
      const levelChange = nextLevel - attempt.servedLevel;

      results.push({
        questionId: attempt.itemId || '',
        presentedLevel: attempt.servedLevel,
        selectedChoice: attempt.choice || '',
        isCorrect: attempt.correct || false,
        responseTimeMs: (attempt.seconds || 0) * 1000,
        timingBucket: newTiming,
        performanceState,
        levelChangeApplied: Math.max(-80, Math.min(80, levelChange)) as -80 | -40 | 0 | 40 | 80,
        reversalFlag: false,
        timestamp: new Date(attempt.startedAt)
      });
    }

    const session: DiagnosticSession = {
      sessionId,
      userId,
      section,
      currentLevel,
      questionsAsked: attempts.length,
      consecutiveStrong: 0, // Would need more complex calculation
      consecutiveWeak: 0, // Would need more complex calculation  
      consecutiveWeakAtLevel: 0, // Would need more complex calculation
      results,
      isComplete: false,
      startTime: new Date(attempts[0].startedAt)
    };

    return session;
  }

  async startDiagnostic(userId: string, section: "english" | "math", startLevel?: 500 | 600 | 700): Promise<{
    sessionId: string;
    question: Item;
    session_info?: {
      is_resumed: boolean;
      questions_asked: number;
    };
  }> {
    // Check for existing incomplete session by looking at attempts without completed diagnostic session
    const existingAttempts = await storage.getUserAttempts(userId, "diagnostic", section);
    const existingCompletedSessions = await db
      .select({ section: diagnosticSessions.section })
      .from(diagnosticSessions)
      .where(and(
        eq(diagnosticSessions.userId, userId),
        eq(diagnosticSessions.section, section),
        eq(diagnosticSessions.isComplete, true)
      ));
    
    const hasCompletedSession = existingCompletedSessions.length > 0;
    
    // If user has attempts but no completed session, they had a navigation interruption
    if (existingAttempts.length > 0 && !hasCompletedSession) {
      console.log(`🔄 Detected incomplete baseline for user ${userId} section ${section} - attempting recovery`);
      
      // Reconstruct session from attempts
      const reconstructedSession = await this.reconstructSessionFromAttempts(userId, section);
      if (reconstructedSession) {
        console.log(`✅ Successfully reconstructed session with ${reconstructedSession.questionsAsked} questions`);
        
        // Store the reconstructed session in database
        await this.storeSession(reconstructedSession);
        
        // Check if this reconstructed session should be complete
        const shouldComplete = this.checkStopConditionsV2(reconstructedSession);
        if (shouldComplete.shouldStop) {
          console.log(`🎯 Reconstructed session meets completion criteria - completing baseline`);
          
          // Complete the reconstructed session
          reconstructedSession.isComplete = true;
          const baselineResult = this.calculateBaselineScoreV2(reconstructedSession);
          reconstructedSession.baselineScore = baselineResult.score;
          reconstructedSession.baselineBand = baselineResult.band;
          reconstructedSession.fluencyIndicator = baselineResult.fluencyIndicator;
          reconstructedSession.endTime = new Date();
          
          await this.storeSession(reconstructedSession);
          
          // This will complete the user's baseline and return session complete
          return {
            sessionId: reconstructedSession.sessionId,
            question: {} as Item, // Won't be used since session is complete
            session_info: {
              is_resumed: true,
              questions_asked: reconstructedSession.questionsAsked
            }
          };
        } else {
          // Continue with next question from where they left off
          const usedQuestionIds = reconstructedSession.results.map(r => r.questionId);
          const nextQuestion = await this.getQuestionForLevel(section, reconstructedSession.currentLevel, usedQuestionIds);
          
          if (nextQuestion) {
            return {
              sessionId: reconstructedSession.sessionId,
              question: nextQuestion,
              session_info: {
                is_resumed: true,
                questions_asked: reconstructedSession.questionsAsked
              }
            };
          }
        }
      }
    }
    
    const sessionId = randomUUID();
    
    // Use custom start level or default to 500
    const initialLevel = startLevel || this.START_LEVEL;
    
    // Create new session with V2 streamlined structure
    const session: DiagnosticSession = {
      sessionId,
      userId,
      section,
      currentLevel: initialLevel,
      questionsAsked: 0,
      consecutiveStrong: 0,
      consecutiveWeak: 0,
      consecutiveWeakAtLevel: 0,
      results: [],
      isComplete: false,
      startTime: new Date()
    };

    await this.storeSession(session);
    
    // Get first question at selected level
    try {
      const question = await this.getQuestionForLevel(section, initialLevel, []);
      if (!question) {
        console.error(`No questions available for diagnostic: section=${section}, level=${initialLevel}`);
        throw new Error(`No questions available for diagnostic: section=${section}, level=${initialLevel}`);
      }
      
      console.log(`Successfully started diagnostic: sessionId=${sessionId}, section=${section}, questionId=${question.id}, startLevel=${initialLevel}`);
      
      // Track baseline Q1 analytics
      try {
        const telemetryService = (await import('./telemetryService')).default;
        await telemetryService.trackLearningEvent('baseline_q_shown', {
          user_id: userId,
          subject: section,
          level: initialLevel,
          question_id: question.id,
          index: 1
        });
      } catch (error) {
        console.error('Failed to track baseline_q_shown event:', error);
      }
      
      return { sessionId, question };
    } catch (error) {
      console.error("Error in getQuestionForLevel:", error);
      throw error;
    }
  }

  async processAnswer(
    sessionId: string,
    questionId: string,
    choiceId: string,
    responseTimeMs: number
  ): Promise<{
    nextQuestion?: Item;
    sessionComplete?: boolean;
    baselineScore?: number;
    baselineBand?: string;
    fluencyIndicator?: number;
    result: DiagnosticResult;
    passage?: any;
  }> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error("Session not found");
    }
    
    const item = await storage.getItemById(questionId);
    if (!item) throw new Error("Question not found");

    const isCorrect = choiceId.toLowerCase() === item.correctChoice.toLowerCase();
    const timingBucket = this.getTimingBucket(responseTimeMs, session.section);
    const performanceState = this.getPerformanceState(isCorrect, timingBucket);
    
    // Calculate level change based on V2 streamlined rules
    const levelChange = this.calculateLevelChangeV2(performanceState, session);
    const newLevel = Math.max(500, Math.min(740, session.currentLevel + levelChange));
    
    // V2: Check for +80 skip and set confirmation needed
    if (levelChange === 80) {
      session.confirmNeededAtLevel = newLevel;
    }
    
    // Clear confirmation if we just answered at the needed level
    if (session.confirmNeededAtLevel === session.currentLevel) {
      session.confirmNeededAtLevel = undefined;
    }

    // Record attempt to database BEFORE updating session
    const startTime = new Date(Date.now() - responseTimeMs);
    const endTime = new Date();
    
    try {
      await storage.createAttempt({
        userId: session.userId,
        itemId: questionId,
        mode: "diagnostic",
        track: session.section,
        servedLevel: session.currentLevel,
        startedAt: startTime,
        endedAt: endTime,
        seconds: Math.round(responseTimeMs / 1000),
        choice: choiceId,
        correct: isCorrect,
        timingBucket: timingBucket,
        levelAfter: newLevel
      });

      // Create detailed baseline question log for comprehensive tracking
      const passage = await storage.getItemWithPassage(questionId);
      await storage.createBaselineQuestionLog({
        userId: session.userId,
        sessionId: session.sessionId,
        section: session.section,
        questionId: questionId,
        questionNumber: session.questionsAsked + 1, // Current question number (1-based)
        presentedLevel: session.currentLevel,
        domain: item.domain,
        subskill: item.subskill,
        stemHtml: item.stemHtml,
        choicesJson: {
          a: item.choiceA,
          b: item.choiceB,
          c: item.choiceC,
          d: item.choiceD
        },
        correctChoice: item.correctChoice,
        userChoice: choiceId,
        isCorrect: isCorrect,
        responseTimeMs: responseTimeMs,
        timingBucket: timingBucket,
        performanceState: performanceState,
        levelAfter: newLevel,
        levelChange: levelChange,
        startedAt: startTime,
        answeredAt: endTime,
        calculatorAllowed: item.calculatorAllowed || false,
        hadPassage: !!passage?.passage,
        passageId: passage?.passage?.id || null
      });

      console.log(`✅ BASELINE LOG: User ${session.userId} | Q${session.questionsAsked + 1} | ${item.domain}/${item.subskill} | L${session.currentLevel}→L${newLevel} | ${isCorrect ? '✓' : '✗'} ${choiceId} | ${responseTimeMs}ms (${timingBucket}) | ${performanceState}`);
      
      // Track baseline question answered analytics
      try {
        const telemetryService = (await import('./telemetryService')).default;
        await telemetryService.trackLearningEvent('baseline_q_answered', {
          user_id: session.userId,
          subject: session.section,
          level: session.currentLevel,
          question_id: questionId,
          correct: isCorrect,
          time_ms: responseTimeMs,
          index: session.questionsAsked + 1
        });
      } catch (error) {
        console.error('Failed to track baseline_q_answered event:', error);
      }
      
    } catch (attemptError) {
      console.error("Failed to create attempt record:", attemptError);
      console.error("Attempt data:", {
        userId: session.userId,
        itemId: questionId,
        mode: "diagnostic",
        track: session.section,
        servedLevel: session.currentLevel,
        seconds: Math.round(responseTimeMs / 1000),
        choice: choiceId,
        correct: isCorrect,
        timingBucket: timingBucket,
        levelAfter: newLevel
      });
      throw new Error("Failed to record attempt - please try again");
    }

    // Create result record with V2 structure
    const result: DiagnosticResult = {
      questionId,
      presentedLevel: session.currentLevel,
      selectedChoice: choiceId,
      isCorrect,
      responseTimeMs,
      timingBucket,
      performanceState,
      levelChangeApplied: levelChange as -80 | -40 | 0 | 40 | 80,
      reversalFlag: false, // V2: Simplified, no reversal tracking
      timestamp: new Date()
    };

    // Update session state
    session.currentLevel = newLevel;
    session.questionsAsked++;
    session.results.push(result);

    // V2 Streamlined: Update consecutive performance counters
    if (performanceState === "strong") {
      session.consecutiveStrong++;
      session.consecutiveWeak = 0;
      session.consecutiveWeakAtLevel = 0;
    } else if (performanceState === "weak") {
      session.consecutiveWeak++;
      session.consecutiveStrong = 0;
      
      // Track consecutive weak at same or below level
      const previousLevel = session.results[session.results.length - 2]?.presentedLevel || 500;
      if (result.presentedLevel <= previousLevel) {
        session.consecutiveWeakAtLevel++;
      } else {
        session.consecutiveWeakAtLevel = 1;
      }
    } else {
      // Moderate resets all counters
      session.consecutiveStrong = 0;
      session.consecutiveWeak = 0;
      session.consecutiveWeakAtLevel = 0;
    }

    // V2: Update anchor and ceiling detection
    this.updateAnchorAndCeiling(session);

    // V2: Check streamlined stop conditions
    const stopCondition = this.checkStopConditionsV2(session);
    if (stopCondition) {
      session.isComplete = true;
      session.stopRule = stopCondition;
      const baselineResult = this.calculateBaselineScoreV2(session);
      session.baselineScore = baselineResult.score;
      session.baselineBand = baselineResult.band;
      session.fluencyIndicator = baselineResult.fluencyIndicator;
      session.endTime = new Date();
    }

    await this.storeSession(session);

    if (session.isComplete) {
      return { 
        sessionComplete: true, 
        baselineScore: session.baselineScore, 
        result,
        baselineBand: session.baselineBand,
        fluencyIndicator: session.fluencyIndicator 
      };
    }

    // Get next question with passage - prioritize confirmation if needed
    const usedQuestionIds = session.results.map((r: DiagnosticResult) => r.questionId);
    let questionLevel = session.currentLevel;
    
    // v2: Force confirmation question if needed
    if (session.confirmNeededAtLevel) {
      questionLevel = session.confirmNeededAtLevel;
    } else if (session.questionsAsked >= 8) {
      // After question 8, provide more comprehensive coverage by occasionally
      // asking questions at different levels to better assess student ability
      const anchorLevel = this.findAnchorLevelV2(session);
      const ceilingLevel = this.findCeilingLevel(session, anchorLevel);
      
      // If we have anchor and ceiling, ask questions around that range for better precision
      if (anchorLevel !== null && ceilingLevel !== null) {
        const midpoint = Math.round((anchorLevel + ceilingLevel) / 2);
        const possibleLevels = [anchorLevel, midpoint, ceilingLevel].filter(level => 
          level >= 500 && level <= 740
        );
        
        // 70% chance to use adaptive level, 30% chance to use range exploration
        if (Math.random() < 0.3 && possibleLevels.length > 0) {
          questionLevel = possibleLevels[Math.floor(Math.random() * possibleLevels.length)];

        }
      } else {
        // No clear range yet, explore around current level occasionally
        const nearbyLevels = [
          session.currentLevel - 40,
          session.currentLevel,
          session.currentLevel + 40
        ].filter(level => level >= 500 && level <= 740);
        
        if (Math.random() < 0.2 && nearbyLevels.length > 1) {
          questionLevel = nearbyLevels[Math.floor(Math.random() * nearbyLevels.length)];

        }
      }
    }
    
    const nextQuestionData = await this.getQuestionForLevel(session.section, questionLevel, usedQuestionIds);
    
    if (!nextQuestionData) {
      // Force completion if no questions available
      session.isComplete = true;
      const baselineResult = this.calculateBaselineScoreV2(session);
      session.baselineScore = baselineResult.score;
      session.baselineBand = baselineResult.band;
      session.fluencyIndicator = baselineResult.fluencyIndicator;
      session.endTime = new Date();
      await this.storeSession(session);
      return { 
        sessionComplete: true, 
        baselineScore: session.baselineScore, 
        result,
        baselineBand: session.baselineBand,
        fluencyIndicator: session.fluencyIndicator 
      };
    }

    // Get passage if question needs one
    const itemWithPassage = await storage.getItemWithPassage(nextQuestionData.id);
    
    // Track next baseline question shown analytics
    try {
      const telemetryService = (await import('./telemetryService')).default;
      await telemetryService.trackLearningEvent('baseline_q_shown', {
        user_id: session.userId,
        subject: session.section,
        level: questionLevel,
        question_id: nextQuestionData.id,
        index: session.questionsAsked + 1
      });
    } catch (error) {
      console.error('Failed to track baseline_q_shown event:', error);
    }
    
    return { 
      nextQuestion: nextQuestionData, 
      result,
      ...(itemWithPassage?.passage && { passage: itemWithPassage.passage })
    };
  }

  private async getQuestionForLevel(
    section: "english" | "math", 
    level: number, 
    usedQuestionIds: string[]
  ): Promise<Item | null> {
    // V2 UNIFIED: Use new purpose-based question selection
    const internalLevel = this.convertSATLevelToInternal(level, section);
    
    // First try to get diagnostic questions
    const diagnosticCandidates = await storage.getItemsByPurpose("diagnostic", internalLevel, section);
    
    // Then get all questions (both purposes) as fallback
    const allCandidates = await storage.getItemsByPurpose("both", internalLevel, section);
    
    if (allCandidates.length === 0) {
      console.error(`NO QUESTIONS FOUND for section ${section} at level ${level}`);
      return null;
    }
    
    const availableItems = allCandidates.filter(item => !usedQuestionIds.includes(item.id));
    
    if (availableItems.length === 0) {
      console.warn(`All questions used for section ${section} at level ${level}, reusing from full pool`);
      return allCandidates[Math.floor(Math.random() * allCandidates.length)];
    }
    
    // Prioritize diagnostic questions if available
    const availableDiagnostic = availableItems.filter(item => 
      item.purpose?.includes('diagnostic')
    );
    
    // Use diagnostic questions first if available, otherwise use any available
    const selectedPool = availableDiagnostic.length > 0 ? availableDiagnostic : availableItems;
    const selectedItem = selectedPool[Math.floor(Math.random() * selectedPool.length)];
    
    return selectedItem;
  }

  private isPassageDependent(stemHtml: string): boolean {
    // Check if question requires a passage to be answerable
    const passageIndicators = [
      'passage',
      'the text',
      'the excerpt',
      'according to the passage',
      'in the passage',
      'from the passage',
      'the author',
      'the narrator'
    ];
    
    const lowerStem = stemHtml.toLowerCase();
    return passageIndicators.some(indicator => lowerStem.includes(indicator));
  }

  private convertSATLevelToInternal(satLevel: number, section: "english" | "math"): number {
    // Both English and Math diagnostic questions use SAT levels directly (500, 540, 580, etc.)
    // The database shows that both sections store questions with SAT level tags
    return satLevel;
  }

  private getTimingBucket(responseTimeMs: number, section: "english" | "math"): "fast" | "on-pace" | "slow" {
    const seconds = responseTimeMs / 1000;
    const thresholds = this.TIMING_THRESHOLDS[section];
    
    if (seconds < thresholds.fast) return "fast";
    if (seconds <= thresholds.onPace) return "on-pace";
    return "slow";
  }

  // V2 Streamlined: 3 Performance States
  private getPerformanceState(isCorrect: boolean, timingBucket: "fast" | "on-pace" | "slow"): "strong" | "moderate" | "weak" {
    if (isCorrect) {
      if (timingBucket === "fast" || timingBucket === "on-pace") return "strong";
      return "moderate"; // Correct but slow
    } else {
      if (timingBucket === "on-pace") return "moderate"; // Incorrect but reasonable time
      return "weak"; // Incorrect and slow, or any incorrect with fast timing
    }
  }

  // V2 Streamlined Level Change Logic
  private calculateLevelChangeV2(performanceState: "strong" | "moderate" | "weak", session: DiagnosticSession): -80 | -40 | 0 | 40 | 80 {
    switch (performanceState) {
      case "strong":
        // Strong: +40 normally, +80 if 2 consecutive Strong
        if (session.consecutiveStrong >= 1) { // Already have 1, this makes 2
          return 80;
        }
        return 40;
        
      case "moderate":
        // Moderate: Stay at current level
        return 0;
        
      case "weak":
        // Weak: -40 normally, -80 if consecutive weak at same/below level
        if (session.consecutiveWeakAtLevel >= 1) { // Already have 1, this makes 2
          return -80;
        }
        return -40;
        
      default:
        return 0;
    }
  }

  // V2 Streamlined Stop Conditions
  checkStopConditionsV2(session: DiagnosticSession): "a" | "b" | "c" | null {
    // Cannot stop before minimum 10 questions
    if (session.questionsAsked < this.MIN_QUESTIONS) {
      return null;
    }
    
    // Rule A: Both Anchor + Ceiling identified, and ≥10 questions
    if (session.anchorLevel !== undefined && session.ceilingLevel !== undefined) {
      return "a";
    }
    
    // Rule C: Severe struggling at 500 (≥4 Weak responses at 500)
    if (session.questionsAsked >= this.MIN_QUESTIONS) {
      const weakAt500 = session.results
        .filter(r => r.presentedLevel === 500 && r.performanceState === "weak");
      
      if (weakAt500.length >= 4) {
        return "c";
      }
    }
    
    // Rule B: Max 12 questions reached
    if (session.questionsAsked >= this.MAX_QUESTIONS) {
      return "b";
    }
    
    return null;
  }

  // V2: Update Anchor and Ceiling Detection
  updateAnchorAndCeiling(session: DiagnosticSession): void {
    // V2 Anchor: 2 Strong/Moderate answers in the same 80-point band
    const bandCounts = new Map<number, { strong: number, moderate: number }>();
    
    for (const result of session.results) {
      if (result.performanceState === "strong" || result.performanceState === "moderate") {
        const bandBase = this.getBandBase(result.presentedLevel);
        const current = bandCounts.get(bandBase) || { strong: 0, moderate: 0 };
        
        if (result.performanceState === "strong") {
          current.strong++;
        } else {
          current.moderate++;
        }
        
        bandCounts.set(bandBase, current);
      }
    }
    
    // Find highest band with 2+ Strong/Moderate responses
    let highestAnchorBand = 0;
    bandCounts.forEach((counts, bandBase) => {
      if (counts.strong + counts.moderate >= 2) {
        highestAnchorBand = Math.max(highestAnchorBand, bandBase);
      }
    });
    
    if (highestAnchorBand > 0) {
      session.anchorLevel = highestAnchorBand + 20; // Midpoint of band
    }
    
    // V2 Ceiling: 2 Weak answers in the same 80-point band
    const weakBandCounts = new Map<number, number>();
    
    for (const result of session.results) {
      if (result.performanceState === "weak") {
        const bandBase = this.getBandBase(result.presentedLevel);
        const count = weakBandCounts.get(bandBase) || 0;
        weakBandCounts.set(bandBase, count + 1);
      }
    }
    
    // Find lowest band with 2+ Weak responses
    let lowestCeilingBand = Infinity;
    weakBandCounts.forEach((count, bandBase) => {
      if (count >= 2) {
        lowestCeilingBand = Math.min(lowestCeilingBand, bandBase);
      }
    });
    
    if (lowestCeilingBand < Infinity) {
      session.ceilingLevel = lowestCeilingBand + 20; // Midpoint of band
    }
  }

  // Helper: Get 80-point band base (500-580, 580-660, 660-740)
  private getBandBase(level: number): number {
    if (level <= 580) return 500;
    if (level <= 660) return 580;
    return 660;
  }
  
  // v2 Anchor finding using A1, A2, A3 rules
  private findAnchorLevelV2(session: DiagnosticSession): number | null {
    // A1: 2 correct at the same level with Strong performance
    const levelCounts = new Map<number, number>();
    for (const result of session.results) {
      if (result.isCorrect && result.performanceState === "strong") {
        const count = levelCounts.get(result.presentedLevel) || 0;
        levelCounts.set(result.presentedLevel, count + 1);
      }
    }
    
    let anchorLevel: number | null = null;
    levelCounts.forEach((count, level) => {
      if (count >= 2) {
        anchorLevel = Math.max(anchorLevel || 0, level);
      }
    });
    
    if (anchorLevel !== null) return anchorLevel;
    
    // A2: 2 correct within the same 80-point band (L and L-40) with Strong performance
    const bandCounts = new Map<number, number>();
    for (const result of session.results) {
      if (result.isCorrect && result.performanceState === "strong") {
        const bandBase = Math.floor(result.presentedLevel / 80) * 80;
        const adjustedBand = bandBase === 480 ? 500 : bandBase; // Adjust for 500-540 band
        const count = bandCounts.get(adjustedBand) || 0;
        bandCounts.set(adjustedBand, count + 1);
      }
    }
    
    bandCounts.forEach((count, bandBase) => {
      if (count >= 2) {
        // Find highest level in this band with strong performance
        const levelsInBand = session.results
          .filter(r => r.isCorrect && r.performanceState === "strong")
          .filter(r => {
            const rBandBase = Math.floor(r.presentedLevel / 80) * 80;
            const rAdjustedBand = rBandBase === 480 ? 500 : rBandBase;
            return rAdjustedBand === bandBase;
          })
          .map(r => r.presentedLevel);
        
        if (levelsInBand.length >= 2) {
          const highestInBand = Math.max(...levelsInBand);
          anchorLevel = Math.max(anchorLevel || 0, highestInBand);
        }
      }
    });
    
    if (anchorLevel !== null) return anchorLevel;
    
    // A3: 1 Strong at level L and no incorrect at L-40 or lower across the session
    const strongLevels: number[] = [];
    for (const result of session.results) {
      if (result.isCorrect && result.performanceState === "strong") {
        strongLevels.push(result.presentedLevel);
      }
    }
    
    for (const level of strongLevels) {
      const hasIncorrectAtOrBelow = session.results.some(r => 
        !r.isCorrect && r.presentedLevel <= (level - 40)
      );
      
      if (!hasIncorrectAtOrBelow) {
        anchorLevel = Math.max(anchorLevel || 0, level);
      }
    }
    
    return anchorLevel;
  }
  
  // Keep existing ceiling finding method (updated for V2)
  private findCeilingLevel(session: DiagnosticSession, anchorLevel: number | null): number | null {
    if (anchorLevel === null) return null;
    
    let ceilingLevel: number | null = null;
    for (const result of session.results) {
      if (result.presentedLevel > anchorLevel && result.performanceState === "weak") {
        ceilingLevel = Math.min(ceilingLevel || Infinity, result.presentedLevel);
      }
    }
    
    return ceilingLevel === Infinity ? null : ceilingLevel;
  }

  // V2 Streamlined Baseline Score Calculation
  calculateBaselineScoreV2(session: DiagnosticSession): { score: number, band: string, fluencyIndicator: number } {
    let baselineScore: number;
    
    // Calculate fluency indicator (percentage of Strong responses)
    const strongCount = session.results.filter(r => r.performanceState === "strong").length;
    const fluencyIndicator = Math.round((strongCount / session.results.length) * 100);
    
    if (session.anchorLevel !== undefined && session.ceilingLevel !== undefined) {
      // Both Anchor and Ceiling exist: baseline = midpoint
      baselineScore = Math.round((session.anchorLevel + session.ceilingLevel) / 2);
    } else if (session.anchorLevel !== undefined) {
      // Only Anchor exists: use anchor midpoint
      baselineScore = session.anchorLevel;
    } else {
      // No anchor found: use fallback logic
      const strongResults = session.results.filter(r => 
        r.presentedLevel > 500 && r.performanceState === "strong"
      );
      
      if (strongResults.length > 0) {
        // Use highest level with Strong performance
        const highestStrongLevel = Math.max(...strongResults.map(r => r.presentedLevel));
        const lastResult = session.results[session.results.length - 1];
        
        if (lastResult && lastResult.performanceState === "weak") {
          baselineScore = highestStrongLevel - 20;
        } else {
          baselineScore = highestStrongLevel;
        }
      } else {
        // No strong performance above 500
        const weakAt500Count = session.results
          .filter(r => r.presentedLevel === 500 && r.performanceState === "weak").length;
        
        baselineScore = weakAt500Count >= 2 ? 480 : 500;
      }
    }
    
    // Round to nearest 20 and clamp
    baselineScore = Math.round(baselineScore / 20) * 20;
    baselineScore = Math.max(480, Math.min(740, baselineScore));
    
    // Generate band representation
    const bandLow = baselineScore;
    const bandHigh = Math.min(740, baselineScore + 40);
    const band = `${bandLow}–${bandHigh}`;
    
    return {
      score: baselineScore,
      band: band,
      fluencyIndicator: fluencyIndicator
    };
  }

  // LEGACY METHOD - Keep for backward compatibility
  calculateBaselineScore(session: DiagnosticSession): number {
    // v2 Anchor definition - check A1, A2, A3 in order
    let anchorLevel: number | null = null;
    
    // A1: 2 correct at the same level with Strong performance
    const levelCounts = new Map<number, number>();
    for (const result of session.results) {
      if (result.isCorrect && result.performanceState === "strong") {
        const count = levelCounts.get(result.presentedLevel) || 0;
        levelCounts.set(result.presentedLevel, count + 1);
      }
    }
    
    levelCounts.forEach((count, level) => {
      if (count >= 2) {
        anchorLevel = Math.max(anchorLevel || 0, level);
      }
    });
    
    // A2: 2 correct within the same 80-point band (L and L-40) with Strong performance
    if (anchorLevel === null) {
      const bandCounts = new Map<number, number>();
      for (const result of session.results) {
        if (result.isCorrect && result.performanceState === "strong") {
          const bandBase = Math.floor(result.presentedLevel / 80) * 80;
          const adjustedBand = bandBase === 480 ? 500 : bandBase; // Adjust for 500-540 band
          const count = bandCounts.get(adjustedBand) || 0;
          bandCounts.set(adjustedBand, count + 1);
        }
      }
      
      bandCounts.forEach((count, bandBase) => {
        if (count >= 2) {
          // Find highest level in this band with strong performance
          const levelsInBand = session.results
            .filter(r => r.isCorrect && r.performanceState === "strong")
            .filter(r => {
              const rBandBase = Math.floor(r.presentedLevel / 80) * 80;
              const rAdjustedBand = rBandBase === 480 ? 500 : rBandBase;
              return rAdjustedBand === bandBase;
            })
            .map(r => r.presentedLevel);
          
          if (levelsInBand.length >= 2) {
            const highestInBand = Math.max(...levelsInBand);
            anchorLevel = Math.max(anchorLevel || 0, highestInBand);
          }
        }
      });
    }
    
    // A3: 1 Strong at level L and no incorrect at L-40 or lower across the session
    if (anchorLevel === null) {
      const strongLevels: number[] = [];
      for (const result of session.results) {
        if (result.isCorrect && result.performanceState === "strong") {
          strongLevels.push(result.presentedLevel);
        }
      }
      
      for (const level of strongLevels) {
        const hasIncorrectAtOrBelow = session.results.some(r => 
          !r.isCorrect && r.presentedLevel <= (level - 40)
        );
        
        if (!hasIncorrectAtOrBelow) {
          anchorLevel = Math.max(anchorLevel || 0, level);
        }
      }
    }
    
    // Find ceiling level C: lowest level above A with Weak performance
    let ceilingLevel: number | null = null;
    if (anchorLevel !== null) {
      for (const result of session.results) {
        if (result.presentedLevel > anchorLevel && result.performanceState === "weak") {
          ceilingLevel = Math.min(ceilingLevel || Infinity, result.presentedLevel);
        }
      }
    }
    
    let baseline: number;
    
    if (anchorLevel !== null && ceilingLevel !== null) {
      // Both A and C exist: baseline = midpoint(A, C), rounded to nearest 10
      baseline = (anchorLevel + ceilingLevel) / 2;
    } else if (anchorLevel !== null) {
      // Only A exists: baseline = A, add +20 if last answer at A or higher was Mastery
      const lastAtOrAboveA = session.results
        .filter(r => r.presentedLevel >= (anchorLevel || 0))
        .slice(-1)[0];
      
      if (lastAtOrAboveA && lastAtOrAboveA.performanceState === "strong") {
        baseline = anchorLevel + 20;
      } else {
        baseline = anchorLevel;
      }
    } else {
      // No A exists - use v2 fallback rules
      const strongAbove500 = session.results
        .filter(r => r.presentedLevel > 500 && r.isCorrect && r.performanceState === "strong");
      
      if (strongAbove500.length > 0) {
        // At least one correct above 500: baseline = highest level with strong performance
        const highestStrongLevel = Math.max(...strongAbove500.map(r => r.presentedLevel));
        const lastResult = session.results.slice(-1)[0];
        
        // Minus 20 if the last answer was incorrect, else that level
        if (lastResult && !lastResult.isCorrect) {
          baseline = highestStrongLevel - 20;
        } else {
          baseline = highestStrongLevel;
        }
      } else {
        // No correct at all above 500: baseline = 500; drop to 480 only if 2+ Weak at 500
        const weakAt500 = session.results
          .filter(r => r.presentedLevel === 500)
          .filter(r => r.performanceState === "weak");
        
        if (weakAt500.length >= 2) {
          baseline = 480;
        } else {
          baseline = 500;
        }
      }
    }
    
    // Round to nearest 10 and clamp between 480 and 740
    baseline = Math.round(baseline / 10) * 10;
    return Math.max(480, Math.min(740, baseline));
  }

  // Session storage methods
  private async storeSession(session: DiagnosticSession): Promise<void> {
    DiagnosticEngine.sessions.set(session.sessionId, { ...session });
    
    // CRITICAL: Always store session metadata in database for navigation interruption recovery
    try {
      await storage.storeDiagnosticSession(session);
      console.log(`✅ Session ${session.sessionId} stored in database successfully`);
    } catch (error) {
      console.error(`❌ CRITICAL: Failed to store session ${session.sessionId} in database:`, error);
      
      // Don't fail silently - this is essential for navigation interruption recovery
      // Try once more before failing
      try {
        await storage.storeDiagnosticSession(session);
        console.log(`✅ Session ${session.sessionId} stored in database on retry`);
      } catch (retryError) {
        console.error(`❌ FATAL: Second attempt failed to store session ${session.sessionId}:`, retryError);
        // Log this as a critical issue but don't fail the user's request
        // The session will still work in-memory but won't survive navigation interruptions
      }
    }
  }
  
  private async getSession(sessionId: string): Promise<DiagnosticSession | null> {
    const session = DiagnosticEngine.sessions.get(sessionId);
    if (session) {
      return { ...session };
    }
    
    // Try to reconstruct session from database if not in memory
    console.log(`Session ${sessionId} not found in memory, attempting reconstruction...`);
    
    try {
      const reconstructed = await storage.getFullDiagnosticSession(sessionId);
      if (reconstructed) {
        console.log(`Successfully reconstructed session ${sessionId} from database (user: ${reconstructed.userId})`);
        // Store in memory for future use
        DiagnosticEngine.sessions.set(sessionId, reconstructed);
        return { ...reconstructed };
      } else {
        console.log(`Session ${sessionId} not found in database`);
      }
    } catch (error) {
      console.error("Failed to reconstruct session from database:", error);
    }
    
    return null;
  }

  async getSessionResult(sessionId: string): Promise<DiagnosticSession | null> {
    return this.getSession(sessionId);
  }

  // Get session summary with metrics for API
  async getSessionSummary(sessionId: string): Promise<any> {
    const session = await this.getSession(sessionId);
    if (!session) return null;

    const timingBucketCounts = {
      rapid: 0,
      'on-pace': 0,
      slow: 0,
      'very-slow': 0,
      timeout: 0
    };

    const masterySignalCounts = {
      mastery: 0,
      proficient: 0,
      basic: 0,
      struggling: 0,
      intervention: 0
    };

    session.results.forEach(result => {
      if (result.timingBucket in timingBucketCounts) {
        timingBucketCounts[result.timingBucket as keyof typeof timingBucketCounts]++;
      }
      if (result.performanceState === "strong") masterySignalCounts.mastery++;
      else if (result.performanceState === "moderate") masterySignalCounts.proficient++;
      else if (result.performanceState === "weak") masterySignalCounts.struggling++;
    });

    return {
      sessionId: session.sessionId,
      userId: session.userId,
      section: session.section,
      startTime: session.startTime,
      endTime: session.endTime,
      totalQuestions: session.questionsAsked,
      timingBucketCounts,
      masterySignalCounts,
      anchorLevel: session.anchorLevel,
      ceilingLevel: session.ceilingLevel,
      baselineScoreEstimate: session.baselineScore,
      stopRuleTriggered: session.stopRule,
      isComplete: session.isComplete,
      results: session.results
    };
  }
  
  // Get next question for a session (used in resume)
  async getNextQuestion(sessionId: string): Promise<{ question: Item }> {
    const session = DiagnosticEngine.sessions.get(sessionId);
    if (!session) {
      throw new Error("Session not found");
    }
    
    const question = await this.getQuestionForLevel(session.section, session.currentLevel, []);
    if (!question) {
      throw new Error("No question available for current level");
    }
    return { question };
  }
  
  // Restore session from database for resume functionality
  async restoreSession(dbSession: any): Promise<void> {
    const session = this.fromDbSession(dbSession);
    DiagnosticEngine.sessions.set(session.sessionId, session);
  }
  
  // Convert database session to DiagnosticSession format
  private fromDbSession(dbSession: any): DiagnosticSession {
    // Parse saved answers if they exist
    let results: DiagnosticResult[] = [];
    if (dbSession.answersGiven) {
      try {
        results = JSON.parse(dbSession.answersGiven);
      } catch (e) {
        console.warn("Failed to parse saved answers:", e);
      }
    }
    
    return {
      sessionId: dbSession.id,
      userId: dbSession.userId,
      section: dbSession.section as "english" | "math",
      currentLevel: dbSession.currentLevel,
      questionsAsked: dbSession.questionsAsked,
      consecutiveStrong: 0, // V2: Reset on restore
      consecutiveWeak: 0,
      consecutiveWeakAtLevel: 0,


      results: results,
      isComplete: dbSession.isComplete,
      stopRule: dbSession.stopRule as "a" | "b" | "c" | undefined,
      baselineScore: dbSession.baselineScore,
      startTime: dbSession.startTime,
      endTime: dbSession.endTime,
      confirmNeededAtLevel: dbSession.confirmNeededAtLevel,
    };
  }
}

export const diagnosticEngine = new DiagnosticEngine();