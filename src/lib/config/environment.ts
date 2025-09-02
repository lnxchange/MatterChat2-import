/**
 * Environment configuration for the application
 * Centralizes all environment variable access and validation
 */

export const ENV = {
  // Supabase configuration
  SUPABASE: {
    URL: "https://xvhaehhwlahpohirsgfx.supabase.co",
    ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh2aGFlaGh3bGFocG9oaXJzZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE4Njc0NjIsImV4cCI6MjA2NzQ0MzQ2Mn0.fwT8YuFN__O8FVznuBEI1B_8ZUk4gljdYYVQo-34q7c",
    PROJECT_ID: "xvhaehhwlahpohirsgfx"
  },
  
  // Application settings
  APP: {
    NAME: "Legal Platform",
    VERSION: "1.0.0",
    ENVIRONMENT: import.meta.env.MODE || "development"
  },

  // Feature flags
  FEATURES: {
    ENABLE_DEBUG_LOGS: import.meta.env.DEV,
    ENABLE_REALTIME: true,
    ENABLE_ANALYTICS: false
  }
} as const;

/**
 * Validates that all required environment variables are present
 */
export function validateEnvironment(): void {
  const required = [
    ENV.SUPABASE.URL,
    ENV.SUPABASE.ANON_KEY
  ];

  const missing = required.filter(value => !value);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

/**
 * Gets the current environment
 */
export function getEnvironment(): 'development' | 'production' | 'test' {
  return ENV.APP.ENVIRONMENT as 'development' | 'production' | 'test';
}

/**
 * Checks if we're in development mode
 */
export function isDevelopment(): boolean {
  return getEnvironment() === 'development';
}

/**
 * Checks if we're in production mode
 */
export function isProduction(): boolean {
  return getEnvironment() === 'production';
}