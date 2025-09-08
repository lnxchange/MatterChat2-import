/**
 * Performance monitoring and metrics collection
 * Integrates with the logger for comprehensive observability
 */

import { logger } from '@/lib/utils/logger';
import { isFeatureEnabled } from '@/lib/config/features';

export interface MetricData {
  name: string;
  value: number;
  unit: 'ms' | 'count' | 'bytes' | 'percentage';
  tags?: Record<string, string>;
  timestamp?: Date;
}

export interface PerformanceEntry {
  operation: string;
  duration: number;
  success: boolean;
  error?: string;
  metadata?: Record<string, unknown>;
}

class PerformanceMonitor {
  private metrics: MetricData[] = [];
  private entries: PerformanceEntry[] = [];
  private readonly maxEntries = 1000;

  /**
   * Start timing an operation
   */
  startTimer(operation: string): PerformanceTimer {
    return new PerformanceTimer(operation, this);
  }

  /**
   * Record a metric
   */
  recordMetric(data: MetricData): void {
    if (!isFeatureEnabled('enablePerformanceMonitoring')) return;

    const metric: MetricData = {
      ...data,
      timestamp: data.timestamp || new Date()
    };

    this.metrics.push(metric);
    
    // Keep only recent metrics
    if (this.metrics.length > this.maxEntries) {
      this.metrics = this.metrics.slice(-this.maxEntries);
    }

    // Log significant metrics
    if (this.shouldLogMetric(metric)) {
      logger.info('Performance metric recorded', { metric });
    }
  }

  /**
   * Record a performance entry
   */
  recordEntry(entry: PerformanceEntry): void {
    if (!isFeatureEnabled('enablePerformanceMonitoring')) return;

    this.entries.push(entry);
    
    // Keep only recent entries
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries);
    }

    // Log slow operations or errors
    if (entry.duration > 1000 || !entry.success) {
      logger.warn('Slow or failed operation detected', { entry });
    }
  }

  /**
   * Get performance statistics
   */
  getStats(operation?: string): {
    totalOperations: number;
    averageDuration: number;
    successRate: number;
    slowOperations: number;
  } {
    const filteredEntries = operation 
      ? this.entries.filter(e => e.operation === operation)
      : this.entries;

    if (filteredEntries.length === 0) {
      return {
        totalOperations: 0,
        averageDuration: 0,
        successRate: 0,
        slowOperations: 0
      };
    }

    const successful = filteredEntries.filter(e => e.success).length;
    const totalDuration = filteredEntries.reduce((sum, e) => sum + e.duration, 0);
    const slowOperations = filteredEntries.filter(e => e.duration > 1000).length;

    return {
      totalOperations: filteredEntries.length,
      averageDuration: totalDuration / filteredEntries.length,
      successRate: (successful / filteredEntries.length) * 100,
      slowOperations
    };
  }

  /**
   * Get recent metrics
   */
  getMetrics(since?: Date): MetricData[] {
    if (!since) return [...this.metrics];
    
    return this.metrics.filter(m => 
      m.timestamp && m.timestamp >= since
    );
  }

  private shouldLogMetric(metric: MetricData): boolean {
    // Log database operations, errors, or significant durations
    return metric.unit === 'ms' && metric.value > 500 ||
           metric.name.includes('error') ||
           metric.name.includes('database');
  }
}

export class PerformanceTimer {
  private startTime: number;

  constructor(
    private operation: string,
    private monitor: PerformanceMonitor
  ) {
    this.startTime = performance.now();
  }

  /**
   * End timing and record the result
   */
  end(success = true, error?: string, metadata?: Record<string, unknown>): number {
    const duration = performance.now() - this.startTime;
    
    this.monitor.recordEntry({
      operation: this.operation,
      duration,
      success,
      error,
      metadata
    });

    this.monitor.recordMetric({
      name: `operation.${this.operation}.duration`,
      value: duration,
      unit: 'ms',
      tags: { success: success.toString() }
    });

    return duration;
  }
}

/**
 * Repository operation decorator with performance monitoring
 */
export function withMonitoring<T extends unknown[], R>(
  operationName: string,
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    const timer = monitor.startTimer(operationName);
    
    try {
      const result = await fn(...args);
      timer.end(true, undefined, { args: args.length });
      return result;
    } catch (error) {
      timer.end(false, error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  };
}

/**
 * Memory usage monitoring
 */
export function recordMemoryUsage(): void {
  if (!isFeatureEnabled('enablePerformanceMonitoring')) return;
  
  if ('memory' in performance) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const memory = (performance as any).memory;
    monitor.recordMetric({
      name: 'memory.used',
      value: memory.usedJSHeapSize,
      unit: 'bytes'
    });
    
    monitor.recordMetric({
      name: 'memory.total',
      value: memory.totalJSHeapSize,
      unit: 'bytes'
    });
  }
}

export const monitor = new PerformanceMonitor();

// Auto-record memory usage periodically in development
if (isFeatureEnabled('enableDebugLogs')) {
  setInterval(recordMemoryUsage, 30000); // Every 30 seconds
}
