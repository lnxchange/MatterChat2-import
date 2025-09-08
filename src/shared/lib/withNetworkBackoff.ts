// Network retry utility with exponential backoff - clean implementation
/**
 * Network retry utility with exponential backoff
 * Handles transient network failures like CORS blocks, DNS failures, etc.
 */

interface RetryOptions {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
  jitter?: number;
}

const defaultOptions: Required<RetryOptions> = {
  maxRetries: 6,
  baseDelay: 1000,
  maxDelay: 16000,
  backoffFactor: 2,
  jitter: 150,
};

function isRetryableError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const err = error as { message?: string; code?: string };

  // Network failures that might be temporary
  if (error instanceof TypeError && err.message?.includes('fetch')) {
    return true;
  }

  // CORS or blocked requests
  if ((error as any).message?.includes('CORS') || (error as any).message?.includes('blocked')) {
    return true;
  }

  // Generic network errors
  if ((error as any).message?.includes('net::ERR_FAILED') || (error as any).message?.includes('network')) {
    return true;
  }

  // Additional network error patterns from main branch
  const msg = (error as any)?.message || String(error);
  if (/Failed to fetch|NetworkError|TypeError/.test(msg)) {
    return true;
  }

  // Supabase connection errors (but not auth/business logic errors)
  if ((error as any).code && ['PGRST301', 'PGRST116'].includes((error as any).code)) {
    return true;
  }

  return false;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function withNetworkBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config = { ...defaultOptions, ...options };
  let lastError: unknown;

  // Enhanced retry policy for auth endpoints
  const opString = operation.toString();
  const isAuthEndpoint = opString.includes('/auth/') || opString.includes('token') || opString.includes('refresh');
  
  if (isAuthEndpoint) {
    config.maxRetries = Math.max(config.maxRetries, 7);
    config.maxDelay = Math.max(config.maxDelay, 20000);
  }

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      // Don't retry if it's not a retryable error
      if (!isRetryableError(error)) {
        throw error;
      }

      // Don't retry on the last attempt
      if (attempt === config.maxRetries) {
        break;
      }

      // Calculate delay with exponential backoff and jitter
      const baseDelayMs = config.baseDelay * Math.pow(config.backoffFactor, attempt);
      const jitterMs = Math.random() * config.jitter;
      const delayMs = Math.min(baseDelayMs + jitterMs, config.maxDelay);

      const contextNote = isAuthEndpoint ? ' (auth endpoint)' : '';
      console.log(`Network operation failed (attempt ${attempt + 1}/${config.maxRetries + 1}), retrying in ${Math.round(delayMs)}ms...${contextNote}`, error);

      await delay(delayMs);
    }
  }

  throw lastError;
}