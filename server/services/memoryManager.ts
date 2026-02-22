// Memory Management Service for Copyright Checker
// Prevents memory leaks and manages corpus size for high school student scale

import { logger } from "../utils/logger.js";

export interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  corpusSize: number;
  lastCleanup: Date;
}

export class MemoryManager {
  private readonly MAX_HEAP_MB = 512; // 512MB heap limit
  private readonly CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
  private readonly MEMORY_PRESSURE_THRESHOLD = 0.8; // 80% memory usage
  private cleanupTimer?: NodeJS.Timeout;
  private isCleanupRunning = false;

  constructor() {
    this.startMemoryMonitoring();
  }

  private startMemoryMonitoring(): void {
    this.cleanupTimer = setInterval(() => {
      this.checkMemoryPressure();
    }, this.CLEANUP_INTERVAL_MS);

    // Monitor for memory warnings
    process.on('warning', (warning) => {
      if (warning.name === 'MaxListenersExceededWarning' || 
          warning.message.includes('heap') ||
          warning.message.includes('memory')) {
        logger.warn('Memory warning detected', { 
          warningName: warning.name,
          message: warning.message
        });
        this.performEmergencyCleanup();
      }
    });
  }

  private async checkMemoryPressure(): Promise<void> {
    const memoryUsage = process.memoryUsage();
    const heapUsedMB = memoryUsage.heapUsed / 1024 / 1024;
    const heapTotalMB = memoryUsage.heapTotal / 1024 / 1024;
    const usageRatio = heapUsedMB / this.MAX_HEAP_MB;

    if (usageRatio > this.MEMORY_PRESSURE_THRESHOLD) {
      logger.warn('Memory pressure detected', {
        heapUsedMB: Math.round(heapUsedMB),
        heapTotalMB: Math.round(heapTotalMB),
        usageRatio: Math.round(usageRatio * 100),
        threshold: this.MEMORY_PRESSURE_THRESHOLD * 100
      });

      await this.performMemoryCleanup();
    }
  }

  async performMemoryCleanup(): Promise<void> {
    if (this.isCleanupRunning) {
      return; // Prevent concurrent cleanups
    }

    this.isCleanupRunning = true;
    const startTime = Date.now();

    try {
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      // Clear any large caches or temporary data
      await this.clearLargeCaches();

      const duration = Date.now() - startTime;
      const memoryUsage = process.memoryUsage();
      
      logger.info('Memory cleanup completed', {
        durationMs: duration,
        heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024)
      });
    } catch (error) {
      logger.error('Memory cleanup failed', error instanceof Error ? error : new Error(String(error)));
    } finally {
      this.isCleanupRunning = false;
    }
  }

  private async performEmergencyCleanup(): Promise<void> {
    logger.error('Emergency memory cleanup triggered');
    
    // Aggressive cleanup for emergency situations
    await this.performMemoryCleanup();
    
    // Additional emergency measures
    if (global.gc) {
      // Multiple GC cycles for thorough cleanup
      global.gc();
      setTimeout(() => global.gc && global.gc(), 100);
      setTimeout(() => global.gc && global.gc(), 500);
    }
  }

  private async clearLargeCaches(): Promise<void> {
    // This would integrate with copyright checker and other services
    // For now, this is a placeholder for future cache clearing
    logger.debug('Clearing large caches and temporary data');
  }

  getMemoryStats(): MemoryStats {
    const memoryUsage = process.memoryUsage();
    
    return {
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      external: Math.round(memoryUsage.external / 1024 / 1024), // MB
      rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
      corpusSize: 0, // To be filled by copyright checker
      lastCleanup: new Date()
    };
  }

  // Method for copyright checker to register corpus size
  updateCorpusSize(size: number): void {
    const stats = this.getMemoryStats();
    stats.corpusSize = size;
    
    // Log if corpus is getting too large
    if (size > 8000) {
      logger.warn('Copyright corpus approaching size limit', { 
        corpusSize: size,
        heapUsedMB: stats.heapUsed
      });
    }
  }

  stop(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }
}

export const memoryManager = new MemoryManager();