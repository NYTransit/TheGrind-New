import { storage } from "../storage";
import { Item, DailyDrop } from "../../shared/schema.js";

export interface DailyDropComposition {
  growthAreas: number; // 60%
  currentLevel: number; // 20%
  levelMinus1: number; // 20%
}

export class DailyDropService {
  private readonly DROP_SIZE = 8; // 6-10 questions as per spec
  private readonly GROWTH_AREA_PERCENT = 0.6;
  private readonly CURRENT_LEVEL_PERCENT = 0.2;
  private readonly LEVEL_MINUS1_PERCENT = 0.2;

  async generateDailyDrop(userId: string): Promise<DailyDrop | null> {
    // Check if today's drop already exists
    const existingDrop = await storage.getTodaysDrop(userId);
    if (existingDrop) {
      return existingDrop;
    }

    const userLevels = await storage.getUserLevels(userId);
    // Baseline restrictions removed - allow all users to access daily drop

    // Create the drop using Eastern Time (NYC) for consistent daily resets
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    
    const drop = await storage.createDailyDrop({
      userId,
      date: easternTime,
      itemCount: this.DROP_SIZE,
      completed: false,
    });

    // Generate composition for each track
    const englishLevel = userLevels.find(l => l.track === "english")?.level || 1;
    const mathLevel = userLevels.find(l => l.track === "math")?.level || 1;
    
    // All users can access daily drop - use default levels if no baseline completed
    const items = await this.selectItems(userId, englishLevel, mathLevel);
    
    if (items.length > 0) {
      await storage.addItemsToDrop(drop.id, items.map(item => item.id));
    }

    return drop;
  }

  private async selectItems(userId: string, englishLevel: number, mathLevel: number): Promise<Item[]> {
    const selectedItems: Item[] = [];
    
    // Get growth areas from recent attempts
    const growthAreas = await this.getGrowthAreas(userId);
    
    // Calculate item distribution
    const growthAreaCount = Math.floor(this.DROP_SIZE * this.GROWTH_AREA_PERCENT);
    const currentLevelCount = Math.floor(this.DROP_SIZE * this.CURRENT_LEVEL_PERCENT);
    const levelMinus1Count = this.DROP_SIZE - growthAreaCount - currentLevelCount;



    // Get items for growth areas (60%) - but fallback to general items if no growth areas
    const growthAreaItems = await this.getGrowthAreaItems(userId, growthAreas, growthAreaCount);
    selectedItems.push(...growthAreaItems);

    // Get items for current level (20%)
    const currentLevelItems = await this.getCurrentLevelItems(userId, englishLevel, mathLevel, currentLevelCount);
    selectedItems.push(...currentLevelItems);

    // Get items for level-1 (20%) for confidence building
    const confidenceItems = await this.getConfidenceItems(userId, englishLevel, mathLevel, levelMinus1Count);
    selectedItems.push(...confidenceItems);

    // If we don't have enough items, fill with any available level-appropriate items
    if (selectedItems.length < this.DROP_SIZE) {
      const additionalItems = await this.getFallbackItems(userId, englishLevel, mathLevel, this.DROP_SIZE - selectedItems.length);
      selectedItems.push(...additionalItems);
    }


    
    // Shuffle to avoid predictable patterns
    return this.shuffleArray(selectedItems).slice(0, this.DROP_SIZE);
  }

  private async getGrowthAreas(userId: string): Promise<Array<{ subskill: string; track: string; accuracy: number }>> {
    const recentAttempts = await storage.getUserAttempts(userId);
    const last7Days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    const relevantAttempts = recentAttempts.filter(attempt => 
      attempt.startedAt >= last7Days
    );

    // Group by subskill and calculate accuracy
    const skillStats: Record<string, { correct: number; total: number; track: string }> = {};
    
    // Note: This would need item data to get subskills
    // For now, we'll use a simplified approach based on recent performance
    
    relevantAttempts.forEach(attempt => {
      const key = `${attempt.track}_level_${attempt.servedLevel}`;
      if (!skillStats[key]) {
        skillStats[key] = { correct: 0, total: 0, track: attempt.track };
      }
      skillStats[key].total++;
      if (attempt.correct) {
        skillStats[key].correct++;
      }
    });

    return Object.entries(skillStats)
      .map(([subskill, stats]) => ({
        subskill,
        track: stats.track,
        accuracy: stats.correct / stats.total,
      }))
      .filter(skill => skill.accuracy < 0.7) // Consider skills below 70% as developing
      .sort((a, b) => a.accuracy - b.accuracy); // Lowest accuracy first
  }

  private async getGrowthAreaItems(
    userId: string, 
    growthAreas: Array<{ subskill: string; track: string }>, 
    count: number
  ): Promise<Item[]> {
    const items: Item[] = [];
    const usedItems = await this.getRecentlyUsedItems(userId, 14); // No repeats within 14 days
    
    // If no growth areas (new user), skip this step and let fallback handle it
    if (growthAreas.length === 0) {
      return items;
    }
    
    for (const skill of growthAreas) {
      if (items.length >= count) break;
      
      const userLevels = await storage.getUserLevels(userId);
      const userLevel = userLevels.find(l => l.track === skill.track)?.level || 1;
      
      // Try to get items from any available bank for this level and track
      const candidates = await this.getItemsForLevel(userLevel, skill.track);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selected = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selected);
        usedItems.add(selected.id);
      }
    }
    
    return items;
  }

  private async getCurrentLevelItems(
    userId: string, 
    englishLevel: number, 
    mathLevel: number, 
    count: number
  ): Promise<Item[]> {
    const items: Item[] = [];
    const usedItems = await this.getRecentlyUsedItems(userId, 14);
    
    const tracks = [
      { track: "english", level: englishLevel },
      { track: "math", level: mathLevel },
    ];
    
    for (let i = 0; i < count; i++) {
      const trackData = tracks[i % tracks.length];
      const candidates = await this.getItemsForLevel(trackData.level, trackData.track);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selectedItem = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selectedItem);
        usedItems.add(selectedItem.id);
      }
    }
    
    return items;
  }

  private async getConfidenceItems(
    userId: string, 
    englishLevel: number, 
    mathLevel: number, 
    count: number
  ): Promise<Item[]> {
    const items: Item[] = [];
    const usedItems = await this.getRecentlyUsedItems(userId, 14);
    
    const tracks = [
      { track: "english", level: Math.max(englishLevel - 1, 1) },
      { track: "math", level: Math.max(mathLevel - 1, 1) },
    ];
    
    for (let i = 0; i < count; i++) {
      const trackData = tracks[i % tracks.length];
      const candidates = await this.getItemsForLevel(trackData.level, trackData.track);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selectedItem = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selectedItem);
        usedItems.add(selectedItem.id);
      }
    }
    
    return items;
  }

  private async getRecentlyUsedItems(userId: string, days: number): Promise<Set<string>> {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const recentAttempts = await storage.getUserAttempts(userId);
    
    return new Set(
      recentAttempts
        .filter(attempt => attempt.startedAt >= cutoffDate)
        .map(attempt => attempt.itemId)
    );
  }

  // Helper method to get items for a specific level and track using unified approach
  private async getItemsForLevel(userLevel: number, track: string): Promise<Item[]> {
    try {
      // Map user levels (1-9) to SAT score levels (500-740)
      const satLevel = this.mapUserLevelToSATLevel(userLevel);
      
      // Use unified question bank with practice purpose for daily drops
      const items = await storage.getItemsByPurpose('practice', satLevel, undefined, track);
      return items;
    } catch (error) {
      console.error(`Error getting items for user level ${userLevel} (SAT ${this.mapUserLevelToSATLevel(userLevel)}) track ${track}:`, error);
      return [];
    }
  }

  // Map user levels (1-9) to appropriate SAT score levels (500-740)
  private mapUserLevelToSATLevel(userLevel: number): number {
    // Based on available question distribution, map levels strategically
    const levelMap: Record<number, number> = {
      1: 500,  // Beginner - start with 500 level
      2: 520,  // Early beginner
      3: 540,  // Developing
      4: 580,  // Intermediate
      5: 600,  // Intermediate+
      6: 620,  // Advanced
      7: 660,  // Strong
      8: 700,  // Very strong
      9: 740,  // Expert
    };
    
    // Default to 500 if level not found
    return levelMap[userLevel] || 500;
  }

  // Fallback method to get any available items when specific methods fail
  private async getFallbackItems(userId: string, englishLevel: number, mathLevel: number, count: number): Promise<Item[]> {
    const items: Item[] = [];
    const usedItems = await this.getRecentlyUsedItems(userId, 14);
    
    // Use current user levels as primary fallback, then go down one level
    const fallbackLevels = [
      englishLevel, 
      mathLevel, 
      Math.max(englishLevel - 1, 1), 
      Math.max(mathLevel - 1, 1)
    ];
    const tracks = ['english', 'math'];
    
    for (let i = 0; i < count && items.length < count; i++) {
      const track = tracks[i % tracks.length];
      const userLevel = fallbackLevels[i % fallbackLevels.length];
      
      const candidates = await this.getItemsForLevel(userLevel, track);
      const availableItems = candidates.filter(item => !usedItems.has(item.id));
      
      if (availableItems.length > 0) {
        const selectedItem = availableItems[Math.floor(Math.random() * availableItems.length)];
        items.push(selectedItem);
        usedItems.add(selectedItem.id);
      }
    }
    
    return items;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  async processDropCompletion(userId: string, dropId: string): Promise<{ streakAfter: number; xpAwarded: number }> {
    // Mark drop as completed
    const drop = await storage.getTodaysDrop(userId);
    if (!drop || drop.id !== dropId) {
      throw new Error("Invalid drop");
    }

    // Update streak
    const currentStreak = await storage.getUserStreak(userId);
    const newStreakCount = (currentStreak?.currentStreak || 0) + 1;
    await storage.updateStreak(userId, newStreakCount, newStreakCount);

    // Calculate XP
    let xpAwarded = 15; // Base XP for completing daily drop
    
    // Streak bonuses
    if (newStreakCount >= 7) {
      xpAwarded += 10; // +10 XP per day starting Day 7
    } else if (newStreakCount >= 3) {
      xpAwarded += 5; // +5 XP per day starting Day 3
    }

    // Update user levels with XP
    const userLevels = await storage.getUserLevels(userId);
    for (const level of userLevels) {
      await storage.updateUserLevel(level.userId, level.track, level.level, (level.xp || 0) + Math.floor(xpAwarded / 2));
    }

    // Invalidate user progress cache for immediate updates 
    const { userProgressCache } = await import('./cacheManager.js');
    userProgressCache.invalidatePattern(`progress:${userId}*`);

    return {
      streakAfter: newStreakCount,
      xpAwarded,
    };
  }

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
}

export const dailyDropService = new DailyDropService();
