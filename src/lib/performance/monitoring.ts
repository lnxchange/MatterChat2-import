// Performance monitoring and error tracking
export const performanceMonitor = {
  // Track route changes for performance metrics
  trackRouteChange: (routeName: string) => {
    const startTime = performance.now();
    
    return {
      end: () => {
        const duration = performance.now() - startTime;
        console.log(`Route ${routeName} loaded in ${duration.toFixed(2)}ms`);
        
        // Send to analytics if available
        if (typeof window !== 'undefined' && (window as any).gtag) {
          (window as any).gtag('event', 'page_view', {
            page_title: routeName,
            page_load_time: Math.round(duration),
          });
        }
      }
    };
  },

  // Monitor resource loading issues
  trackResourceError: (resource: string, error: Error) => {
    console.error(`Resource loading error for ${resource}:`, error);
    
    // Report to error tracking service if available
    if (typeof window !== 'undefined' && (window as any).Sentry) {
      (window as any).Sentry.captureException(error, {
        tags: {
          resource_type: 'asset',
          resource_name: resource,
        },
      });
    }
  },

  // Track async operation performance
  trackAsyncOperation: async <T>(
    operationName: string, 
    operation: () => Promise<T>
  ): Promise<T> => {
    const startTime = performance.now();
    
    try {
      const result = await operation();
      const duration = performance.now() - startTime;
      
      console.log(`Async operation ${operationName} completed in ${duration.toFixed(2)}ms`);
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      console.error(`Async operation ${operationName} failed after ${duration.toFixed(2)}ms:`, error);
      throw error;
    }
  },

  // Monitor memory usage
  logMemoryUsage: () => {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      console.log('Memory usage:', {
        used: Math.round(memory.usedJSHeapSize / 1048576),
        total: Math.round(memory.totalJSHeapSize / 1048576),
        limit: Math.round(memory.jsHeapSizeLimit / 1048576),
      });
    }
  },

  // Suppress third-party script errors that we can't control
  suppressThirdPartyErrors: () => {
    window.addEventListener('error', (event) => {
      const target = event.target as Element;
      
      // Suppress MutationObserver errors from third-party scripts
      if (event.message?.includes('MutationObserver') || 
          event.message?.includes('ResizeObserver') ||
          event.filename?.includes('chrome-extension') ||
          event.filename?.includes('extension')) {
        event.preventDefault();
        return false;
      }
      
      // Log other errors for debugging
      console.error('Application error:', event.error || event.message);
    });

    // Suppress unhandled promise rejections from third-party code
    window.addEventListener('unhandledrejection', (event) => {
      if (event.reason?.message?.includes('Extension') ||
          event.reason?.stack?.includes('chrome-extension')) {
        event.preventDefault();
        return false;
      }
      
      console.error('Unhandled promise rejection:', event.reason);
    });
  }
};

// Initialize performance monitoring
if (typeof window !== 'undefined') {
  performanceMonitor.suppressThirdPartyErrors();
  
  // Log memory usage every 30 seconds in development
  if (process.env.NODE_ENV === 'development') {
    setInterval(() => {
      performanceMonitor.logMemoryUsage();
    }, 30000);
  }
}

// Enhanced async operation wrapper with retries and timeouts
export const withAsyncErrorHandling = <T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  options: {
    retries?: number;
    timeout?: number;
    fallback?: () => R;
    onError?: (error: Error) => void;
  } = {}
) => {
  const { retries = 2, timeout = 30000, fallback, onError } = options;
  
  return async (...args: T): Promise<R> => {
    let lastError: Error;
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Operation timeout')), timeout);
        });
        
        const result = await Promise.race([
          fn(...args),
          timeoutPromise
        ]);
        
        return result;
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === retries) {
          onError?.(lastError);
          
          if (fallback) {
            console.warn('Using fallback after all retries failed:', lastError.message);
            return fallback();
          }
          
          throw lastError;
        }
        
        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
    
    throw lastError!;
  };
};