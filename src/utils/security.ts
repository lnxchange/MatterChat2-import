import { SECURITY_CONFIG, sanitizeInput, validateEmail, validatePassword, logSecurityEvent } from '@/config/security';

/**
 * Enhanced authentication utilities with security hardening
 */

/**
 * Rate limiter for authentication attempts
 */
class AuthRateLimiter {
  private attempts = new Map<string, { count: number; resetTime: number }>();

  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const key = identifier.toLowerCase();
    const current = this.attempts.get(key);

    // Clean expired entries
    if (current && now > current.resetTime) {
      this.attempts.delete(key);
    }

    const windowMs = SECURITY_CONFIG.RATE_LIMIT.WINDOW_MINUTES * 60 * 1000;
    const maxAttempts = SECURITY_CONFIG.RATE_LIMIT.AUTH_ATTEMPTS;

    const entry = this.attempts.get(key) || { count: 0, resetTime: now + windowMs };

    if (entry.count >= maxAttempts) {
      logSecurityEvent({
        type: 'suspicious_activity',
        details: { reason: 'rate_limit_exceeded', identifier: key },
      });
      return false;
    }

    return true;
  }

  recordAttempt(identifier: string): void {
    const now = Date.now();
    const key = identifier.toLowerCase();
    const windowMs = SECURITY_CONFIG.RATE_LIMIT.WINDOW_MINUTES * 60 * 1000;

    const current = this.attempts.get(key);
    if (!current || now > current.resetTime) {
      this.attempts.set(key, { count: 1, resetTime: now + windowMs });
    } else {
      current.count++;
    }
  }

  reset(identifier: string): void {
    this.attempts.delete(identifier.toLowerCase());
  }
}

export const authRateLimiter = new AuthRateLimiter();

/**
 * Secure authentication wrapper
 */
export const secureAuth = {
  async signIn(email: string, password: string, authFunction: (email: string, password: string) => Promise<any>) {
    // Input validation
    const sanitizedEmail = sanitizeInput(email);
    if (!validateEmail(sanitizedEmail)) {
      logSecurityEvent({
        type: 'auth_failure',
        details: { reason: 'invalid_email_format', email: sanitizedEmail },
      });
      throw new Error('Invalid email format');
    }

    // Rate limiting
    if (!authRateLimiter.isAllowed(sanitizedEmail)) {
      logSecurityEvent({
        type: 'auth_failure',
        details: { reason: 'rate_limited', email: sanitizedEmail },
      });
      throw new Error('Too many authentication attempts. Please try again later.');
    }

    // Password validation
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      logSecurityEvent({
        type: 'auth_failure',
        details: { reason: 'weak_password', email: sanitizedEmail },
      });
      // Note: In production, you might not want to reveal password requirements to attackers
      // Consider a generic "Invalid credentials" message
    }

    // Record attempt
    authRateLimiter.recordAttempt(sanitizedEmail);

    try {
      logSecurityEvent({
        type: 'auth_attempt',
        details: { email: sanitizedEmail },
      });

      const result = await authFunction(sanitizedEmail, password);

      if (result.error) {
        logSecurityEvent({
          type: 'auth_failure',
          details: { reason: 'invalid_credentials', email: sanitizedEmail },
        });
      } else {
        // Reset rate limiter on successful auth
        authRateLimiter.reset(sanitizedEmail);
        logSecurityEvent({
          type: 'auth_success',
          userId: result.data?.user?.id,
          details: { email: sanitizedEmail },
        });
      }

      return result;
    } catch (error) {
      logSecurityEvent({
        type: 'auth_failure',
        details: { reason: 'auth_error', email: sanitizedEmail, error: error.message },
      });
      throw error;
    }
  },

  async signUp(email: string, password: string, firstName?: string, lastName?: string, authFunction?: any) {
    // Input validation
    const sanitizedEmail = sanitizeInput(email);
    const sanitizedFirstName = firstName ? sanitizeInput(firstName) : undefined;
    const sanitizedLastName = lastName ? sanitizeInput(lastName) : undefined;

    if (!validateEmail(sanitizedEmail)) {
      throw new Error('Invalid email format');
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      throw new Error(passwordValidation.errors[0]);
    }

    // Rate limiting
    if (!authRateLimiter.isAllowed(sanitizedEmail)) {
      throw new Error('Too many registration attempts. Please try again later.');
    }

    authRateLimiter.recordAttempt(sanitizedEmail);

    try {
      logSecurityEvent({
        type: 'auth_attempt',
        details: { type: 'signup', email: sanitizedEmail },
      });

      const result = await authFunction(sanitizedEmail, password, sanitizedFirstName, sanitizedLastName);

      if (!result.error) {
        authRateLimiter.reset(sanitizedEmail);
        logSecurityEvent({
          type: 'auth_success',
          details: { type: 'signup', email: sanitizedEmail },
        });
      }

      return result;
    } catch (error) {
      logSecurityEvent({
        type: 'auth_failure',
        details: { type: 'signup', email: sanitizedEmail, error: error.message },
      });
      throw error;
    }
  },

  async checkRateLimit(email: string) {
    // Check rate limit using edge function
    try {
      const { data } = await fetch('/functions/v1/rate-limiter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          endpoint: '/auth/signin',
          identifier: sanitizeInput(email),
        }),
      }).then(res => res.json());

      return data?.allowed === true;
    } catch (error) {
      console.error('Rate limit check failed:', error);
      return true; // Fail open for availability
    }
  },
};

/**
 * Session security utilities
 */
export const sessionSecurity = {
  /**
   * Check if session is expired based on activity
   */
  isSessionExpired(lastActivity: Date | null): boolean {
    if (!lastActivity) return true;
    
    const sessionTtlMs = SECURITY_CONFIG.SESSION.TTL_HOURS * 60 * 60 * 1000;
    const timeSinceActivity = Date.now() - lastActivity.getTime();
    
    return timeSinceActivity > sessionTtlMs;
  },

  /**
   * Update user activity timestamp
   */
  updateActivity(): Date {
    return new Date();
  },

  /**
   * Log session expiry
   */
  logSessionExpiry(userId?: string): void {
    logSecurityEvent({
      type: 'session_expired',
      userId,
      details: { reason: 'inactivity_timeout' },
    });
  },
};