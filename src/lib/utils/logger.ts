/**
 * Centralized logging utility with different log levels
 * Provides consistent logging across the application
 */

import { isFeatureEnabled } from '@/lib/config/features';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  error?: Error;
}

class Logger {
  private logs: LogEntry[] = [];
  private maxLogs = 1000;

  /**
   * Logs a debug message (only in development)
   */
  debug(message: string, context?: Record<string, unknown>): void {
    if (isFeatureEnabled('enableDebugLogs')) {
      this.log('debug', message, context);
      console.debug(`[DEBUG] ${message}`, context);
    }
  }

  /**
   * Logs an info message
   */
  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
    console.info(`[INFO] ${message}`, context);
  }

  /**
   * Logs a warning message
   */
  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
    console.warn(`[WARN] ${message}`, context);
  }

  /**
   * Logs an error message
   */
  error(message: string, error?: Error, context?: Record<string, unknown>): void {
    this.log('error', message, context, error);
    console.error(`[ERROR] ${message}`, error, context);
  }

  /**
   * Internal method to store log entries
   */
  private log(level: LogLevel, message: string, context?: Record<string, unknown>, error?: Error): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      error
    };

    this.logs.push(entry);

    // Keep only the last N logs to prevent memory issues
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  /**
   * Gets recent logs
   */
  getRecentLogs(count = 50): LogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Gets logs by level
   */
  getLogsByLevel(level: LogLevel): LogEntry[] {
    return this.logs.filter(log => log.level === level);
  }

  /**
   * Clears all stored logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Creates a scoped logger with context
   */
  scope(context: Record<string, unknown>): ScopedLogger {
    return new ScopedLogger(this, context);
  }
}

class ScopedLogger {
  constructor(
    private logger: Logger,
    private context: Record<string, unknown>
  ) {}

  debug(message: string, additionalContext?: Record<string, unknown>): void {
    this.logger.debug(message, { ...this.context, ...additionalContext });
  }

  info(message: string, additionalContext?: Record<string, unknown>): void {
    this.logger.info(message, { ...this.context, ...additionalContext });
  }

  warn(message: string, additionalContext?: Record<string, unknown>): void {
    this.logger.warn(message, { ...this.context, ...additionalContext });
  }

  error(message: string, error?: Error, additionalContext?: Record<string, unknown>): void {
    this.logger.error(message, error, { ...this.context, ...additionalContext });
  }
}

export const logger = new Logger();

/**
 * Creates a scoped logger for a specific module or feature
 */
export function createLogger(scope: string): ScopedLogger {
  return logger.scope({ scope });
}
