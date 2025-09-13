/**
 * Security Configuration
 * Centralized security settings and utilities
 */

export const SECURITY_CONFIG = {
  // Session Management
  SESSION: {
    // Shorter session TTL for better security (2 hours)
    TTL_HOURS: 2,
    // Grace period for session refresh warnings (5 minutes)
    GRACE_PERIOD_MINUTES: 5,
    // Auto refresh session when within this threshold (30 minutes)
    REFRESH_THRESHOLD_MINUTES: 30,
  },

  // Rate Limiting
  RATE_LIMIT: {
    // Authentication attempts per window
    AUTH_ATTEMPTS: 5,
    // Window duration in minutes
    WINDOW_MINUTES: 15,
    // General API requests per hour
    API_REQUESTS_PER_HOUR: 1000,
  },

  // Input Validation
  VALIDATION: {
    // Password minimum requirements
    PASSWORD_MIN_LENGTH: 8,
    PASSWORD_REQUIRE_UPPERCASE: true,
    PASSWORD_REQUIRE_LOWERCASE: true,
    PASSWORD_REQUIRE_NUMBERS: true,
    PASSWORD_REQUIRE_SYMBOLS: true,
    // Email validation
    EMAIL_MAX_LENGTH: 254,
    // General input limits
    MAX_INPUT_LENGTH: 1000,
  },

  // CSRF Protection
  CSRF: {
    ENABLED: true,
    HEADER_NAME: 'X-CSRF-Token',
  },

  // Security Headers (for production deployment)
  HEADERS: {
    CSP: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.supabase.co'],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'https:'],
      'connect-src': ["'self'", 'https://*.supabase.co'],
      'font-src': ["'self'"],
      'object-src': ["'none'"],
      'media-src': ["'self'"],
      'frame-src': ["'none'"],
    },
    HSTS: 'max-age=31536000; includeSubDomains',
    X_FRAME_OPTIONS: 'DENY',
    X_CONTENT_TYPE_OPTIONS: 'nosniff',
    REFERRER_POLICY: 'strict-origin-when-cross-origin',
  },
} as const;

/**
 * Input sanitization utility
 */
export const sanitizeInput = (input: string, maxLength = SECURITY_CONFIG.VALIDATION.MAX_INPUT_LENGTH): string => {
  if (!input) return '';
  
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[<>]/g, '') // Remove basic HTML tags
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, ''); // Remove event handlers
};

/**
 * Email validation with security considerations
 */
export const validateEmail = (email: string): boolean => {
  if (!email || email.length > SECURITY_CONFIG.VALIDATION.EMAIL_MAX_LENGTH) {
    return false;
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email.toLowerCase());
};

/**
 * Password strength validation
 */
export const validatePassword = (password: string): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  const config = SECURITY_CONFIG.VALIDATION;

  if (!password || password.length < config.PASSWORD_MIN_LENGTH) {
    errors.push(`Password must be at least ${config.PASSWORD_MIN_LENGTH} characters long`);
  }

  if (config.PASSWORD_REQUIRE_UPPERCASE && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (config.PASSWORD_REQUIRE_LOWERCASE && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (config.PASSWORD_REQUIRE_NUMBERS && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (config.PASSWORD_REQUIRE_SYMBOLS && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Security event logging (for production monitoring)
 */
export const logSecurityEvent = (event: {
  type: 'auth_attempt' | 'auth_success' | 'auth_failure' | 'session_expired' | 'suspicious_activity';
  userId?: string;
  ip?: string;
  userAgent?: string;
  details?: Record<string, any>;
}) => {
  // In production, this would send to your security monitoring system
  if (process.env.NODE_ENV === 'development') {
    console.warn('[Security Event]', {
      timestamp: new Date().toISOString(),
      ...event,
    });
  }
};

/**
 * Check if current session is within grace period
 */
export const isWithinGracePeriod = (lastActivity: Date | null): boolean => {
  if (!lastActivity) return false;
  
  const gracePeriodMs = SECURITY_CONFIG.SESSION.GRACE_PERIOD_MINUTES * 60 * 1000;
  const timeSinceActivity = Date.now() - lastActivity.getTime();
  
  return timeSinceActivity < gracePeriodMs;
};

/**
 * Check if session needs refresh
 */
export const shouldRefreshSession = (lastActivity: Date | null): boolean => {
  if (!lastActivity) return true;
  
  const refreshThresholdMs = SECURITY_CONFIG.SESSION.REFRESH_THRESHOLD_MINUTES * 60 * 1000;
  const timeSinceActivity = Date.now() - lastActivity.getTime();
  
  return timeSinceActivity > refreshThresholdMs;
};