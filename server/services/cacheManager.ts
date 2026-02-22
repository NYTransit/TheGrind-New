// Cache Manager for High Performance Student Experience
// Reduces database load and improves response times for frequently accessed data

import { logger } from "../utils/logger.js";

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  hitCount: number;
}

export interface CacheStats {
  totalEntries: number;
  hitRate: number;
  memoryUsageMB: number;
  topKeys: string[];
  evictions: number;
}

export class CacheManager {
  private cache = new Map<string, CacheEntry<any>>();
  private readonly maxEntries: number;
  private readonly defaultTTL: number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(maxEntries = 1000, defaultTTLSeconds = 300) {
    this.maxEntries = maxEntries;
    this.defaultTTL = defaultTTLSeconds * 1000; // Convert to ms
    this.startCleanupTimer();
  }

  /**
   * Get cached value with automatic expiration
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.misses++;
      return null;
    }

    // Check expiration
    if (Date.now() > entry.timestamp + entry.ttl) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }

    entry.hitCount++;
    this.hits++;
    return entry.data;
  }

  /**
   * Set cache value with optional TTL
   */
  set<T>(key: string, data: T, ttlSeconds?: number): void {
    const ttl = ttlSeconds ? ttlSeconds * 1000 : this.defaultTTL;
    
    // Evict least recently used if at capacity
    if (this.cache.size >= this.maxEntries && !this.cache.has(key)) {
      this.evictLRU();
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
      hitCount: 0
    });
  }

  /**
   * Delete specific cache entry
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  /**
   * Get or set pattern for database queries
   */
  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds?: number
  ): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const data = await fetcher();
    this.set(key, data, ttlSeconds);
    return data;
  }

  /**
   * Cache invalidation patterns
   */
  invalidatePattern(pattern: string): number {
    let deleted = 0;
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        deleted++;
      }
    }
    
    return deleted;
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let lruKey = '';
    let lruTime = Date.now();
    let lruHits = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      // Prioritize by hit count first, then by age
      if (entry.hitCount < lruHits || 
          (entry.hitCount === lruHits && entry.timestamp < lruTime)) {
        lruKey = key;
        lruTime = entry.timestamp;
        lruHits = entry.hitCount;
      }
    }

    if (lruKey) {
      this.cache.delete(lruKey);
      this.evictions++;
    }
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.timestamp + entry.ttl) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug('Cache cleanup completed', { 
        entriesRemoved: cleaned,
        remainingEntries: this.cache.size 
      });
    }
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, 60000); // Cleanup every minute
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? (this.hits / total) * 100 : 0;
    
    // Calculate memory usage estimate
    const memoryUsage = JSON.stringify([...this.cache.entries()]).length;
    
    // Get top 10 most accessed keys
    const topKeys = [...this.cache.entries()]
      .sort((a, b) => b[1].hitCount - a[1].hitCount)
      .slice(0, 10)
      .map(([key]) => key);

    return {
      totalEntries: this.cache.size,
      hitRate: Math.round(hitRate * 100) / 100,
      memoryUsageMB: Math.round(memoryUsage / 1024 / 1024 * 100) / 100,
      topKeys,
      evictions: this.evictions
    };
  }

  stop(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }
}

// Pre-configured cache instances for different data types
export const userProgressCache = new CacheManager(500, 30); // 30 seconds for user progress - immediate updates critical
export const questionCache = new CacheManager(2000, 300); // 5 minutes for questions 
export const diagnosticCache = new CacheManager(200, 60); // 1 minute for diagnostic sessions
export const settingsCache = new CacheManager(100, 7200); // 2 hours for user settings

// Cache key generators for consistent naming
export const CacheKeys = {
  userProgress: (userId: string) => `progress:${userId}`,
  userAttempts: (userId: string, track?: string) => `attempts:${userId}${track ? `:${track}` : ''}`,
  diagnosticProgress: (userId: string) => `diagnostic:${userId}`,
  userLevels: (userId: string) => `levels:${userId}`,
  dailyDrop: (userId: string, date: string) => `daily:${userId}:${date}`,
  userSettings: (userId: string) => `settings:${userId}`,
  question: (itemId: string) => `question:${itemId}`,
  passage: (passageId: string) => `passage:${passageId}`
};