// Health check endpoints for monitoring critical fixes
// Provides visibility into performance optimizations and system health

import { Router } from "express";
import { openaiCircuitBreaker, databaseCircuitBreaker, emailCircuitBreaker } from "../utils/circuitBreaker.js";
import { memoryManager } from "../services/memoryManager.js";
import { logger } from "../utils/logger.js";

const router = Router();

// Overall system health check
router.get("/health", (req, res) => {
  const memoryStats = memoryManager.getMemoryStats();
  const circuits = {
    openai: openaiCircuitBreaker.getStats(),
    database: databaseCircuitBreaker.getStats(),
    email: emailCircuitBreaker.getStats()
  };

  const isHealthy = memoryStats.heapUsed < 400 && // < 400MB heap
                   circuits.openai.state !== 'open' &&
                   circuits.database.state !== 'open';

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    memory: memoryStats,
    circuitBreakers: circuits,
    uptime: process.uptime()
  });
});

// Detailed performance metrics for monitoring
router.get("/metrics", (req, res) => {
  const memoryStats = memoryManager.getMemoryStats();
  const circuits = {
    openai: openaiCircuitBreaker.getStats(),
    database: databaseCircuitBreaker.getStats(),
    email: emailCircuitBreaker.getStats()
  };

  // Calculate reliability metrics
  const totalRequests = Object.values(circuits).reduce((sum, circuit) => sum + circuit.totalRequests, 0);
  const totalFailures = Object.values(circuits).reduce((sum, circuit) => sum + circuit.totalFailures, 0);
  const reliability = totalRequests > 0 ? ((totalRequests - totalFailures) / totalRequests * 100) : 100;

  res.json({
    performance: {
      memoryUsageMB: memoryStats.heapUsed,
      memoryPressure: memoryStats.heapUsed / 512 * 100, // % of 512MB limit
      corpusSize: memoryStats.corpusSize,
      reliability: Math.round(reliability * 100) / 100
    },
    circuitBreakers: circuits,
    memory: memoryStats,
    system: {
      nodeVersion: process.version,
      platform: process.platform,
      uptime: process.uptime()
    }
  });
});

// Force memory cleanup (for debugging)
router.post("/cleanup", async (req, res) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ error: 'Only available in development' });
  }

  try {
    await memoryManager.performMemoryCleanup();
    const newStats = memoryManager.getMemoryStats();
    
    logger.info('Manual memory cleanup triggered', { 
      triggeredBy: req.ip,
      newMemoryUsage: newStats.heapUsed 
    });
    
    res.json({ 
      message: 'Memory cleanup completed',
      memoryStats: newStats
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Cleanup failed',
      message: error instanceof Error ? error.message : String(error)
    });
  }
});

// Circuit breaker status and controls
router.get("/circuits", (req, res) => {
  res.json({
    openai: openaiCircuitBreaker.getStats(),
    database: databaseCircuitBreaker.getStats(),
    email: emailCircuitBreaker.getStats()
  });
});

// Reset circuit breaker (for recovery)
router.post("/circuits/:name/reset", (req, res) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ error: 'Only available in development' });
  }

  const { name } = req.params;
  
  try {
    switch (name) {
      case 'openai':
        openaiCircuitBreaker.forceClosed();
        break;
      case 'database':
        databaseCircuitBreaker.forceClosed();
        break;
      case 'email':
        emailCircuitBreaker.forceClosed();
        break;
      default:
        return res.status(400).json({ error: 'Unknown circuit breaker' });
    }
    
    logger.warn(`Circuit breaker ${name} manually reset`, { triggeredBy: req.ip });
    res.json({ message: `Circuit breaker ${name} reset to closed state` });
  } catch (error) {
    res.status(500).json({ 
      error: 'Reset failed',
      message: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;