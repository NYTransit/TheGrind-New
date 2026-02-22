// Production-ready structured logging system
// Replaces console.log statements throughout the application

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn', 
  INFO = 'info',
  DEBUG = 'debug'
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  userId?: string;
  requestId?: string;
  duration?: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';

  private formatLog(entry: LogEntry): string {
    if (this.isDevelopment) {
      // Human-readable format for development
      const context = entry.context ? ` ${JSON.stringify(entry.context)}` : '';
      const user = entry.userId ? ` [User: ${entry.userId}]` : '';
      const duration = entry.duration ? ` (${entry.duration}ms)` : '';
      return `[${entry.timestamp}] ${entry.level.toUpperCase()}${user}: ${entry.message}${context}${duration}`;
    } else {
      // JSON format for production log aggregation
      return JSON.stringify(entry);
    }
  }

  private log(level: LogLevel, message: string, context?: Record<string, any>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context
    };

    const formatted = this.formatLog(entry);
    
    // Use appropriate console method based on level
    switch (level) {
      case LogLevel.ERROR:
        console.error(formatted);
        break;
      case LogLevel.WARN:
        console.warn(formatted);
        break;
      default:
        console.log(formatted);
        break;
    }
  }

  error(message: string, error?: Error, context?: Record<string, any>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: LogLevel.ERROR,
      message,
      context,
      error: error ? {
        name: error.name,
        message: error.message,
        stack: this.isDevelopment ? error.stack : undefined
      } : undefined
    };
    
    console.error(this.formatLog(entry));
  }

  warn(message: string, context?: Record<string, any>) {
    this.log(LogLevel.WARN, message, context);
  }

  info(message: string, context?: Record<string, any>) {
    this.log(LogLevel.INFO, message, context);
  }

  debug(message: string, context?: Record<string, any>) {
    if (this.isDevelopment) {
      this.log(LogLevel.DEBUG, message, context);
    }
  }

  // Performance logging for slow operations
  performance(operation: string, duration: number, context?: Record<string, any>) {
    const level = duration > 1000 ? LogLevel.WARN : LogLevel.INFO;
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: `Performance: ${operation}`,
      context,
      duration
    };
    
    console.log(this.formatLog(entry));
  }

  // User action logging for analytics
  userAction(userId: string, action: string, context?: Record<string, any>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: LogLevel.INFO,
      message: `User Action: ${action}`,
      userId,
      context
    };
    
    console.log(this.formatLog(entry));
  }

  // Database operation logging
  database(operation: string, duration: number, context?: Record<string, any>) {
    const level = duration > 500 ? LogLevel.WARN : LogLevel.DEBUG;
    this.log(level, `DB: ${operation}`, { ...context, duration });
  }
}

export const logger = new Logger();

// Helper function for timing operations
export async function withTiming<T>(
  operation: string,
  fn: () => Promise<T>,
  context?: Record<string, any>
): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    const duration = Date.now() - start;
    logger.performance(operation, duration, context);
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    logger.error(`${operation} failed`, error instanceof Error ? error : new Error(String(error)), { 
      ...context, 
      duration 
    });
    throw error;
  }
}