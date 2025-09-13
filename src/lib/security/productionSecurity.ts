/**
 * Production Security Hardening
 * Enhanced security features for production deployment
 */

import { supabase } from '@/integrations/supabase/client';

// Production Security Configuration
export const PRODUCTION_SECURITY_CONFIG = {
  // Enhanced rate limiting for production
  RATE_LIMITS: {
    AUTH_ATTEMPTS: 3, // Stricter than development
    WINDOW_MINUTES: 30, // Longer window
    API_REQUESTS_PER_MINUTE: 100,
    FILE_UPLOADS_PER_HOUR: 20,
    PASSWORD_RESET_PER_DAY: 3,
  },

  // Security monitoring thresholds
  MONITORING: {
    FAILED_AUTH_THRESHOLD: 5, // Alert after X failed attempts
    SUSPICIOUS_ACTIVITY_SCORE: 75, // Risk score threshold
    INCIDENT_AUTO_ESCALATION_MINUTES: 30,
    METRICS_RETENTION_DAYS: 90,
  },

  // Session security for production
  SESSION: {
    FORCE_HTTPS: true,
    SECURE_COOKIES: true,
    SAME_SITE: 'strict' as const,
    IDLE_TIMEOUT_MINUTES: 30,
    ABSOLUTE_TIMEOUT_HOURS: 8,
  },

  // Content Security Policy for production
  CSP: {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", 'https://apis.google.com', 'https://*.supabase.co'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'connect-src': ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co'],
    'media-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'upgrade-insecure-requests': [],
  },
} as const;

// Security Headers for production deployment
export const PRODUCTION_SECURITY_HEADERS = {
  // Content Security Policy
  'Content-Security-Policy': Object.entries(PRODUCTION_SECURITY_CONFIG.CSP)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; '),
  
  // HTTP Strict Transport Security
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  
  // Prevent clickjacking
  'X-Frame-Options': 'DENY',
  
  // Prevent MIME type sniffing
  'X-Content-Type-Options': 'nosniff',
  
  // XSS Protection
  'X-XSS-Protection': '1; mode=block',
  
  // Referrer Policy
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  
  // Permissions Policy
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  
  // Cross-Origin policies
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

// Enhanced Security Event Logger
export class ProductionSecurityLogger {
  private static instance: ProductionSecurityLogger;
  
  static getInstance(): ProductionSecurityLogger {
    if (!ProductionSecurityLogger.instance) {
      ProductionSecurityLogger.instance = new ProductionSecurityLogger();
    }
    return ProductionSecurityLogger.instance;
  }

  async logSecurityEvent(event: {
    type: 'authentication' | 'authorization' | 'suspicious_activity' | 'system_error' | 'data_access';
    level: 'low' | 'medium' | 'high' | 'critical';
    message: string;
    userId?: string;
    ip?: string;
    userAgent?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      const riskScore = this.calculateRiskScore(event);
      
      await supabase.rpc('log_security_event', {
        _event_type: event.type,
        _event_details: {
          level: event.level,
          message: event.message,
          userId: event.userId,
          ip: event.ip,
          userAgent: event.userAgent,
          metadata: event.metadata,
          timestamp: new Date().toISOString(),
        },
        _risk_score: riskScore,
      });

      // Auto-escalate high-risk events
      if (riskScore >= PRODUCTION_SECURITY_CONFIG.MONITORING.SUSPICIOUS_ACTIVITY_SCORE) {
        await this.createSecurityIncident(event, riskScore);
      }
    } catch (error) {
      // Fallback logging to console in production
      console.error('[Security Event Log Failed]', error, event);
    }
  }

  private calculateRiskScore(event: any): number {
    let score = 0;
    
    // Base score by event type
    switch (event.type) {
      case 'authentication':
        score += event.level === 'critical' ? 80 : 30;
        break;
      case 'authorization':
        score += 50;
        break;
      case 'suspicious_activity':
        score += 70;
        break;
      case 'system_error':
        score += 20;
        break;
      case 'data_access':
        score += 40;
        break;
    }

    // Adjust based on level
    switch (event.level) {
      case 'critical':
        score += 40;
        break;
      case 'high':
        score += 25;
        break;
      case 'medium':
        score += 10;
        break;
      case 'low':
        score += 5;
        break;
    }

    return Math.min(score, 100);
  }

  private async createSecurityIncident(event: any, riskScore: number): Promise<void> {
    try {
      await supabase.from('security_incidents').insert({
        title: `High-Risk Security Event: ${event.type}`,
        description: event.message,
        severity: event.level,
        incident_type: event.type,
        incident_details: {
          originalEvent: event,
          riskScore,
          autoGenerated: true,
          escalatedAt: new Date().toISOString(),
        },
        status: 'open',
      });
    } catch (error) {
      console.error('[Security Incident Creation Failed]', error);
    }
  }
}

// Enhanced Input Validation for Production
export class ProductionInputValidator {
  private static readonly SQL_INJECTION_PATTERNS = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
    /(\b(OR|AND)\s+[\w\s]*=[\w\s]*)/i,
    /(;|\|\||&&)/,
    /(-{2}|\/\*|\*\/)/,
  ];

  private static readonly XSS_PATTERNS = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /on\w+\s*=/gi,
  ];

  static validateInput(input: string, options: {
    maxLength?: number;
    allowHtml?: boolean;
    checkSqlInjection?: boolean;
    checkXss?: boolean;
  } = {}): { isValid: boolean; errors: string[]; sanitized: string } {
    const {
      maxLength = 1000,
      allowHtml = false,
      checkSqlInjection = true,
      checkXss = true,
    } = options;

    const errors: string[] = [];
    let sanitized = input;

    // Length validation
    if (input.length > maxLength) {
      errors.push(`Input exceeds maximum length of ${maxLength} characters`);
      sanitized = input.substring(0, maxLength);
    }

    // SQL Injection detection
    if (checkSqlInjection) {
      for (const pattern of this.SQL_INJECTION_PATTERNS) {
        if (pattern.test(input)) {
          errors.push('Potential SQL injection detected');
          break;
        }
      }
    }

    // XSS detection and sanitization
    if (checkXss && !allowHtml) {
      for (const pattern of this.XSS_PATTERNS) {
        if (pattern.test(input)) {
          errors.push('Potential XSS content detected');
          sanitized = sanitized.replace(pattern, '');
        }
      }
    }

    // Additional sanitization
    if (!allowHtml) {
      sanitized = sanitized
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .replace(/vbscript:/gi, '');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized: sanitized.trim(),
    };
  }
}

// Production Rate Limiter
export class ProductionRateLimiter {
  private static readonly cache = new Map<string, { count: number; resetTime: number }>();

  static async checkLimit(
    identifier: string,
    limitType: keyof typeof PRODUCTION_SECURITY_CONFIG.RATE_LIMITS,
    windowMinutes?: number
  ): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now();
    const limits = PRODUCTION_SECURITY_CONFIG.RATE_LIMITS;
    const window = windowMinutes || PRODUCTION_SECURITY_CONFIG.RATE_LIMITS.WINDOW_MINUTES;
    const windowMs = window * 60 * 1000;
    
    let limit: number;
    switch (limitType) {
      case 'AUTH_ATTEMPTS':
        limit = limits.AUTH_ATTEMPTS;
        break;
      case 'API_REQUESTS_PER_MINUTE':
        limit = limits.API_REQUESTS_PER_MINUTE;
        break;
      case 'FILE_UPLOADS_PER_HOUR':
        limit = limits.FILE_UPLOADS_PER_HOUR;
        break;
      case 'PASSWORD_RESET_PER_DAY':
        limit = limits.PASSWORD_RESET_PER_DAY;
        break;
      default:
        limit = 100;
    }

    const key = `${identifier}:${limitType}`;
    const existing = this.cache.get(key);
    
    if (!existing || now > existing.resetTime) {
      // Initialize or reset window
      this.cache.set(key, { count: 1, resetTime: now + windowMs });
      return { allowed: true, remaining: limit - 1, resetTime: now + windowMs };
    }

    if (existing.count >= limit) {
      // Rate limit exceeded
      await ProductionSecurityLogger.getInstance().logSecurityEvent({
        type: 'suspicious_activity',
        level: 'medium',
        message: `Rate limit exceeded for ${limitType}`,
        metadata: { identifier, limitType, count: existing.count, limit },
      });
      
      return { allowed: false, remaining: 0, resetTime: existing.resetTime };
    }

    // Increment counter
    existing.count++;
    this.cache.set(key, existing);
    
    return { allowed: true, remaining: limit - existing.count, resetTime: existing.resetTime };
  }

  static reset(identifier: string, limitType: string): void {
    const key = `${identifier}:${limitType}`;
    this.cache.delete(key);
  }
}

// Security Metrics Collector
export class SecurityMetricsCollector {
  static async recordMetric(
    metricType: string,
    value: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await supabase.rpc('calculate_security_metrics', {
        p_period_type: 'hour'
      });
    } catch (error) {
      console.error('[Security Metrics Recording Failed]', error);
    }
  }

  static async getSecurityTrends(periodHours = 24): Promise<any> {
    try {
      const { data, error } = await supabase.rpc('analyze_security_trends', {
        p_period_hours: periodHours
      });
      
      if (error) throw error;
      return data;
    } catch (error) {
      console.error('[Security Trends Analysis Failed]', error);
      return null;
    }
  }
}

// Export production security utilities
export const productionSecurity = {
  logger: ProductionSecurityLogger.getInstance(),
  validator: ProductionInputValidator,
  rateLimiter: ProductionRateLimiter,
  metrics: SecurityMetricsCollector,
  config: PRODUCTION_SECURITY_CONFIG,
  headers: PRODUCTION_SECURITY_HEADERS,
};