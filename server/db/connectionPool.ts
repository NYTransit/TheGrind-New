// Enhanced Database Connection Pool for High School Student Scale
// Optimizes connection management and query performance

import { Pool, neonConfig, type PoolConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "../../shared/schema.js";
import { logger } from "../utils/logger.js";
import { databaseCircuitBreaker, withCircuitBreaker } from "../utils/circuitBreaker.js";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set. Did you forget to provision a database?");
}

export interface ConnectionPoolStats {
  totalConnections: number;
  idleConnections: number;
  activeConnections: number;
  waitingRequests: number;
  totalQueries: number;
  averageQueryTime: number;
  slowQueries: number;
}

class DatabaseConnectionManager {
  private pool: Pool;
  private db: ReturnType<typeof drizzle>;
  private queryStats = {
    totalQueries: 0,
    totalTime: 0,
    slowQueries: 0
  };
  private readonly SLOW_QUERY_THRESHOLD = 1000; // 1 second

  constructor() {
    const poolConfig: PoolConfig = {
      connectionString: process.env.DATABASE_URL!,
      // Optimize for high school student load patterns
      max: 20,          // Maximum connections
      min: 2,           // Minimum connections to keep alive
      idleTimeoutMillis: 30000,  // 30 seconds idle timeout
      connectionTimeoutMillis: 5000, // 5 seconds connection timeout
    };

    this.pool = new Pool(poolConfig);
    this.db = drizzle({ client: this.pool, schema });

    // Setup connection monitoring
    this.setupConnectionMonitoring();
  }

  private setupConnectionMonitoring(): void {
    // Monitor connection events
    this.pool.on('connect', () => {
      logger.debug('Database connection established');
    });

    this.pool.on('error', (err) => {
      logger.error('Database connection error', err);
    });

    // Log pool stats periodically in development
    if (process.env.NODE_ENV === 'development') {
      setInterval(() => {
        const stats = this.getConnectionStats();
        if (stats.totalConnections > 15 || stats.waitingRequests > 0) {
          logger.warn('High database connection usage', stats);
        }
      }, 30000); // Every 30 seconds
    }
  }

  /**
   * Execute database query with circuit breaker and monitoring
   */
  async executeQuery<T>(
    operation: (db: typeof this.db) => Promise<T>,
    operationName: string
  ): Promise<T> {
    const startTime = Date.now();
    
    const queryWithCircuitBreaker = withCircuitBreaker(databaseCircuitBreaker);
    
    try {
      const result = await queryWithCircuitBreaker(async () => {
        return await operation(this.db);
      });

      const duration = Date.now() - startTime;
      this.recordQueryStats(duration, operationName);
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`Database query failed: ${operationName}`, error instanceof Error ? error : new Error(String(error)), {
        operationName,
        durationMs: duration
      });
      throw error;
    }
  }

  private recordQueryStats(duration: number, operationName: string): void {
    this.queryStats.totalQueries++;
    this.queryStats.totalTime += duration;

    if (duration > this.SLOW_QUERY_THRESHOLD) {
      this.queryStats.slowQueries++;
      logger.warn('Slow database query detected', {
        operationName,
        durationMs: duration,
        threshold: this.SLOW_QUERY_THRESHOLD
      });
    }

    // Log query performance in development
    if (process.env.NODE_ENV === 'development' && duration > 100) {
      logger.debug('Database query completed', {
        operationName,
        durationMs: duration
      });
    }
  }

  /**
   * Get database connection pool statistics
   */
  getConnectionStats(): ConnectionPoolStats {
    const averageQueryTime = this.queryStats.totalQueries > 0 
      ? this.queryStats.totalTime / this.queryStats.totalQueries 
      : 0;

    return {
      totalConnections: this.pool.totalCount,
      idleConnections: this.pool.idleCount,
      activeConnections: this.pool.totalCount - this.pool.idleCount,
      waitingRequests: this.pool.waitingCount,
      totalQueries: this.queryStats.totalQueries,
      averageQueryTime: Math.round(averageQueryTime),
      slowQueries: this.queryStats.slowQueries
    };
  }

  /**
   * Health check for database connectivity
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.executeQuery(async (db) => {
        // Simple query to test connectivity
        const result = await db.execute(`SELECT 1 as health_check`);
        return result;
      }, 'health_check');
      return true;
    } catch (error) {
      logger.error('Database health check failed', error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Get the database instance for queries
   */
  getDatabase() {
    return this.db;
  }

  /**
   * Close all connections gracefully
   */
  async close(): Promise<void> {
    try {
      await this.pool.end();
      logger.info('Database connection pool closed');
    } catch (error) {
      logger.error('Error closing database connection pool', error instanceof Error ? error : new Error(String(error)));
    }
  }
}

// Singleton instance for application-wide use
export const connectionManager = new DatabaseConnectionManager();
export const db = connectionManager.getDatabase();

// Graceful shutdown handling
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing database connections');
  await connectionManager.close();
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, closing database connections');
  await connectionManager.close();
});