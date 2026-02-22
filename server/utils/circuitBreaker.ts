// Circuit Breaker pattern for API resilience
// Prevents cascading failures when external services are down

import { logger } from "./logger.js";

export enum CircuitState {
  CLOSED = 'closed',     // Normal operation
  OPEN = 'open',         // Circuit breaker tripped, failing fast
  HALF_OPEN = 'half_open' // Testing if service recovered
}

export interface CircuitBreakerConfig {
  failureThreshold: number;    // Number of failures before opening
  recoveryTimeoutMs: number;   // Time to wait before trying again
  monitoringPeriodMs: number;  // Time window for failure counting
  successThreshold: number;    // Successes needed to close circuit
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: Date;
  lastSuccessTime?: Date;
  totalRequests: number;
  totalFailures: number;
}

export class CircuitBreaker {
  private state = CircuitState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime?: Date;
  private lastSuccessTime?: Date;
  private totalRequests = 0;
  private totalFailures = 0;
  private nextAttemptTime = 0;

  constructor(
    private name: string,
    private config: CircuitBreakerConfig
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    this.totalRequests++;

    if (this.state === CircuitState.OPEN) {
      if (Date.now() < this.nextAttemptTime) {
        throw new Error(`Circuit breaker ${this.name} is OPEN. Next attempt in ${Math.ceil((this.nextAttemptTime - Date.now()) / 1000)}s`);
      }
      // Transition to half-open for testing
      this.state = CircuitState.HALF_OPEN;
      this.successCount = 0;
      logger.info(`Circuit breaker ${this.name} transitioning to HALF_OPEN`);
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.lastSuccessTime = new Date();
    this.successCount++;

    if (this.state === CircuitState.HALF_OPEN) {
      if (this.successCount >= this.config.successThreshold) {
        this.state = CircuitState.CLOSED;
        this.failureCount = 0;
        logger.info(`Circuit breaker ${this.name} CLOSED after recovery`);
      }
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success
      this.failureCount = 0;
    }
  }

  private onFailure(): void {
    this.lastFailureTime = new Date();
    this.failureCount++;
    this.totalFailures++;

    if (this.state === CircuitState.CLOSED || this.state === CircuitState.HALF_OPEN) {
      if (this.failureCount >= this.config.failureThreshold) {
        this.state = CircuitState.OPEN;
        this.nextAttemptTime = Date.now() + this.config.recoveryTimeoutMs;
        
        logger.error(`Circuit breaker ${this.name} OPENED after ${this.failureCount} failures`, undefined, {
          failureCount: this.failureCount,
          nextAttemptIn: this.config.recoveryTimeoutMs
        });
      }
    }
  }

  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      totalRequests: this.totalRequests,
      totalFailures: this.totalFailures
    };
  }

  // Force circuit open for maintenance
  forceOpen(): void {
    this.state = CircuitState.OPEN;
    this.nextAttemptTime = Date.now() + this.config.recoveryTimeoutMs;
    logger.warn(`Circuit breaker ${this.name} forced OPEN`);
  }

  // Force circuit closed for testing
  forceClosed(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    logger.warn(`Circuit breaker ${this.name} forced CLOSED`);
  }
}

// Pre-configured circuit breakers for common services
export const openaiCircuitBreaker = new CircuitBreaker('OpenAI', {
  failureThreshold: 5,        // 5 failures before opening
  recoveryTimeoutMs: 30000,   // 30 seconds before retry
  monitoringPeriodMs: 60000,  // 1 minute window
  successThreshold: 3         // 3 successes to close
});

export const databaseCircuitBreaker = new CircuitBreaker('Database', {
  failureThreshold: 3,        // 3 failures before opening
  recoveryTimeoutMs: 10000,   // 10 seconds before retry
  monitoringPeriodMs: 30000,  // 30 second window
  successThreshold: 2         // 2 successes to close
});

export const emailCircuitBreaker = new CircuitBreaker('Email', {
  failureThreshold: 3,        // 3 failures before opening
  recoveryTimeoutMs: 60000,   // 1 minute before retry
  monitoringPeriodMs: 300000, // 5 minute window
  successThreshold: 2         // 2 successes to close
});

// Circuit breaker middleware for express routes
export function withCircuitBreaker(circuitBreaker: CircuitBreaker) {
  return function<T>(operation: () => Promise<T>) {
    return circuitBreaker.execute(operation);
  };
}