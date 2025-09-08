/**
 * Development-only debug helpers and utilities
 * Only active in development mode with debug flags enabled
 */

import { logger } from '@/lib/utils/logger';
import { monitor } from '@/lib/monitoring';
import { isFeatureEnabled } from '@/lib/config/features';

interface DebugWindow extends Window {
  __DEV_TOOLS__?: {
    logger: typeof logger;
    monitor: typeof monitor;
    debugState: DebugState;
    helpers: typeof debugHelpers;
  };
}

interface DebugState {
  componentRenders: Map<string, number>;
  lastErrors: Error[];
  queryCache: Map<string, unknown>;
}

class DevDebugHelpers {
  private state: DebugState = {
    componentRenders: new Map(),
    lastErrors: [],
    queryCache: new Map()
  };

  constructor() {
    if (this.isDevMode()) {
      this.initializeDevTools();
      this.setupGlobalErrorHandler();
      this.setupPerformanceObserver();
    }
  }

  private isDevMode(): boolean {
    return isFeatureEnabled('enableDebugLogs') && import.meta.env.DEV;
  }

  private initializeDevTools(): void {
    const win = window as DebugWindow;
    win.__DEV_TOOLS__ = {
      logger,
      monitor,
      debugState: this.state,
      helpers: this
    };

    console.log('%c🔧 Dev Tools Initialized', 'color: #00ff88; font-weight: bold');
    console.log('Access via window.__DEV_TOOLS__');
  }

  private setupGlobalErrorHandler(): void {
    window.addEventListener('error', (event) => {
      this.state.lastErrors.push(event.error);
      if (this.state.lastErrors.length > 10) {
        this.state.lastErrors = this.state.lastErrors.slice(-10);
      }
      logger.error('Global error caught', event.error, {
        filename: event.filename,
        lineno: event.lineno 
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      const error = new Error(`Unhandled promise rejection: ${event.reason}`);
      this.state.lastErrors.push(error);
      logger.error('Unhandled promise rejection', error, { reason: event.reason });
    });
  }

  private setupPerformanceObserver(): void {
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.entryType === 'navigation') {
            logger.debug('Navigation timing', {
              loadTime: entry.duration,
              domContentLoaded: (entry as PerformanceNavigationTiming).domContentLoadedEventEnd,
              type: (entry as PerformanceNavigationTiming).type
            });
          }
        });
      });
      
      observer.observe({ entryTypes: ['navigation', 'resource'] });
    }
  }

  /**
   * Track component render counts
   */
  trackRender(componentName: string): void {
    if (!this.isDevMode()) return;
    
    const current = this.state.componentRenders.get(componentName) || 0;
    this.state.componentRenders.set(componentName, current + 1);
    
    if (current > 0 && current % 10 === 0) {
      logger.warn(`Component ${componentName} has rendered ${current} times`);
    }
  }

  /**
   * Log component props changes
   */
  logPropsChange(componentName: string, prevProps: unknown, nextProps: unknown): void {
    if (!this.isDevMode()) return;
    
    const changes: Record<string, { prev: unknown; next: unknown }> = {};
    
    Object.keys(nextProps as Record<string, unknown>).forEach(key => {
      if ((prevProps as Record<string, unknown>)[key] !== (nextProps as Record<string, unknown>)[key]) {
        changes[key] = { prev: (prevProps as Record<string, unknown>)[key], next: (nextProps as Record<string, unknown>)[key] };
      }
    });
    
    if (Object.keys(changes).length > 0) {
      logger.debug(`Props changed for ${componentName}`, { changes });
    }
  }

  /**
   * Cache query results for debugging
   */
  cacheQuery(key: string, result: unknown): void {
    if (!this.isDevMode()) return;
    this.state.queryCache.set(key, {
      result,
      timestamp: new Date(),
      size: JSON.stringify(result).length
    });
  }

  /**
   * Get debug information
   */
  getDebugInfo(): {
    renders: Record<string, number>;
    errors: Error[];
    queries: Record<string, unknown>;
    performance: unknown;
  } {
    return {
      renders: Object.fromEntries(this.state.componentRenders),
      errors: this.state.lastErrors,
      queries: Object.fromEntries(this.state.queryCache),
      performance: monitor.getStats()
    };
  }

  /**
   * Clear debug state
   */
  clearDebugState(): void {
    this.state.componentRenders.clear();
    this.state.lastErrors = [];
    this.state.queryCache.clear();
    logger.info('Debug state cleared');
  }

  /**
   * Export debug data as JSON
   */
  exportDebugData(): string {
    const data = {
      ...this.getDebugInfo(),
      logs: logger.getRecentLogs(100),
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href
    };
    
    return JSON.stringify(data, null, 2);
  }

  /**
   * Simulate slow network conditions
   */
  simulateSlowNetwork(delay = 2000): void {
    if (!this.isDevMode()) return;
    
    const originalFetch = window.fetch;
    window.fetch = async (...args: [RequestInfo, RequestInit?]) => {
      await new Promise(resolve => setTimeout(resolve, delay));
      return originalFetch.apply(window, args);
    };
    
    logger.info(`Simulating ${delay}ms network delay`);
    
    // Restore after 1 minute
    setTimeout(() => {
      window.fetch = originalFetch;
      logger.info('Network simulation restored');
    }, 60000);
  }

  /**
   * Memory leak detector
   */
  detectMemoryLeaks(): void {
    if (!this.isDevMode() || !('memory' in performance)) return;
    
    interface PerformanceWithMemory extends Performance {
      memory: {
        usedJSHeapSize: number;
      };
    }
    const initialMemory = (performance as PerformanceWithMemory).memory.usedJSHeapSize;
    
    setTimeout(() => {
      const currentMemory = (performance as PerformanceWithMemory).memory.usedJSHeapSize;
      const growth = currentMemory - initialMemory;
      const growthMB = growth / (1024 * 1024);
      
      if (growthMB > 10) {
        logger.warn(`Potential memory leak detected: ${growthMB.toFixed(2)}MB growth`);
      }
    }, 10000);
  }
}

export const debugHelpers = new DevDebugHelpers();

/**
 * React hook for tracking component renders
 */
export function useDebugRender(componentName: string): void {
  if (import.meta.env.DEV && isFeatureEnabled('enableDebugLogs')) {
    debugHelpers.trackRender(componentName);
  }
}

/**
 * Performance debugging decorator
 */
export function debugPerformance<T extends unknown[], R>(
  name: string,
  fn: (...args: T) => R
): (...args: T) => R {
  if (!import.meta.env.DEV || !isFeatureEnabled('enableDebugLogs')) {
    return fn;
  }
  
  return (...args: T): R => {
    const start = performance.now();
    try {
      const result = fn(...args);
      const duration = performance.now() - start;
      
      if (duration > 100) {
        logger.warn(`Slow function ${name}: ${duration.toFixed(2)}ms`);
      }
      
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      logger.error(`Function ${name} failed after ${duration.toFixed(2)}ms`, error as Error);
      throw error;
    }
  };
}