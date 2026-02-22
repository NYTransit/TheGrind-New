import { storage } from "../storage";
import { Item, DailyDrop } from "../../shared/schema.js";

export interface DailyDropCompositionV2 {
  growthAreas: number;    // 60% default, 70% if 3+ weak domains, 40% if ≤1 weak domain
  currentLevel: number;   // 20% default, 20% if 3+ weak, 40% if ≤1 weak domain  
  confidence: number;     // 20% default, 10% if 3+ weak, 20% if ≤1 weak domain
}

export interface PerformanceState {
  type: 'Strong' | 'Moderate' | 'Weak';
  isCorrect: boolean;
  timingBucket: 'fast' | 'normal' | 'slow';
}

export class DailyDropServiceV2 {
  private readonly DROP_SIZE = 8; // Fixed 8 questions per day
  
  // Level mapping: User Level (1-9) → SAT score bands (500-740 in 40-point increments)
  private readonly LEVEL_MAPPING: Record<number, number> = {
    1: 500,  // Beginner
    2: 540,  // Early intermediate  
    3: 580,  // Intermediate
    4: 620,  // Advanced intermediate
    5: 660,  // Advanced
    6: 700,  // Strong
    7: 740,  // Expert
    8: 740,  // Expert (cap at 740)
    9: 740,  // Expert (cap at 740)
  };

  async generateDailyDrop(userId: string): Promise<DailyDrop | null> {
    // Check if today's drop already exists
    const existingDrop = await storage.getTodaysDrop(userId);
    if (existingDrop) {
      return existingDrop;
    }

    // Create the drop using Eastern Time (NYC) for consistent daily resets
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    
    const drop = await storage.createDailyDrop({
      userId,
      date: easternTime,
      itemCount: this.DROP_SIZE,
      completed: false,
    });

    // Get user levels and recent performance
    const userLevels = await storage.getUserLevels(userId);
    const englishLevel = userLevels.find(l => l.track === "english")?.level || 1;
    const mathLevel = userLevels.find(l => l.track === "math")?.level || 1;
    
    // Select questions using V2 composition rules
    const items = await this.selectQuestionsV2(userId, englishLevel, mathLevel);
    
    if (items.length > 0) {
      await storage.addItemsToDrop(drop.id, items.map(item => item.id));
    }

    return drop;
  }

  private async selectQuestionsV2(userId: string, englishLevel: number, mathLevel: number): Promise<Item[]> {
    const selectedItems: Item[] = [];
    
    // Get growth areas from last 7 days with weighted accuracy
    const growthAreas = await this.getGrowthAreasV2(userId);
    
    // Determine composition based on weak domain count
    const composition = this.getCompositionRules(growthAreas.length);
    
    // Calculate item distribution
    const growthCount = Math.floor(this.DROP_SIZE * composition.growthAreas);
    const currentCount = Math.floor(this.DROP_SIZE * composition.currentLevel);
    const confidenceCount = this.DROP_SIZE - growthCount - currentCount;

    // Get recently used questions for anti-repetition
    const usedItems = await this.getRecentlyUsedItems(userId);

    // 1. Growth Areas (60/70/40% based on weak domain count)
    const growthItems = await this.getGrowthAreaItemsV2(userId, growthAreas, growthCount, usedItems);
    selectedItems.push(...growthItems);

    // 2. Current Level (20/20/40%)
    const currentItems = await this.getCurrentLevelItemsV2(userId, englishLevel, mathLevel, currentCount, usedItems);
    selectedItems.push(...currentItems);

    // 3. Confidence Building (20/10/20%) - one band below current
    const confidenceItems = await this.getConfidenceItemsV2(userId, englishLevel, mathLevel, confidenceCount, usedItems);
    selectedItems.push(...confidenceItems);

    // Fallback system: Current → Confidence → Growth
    if (selectedItems.length < this.DROP_SIZE) {
      const additionalItems = await this.getFallbackItemsV2(userId, englishLevel, mathLevel, this.DROP_SIZE - selectedItems.length, usedItems);
      selectedItems.push(...additionalItems);
    }
    
    // Shuffle to avoid predictable patterns and return exactly 8 questions
    return this.shuffleArray(selectedItems).slice(0, this.DROP_SIZE);
  }

  private getCompositionRules(weakDomainCount: number): DailyDropCompositionV2 {
    if (weakDomainCount >= 3) {
      // Growth-heavy: 70/20/10
      return { growthAreas: 0.70, currentLevel: 0.20, confidence: 0.10 };
    } else if (weakDomainCount <= 1) {
      // Balanced reinforcement: 40/40/20
      return { growthAreas: 0.40, currentLevel: 0.40, confidence: 0.20 };
    } else {
      // Default: 60/20/20
      return { growthAreas: 0.60, currentLevel: 0.20, confidence: 0.20 };
    }
  }

  async getGrowthAreasV2(userId: string): Promise<Array<{ domain: string; track: string; accuracy: number; priority: number }>> {
    const recentAttempts = await storage.getUserAttempts(userId);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    const relevantAttempts = recentAttempts.filter(attempt => 
      attempt.startedAt >= sevenDaysAgo && attempt.mode === 'daily'
    );

    // Group by domain and calculate weighted accuracy (recent days weigh more)
    const domainStats: Record<string, { correct: number; total: number; track: string; weights: number[] }> = {};
    
    relevantAttempts.forEach(attempt => {
      // Get item to determine domain
      // For now, use track + level as proxy for domain until we can join with items table
      const key = `${attempt.track}_${Math.floor(attempt.servedLevel / 40) * 40}`;
      
      if (!domainStats[key]) {
        domainStats[key] = { correct: 0, total: 0, track: attempt.track, weights: [] };
      }
      
      // Weight recent days more heavily (day 0 = 1.0, day 6 = 0.4)
      const daysSinceAttempt = Math.floor((Date.now() - attempt.startedAt.getTime()) / (24 * 60 * 60 * 1000));
      const weight = Math.max(0.4, 1.0 - (daysSinceAttempt * 0.1));
      
      domainStats[key].total += weight;
      if (attempt.correct) {
        domainStats[key].correct += weight;
      }
      domainStats[key].weights.push(weight);
    });

    // Calculate accuracy and filter for growth areas (<70%)
    const growthAreas = Object.entries(domainStats)
      .map(([domain, stats]) => ({
        domain,
        track: stats.track,
        accuracy: stats.correct / stats.total,
        priority: 1 - (stats.correct / stats.total), // Lower accuracy = higher priority
      }))
      .filter(area => area.accuracy < 0.7)
      .sort((a, b) => b.priority - a.priority); // Highest priority first

    return growthAreas;
  }

  private async getGrowthAreaItemsV2(
    userId: string, 
    growthAreas: Array<{ domain: string; track: string; accuracy: number; priority: number }>, 
    count: number,
    usedItems: Set<string>
  ): Promise<Item[]> {
    const items: Item[] = [];
    
    if (growthAreas.length === 0) {
      return items;
    }

    // Ensure at least two different domains appear in Growth set (prevents monotony)
    const domainsUsed = new Set<string>();
    let domainIndex = 0;
    
    for (let i = 0; i < count && growthAreas.length > 0; i++) {
      const area = growthAreas[domainIndex % growthAreas.length];
      
      // Get user level for this track
      const userLevels = await storage.getUserLevels(userId);
      const userLevel = userLevels.find(l => l.track === area.track)?.level || 1;
      const satLevel = this.mapUserLevelToSATLevel(userLevel);
      
      // Get items for this domain/track/level
      const candidates = await storage.getItemsByPurpose('practice', satLevel, area.track, undefined);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selected = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selected);
        usedItems.add(selected.id);
        domainsUsed.add(area.domain);
      }
      
      domainIndex++;
      
      // If we've used fewer than 2 domains and have more growth areas, cycle through
      if (domainsUsed.size < 2 && domainIndex < growthAreas.length * 2) {
        continue;
      }
    }
    
    return items;
  }

  private async getCurrentLevelItemsV2(
    userId: string, 
    englishLevel: number, 
    mathLevel: number, 
    count: number,
    usedItems: Set<string>
  ): Promise<Item[]> {
    const items: Item[] = [];
    const tracks = [
      { track: "english", level: englishLevel },
      { track: "math", level: mathLevel },
    ];
    
    for (let i = 0; i < count; i++) {
      const trackData = tracks[i % tracks.length];
      const satLevel = this.mapUserLevelToSATLevel(trackData.level);
      
      const candidates = await storage.getItemsByPurpose('practice', satLevel, trackData.track, undefined);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selected = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selected);
        usedItems.add(selected.id);
      }
    }
    return items;
  }

  private async getConfidenceItemsV2(
    userId: string, 
    englishLevel: number, 
    mathLevel: number, 
    count: number,
    usedItems: Set<string>
  ): Promise<Item[]> {
    const items: Item[] = [];
    
    // One band below current level (40 points lower)
    const tracks = [
      { track: "english", level: Math.max(englishLevel - 1, 1) },
      { track: "math", level: Math.max(mathLevel - 1, 1) },
    ];
    
    for (let i = 0; i < count; i++) {
      const trackData = tracks[i % tracks.length];
      const satLevel = this.mapUserLevelToSATLevel(trackData.level);
      const confidenceSATLevel = Math.max(satLevel - 40, 500); // One band below
      
      const candidates = await storage.getItemsByPurpose('practice', confidenceSATLevel, trackData.track, undefined);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selected = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selected);
        usedItems.add(selected.id);
      }
    }
    
    return items;
  }

  private async getRecentlyUsedItems(userId: string): Promise<Set<string>> {
    const recentAttempts = await storage.getUserAttempts(userId);
    const cutoffDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000); // 14 days default
    
    return new Set(
      recentAttempts
        .filter(attempt => 
          attempt.startedAt >= cutoffDate && 
          attempt.mode === 'daily'
        )
        .map(attempt => attempt.itemId)
    );
  }

  private async getFallbackItemsV2(
    userId: string, 
    englishLevel: number, 
    mathLevel: number, 
    count: number,
    usedItems: Set<string>
  ): Promise<Item[]> {
    const items: Item[] = [];
    
    // Fallback priority: Current → Confidence → Growth
    const fallbackLevels = [
      // Current levels
      { track: "english", level: englishLevel },
      { track: "math", level: mathLevel },
      // Confidence levels (one band below)
      { track: "english", level: Math.max(englishLevel - 1, 1) },
      { track: "math", level: Math.max(mathLevel - 1, 1) },
      // Growth levels (one band above)
      { track: "english", level: Math.min(englishLevel + 1, 9) },
      { track: "math", level: Math.min(mathLevel + 1, 9) },
    ];
    
    for (let i = 0; i < count && items.length < count; i++) {
      const levelData = fallbackLevels[i % fallbackLevels.length];
      const satLevel = this.mapUserLevelToSATLevel(levelData.level);
      
      const candidates = await storage.getItemsByPurpose('practice', satLevel, levelData.track, undefined);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selected = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selected);
        usedItems.add(selected.id);
      }
    }
    
    return items;
  }

  private mapUserLevelToSATLevel(userLevel: number): number {
    return this.LEVEL_MAPPING[userLevel] || 500;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // V2 Performance State Assessment
  private assessPerformanceState(isCorrect: boolean, timingBucket: string): PerformanceState {
    if (isCorrect && (timingBucket === 'fast' || timingBucket === 'normal')) {
      return { type: 'Strong', isCorrect, timingBucket: timingBucket as any };
    } else if ((isCorrect && timingBucket === 'slow') || (!isCorrect && timingBucket === 'normal')) {
      return { type: 'Moderate', isCorrect, timingBucket: timingBucket as any };
    } else {
      return { type: 'Weak', isCorrect, timingBucket: timingBucket as any };
    }
  }

  // V2 XP Calculation
  async calculateXPV2(isCorrect: boolean, timingBucket: string, viewedExplanation: boolean): Promise<{ baseXP: number; speedBonus: number; reviewBonus: number; total: number }> {
    const baseXP = isCorrect ? 10 : 0;
    
    let speedBonus = 0;
    if (timingBucket === 'fast') speedBonus = 3;
    else if (timingBucket === 'normal') speedBonus = 1;
    
    const reviewBonus = viewedExplanation ? 2 : 0;
    
    return {
      baseXP,
      speedBonus,
      reviewBonus,
      total: baseXP + speedBonus + reviewBonus
    };
  }

  // V2 Drop Completion with enhanced rewards
  async processDropCompletionV2(userId: string, dropId: string): Promise<{ streakAfter: number; xpAwarded: number; completionBonus: number }> {
    const drop = await storage.getTodaysDrop(userId);
    if (!drop || drop.id !== dropId) {
      throw new Error("Invalid drop");
    }

    // Update streak
    const currentStreak = await storage.getUserStreak(userId);
    const newStreakCount = (currentStreak?.currentStreak || 0) + 1;
    await storage.updateStreak(userId, newStreakCount, newStreakCount);

    // V2 XP Calculation
    let totalXP = 15; // Base completion bonus
    
    // Streak bonuses
    if (newStreakCount >= 7) {
      totalXP += 10; // +10 XP per day starting Day 7
    } else if (newStreakCount >= 3) {
      totalXP += 5; // +5 XP per day starting Day 3
    }

    // Update user levels with XP
    const userLevels = await storage.getUserLevels(userId);
    for (const level of userLevels) {
      await storage.updateUserLevel(level.userId, level.track, level.level, (level.xp || 0) + Math.floor(totalXP / 2));
    }

    // Invalidate user progress cache
    const { userProgressCache } = await import('./cacheManager.js');
    userProgressCache.invalidatePattern(`progress:${userId}*`);

    return {
      streakAfter: newStreakCount,
      xpAwarded: totalXP,
      completionBonus: 15,
    };
  }

  // V2 Level Progression Analysis
  async analyzeProgressionV2(userId: string): Promise<{ shouldPromote: boolean; shouldAdjustComposition: boolean; currentBand: number; recommendedBand: number }> {
    const recentAttempts = await storage.getUserAttempts(userId);
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    
    const recentDailyAttempts = recentAttempts.filter(attempt => 
      attempt.startedAt >= threeDaysAgo && 
      attempt.mode === 'daily'
    );

    if (recentDailyAttempts.length === 0) {
      const userLevels = await storage.getUserLevels(userId);
      const avgLevel = userLevels.reduce((sum, l) => sum + l.level, 0) / userLevels.length;
      return { shouldPromote: false, shouldAdjustComposition: false, currentBand: avgLevel, recommendedBand: avgLevel };
    }

    // Assess performance states
    let strongCount = 0;
    let weakCount = 0;
    
    recentDailyAttempts.forEach(attempt => {
      const state = this.assessPerformanceState(attempt.correct || false, attempt.timingBucket || 'slow');
      if (state.type === 'Strong') strongCount++;
      if (state.type === 'Weak') weakCount++;
    });

    const strongPercentage = strongCount / recentDailyAttempts.length;
    const weakPercentage = weakCount / recentDailyAttempts.length;

    const userLevels = await storage.getUserLevels(userId);
    const avgLevel = userLevels.reduce((sum, l) => sum + l.level, 0) / userLevels.length;

    // Promotion Rule: ≥65% Strong across 3 consecutive days
    const shouldPromote = strongPercentage >= 0.65 && avgLevel < 9;
    
    // Stability Rule: ≥55% Weak across 3 consecutive days
    const shouldAdjustComposition = weakPercentage >= 0.55;

    return {
      shouldPromote,
      shouldAdjustComposition,
      currentBand: avgLevel,
      recommendedBand: shouldPromote ? Math.min(avgLevel + 1, 9) : avgLevel,
    };
  }

  // Add compatibility methods for existing route integration
  async getDropProgress(userId: string, dropId: string): Promise<{
    totalItems: number;
    completedItems: number;
    attempts: Array<{ itemId: string; correct: boolean; seconds: number }>;
  }> {
    const dropItems = await storage.getDropItems(dropId);
    const attempts = await storage.getUserAttempts(userId, "daily");
    
    const dropAttempts = attempts.filter(attempt => 
      dropItems.some(item => item.id === attempt.itemId)
    );

    return {
      totalItems: dropItems.length,
      completedItems: dropAttempts.length,
      attempts: dropAttempts.map(attempt => ({
        itemId: attempt.itemId,
        correct: attempt.correct || false,
        seconds: attempt.seconds || 0,
      })),
    };
  }

  // Legacy compatibility - redirect to V2 method
  async processDropCompletion(userId: string, dropId: string): Promise<{ streakAfter: number; xpAwarded: number }> {
    const result = await this.processDropCompletionV2(userId, dropId);
    return {
      streakAfter: result.streakAfter,
      xpAwarded: result.xpAwarded,
    };
  }
}

export const dailyDropServiceV2 = new DailyDropServiceV2();