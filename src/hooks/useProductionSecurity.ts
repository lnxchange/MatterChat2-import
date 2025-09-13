import { useState, useEffect, useCallback } from 'react';
import { productionSecurity } from '@/lib/security/productionSecurity';
import { useAuth } from '@/hooks/useAuth';

export interface ProductionSecurityStatus {
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number;
  activeThreats: number;
  lastSecurityScan: Date | null;
  securityMetrics: {
    authFailures24h: number;
    suspiciousActivities24h: number;
    rateLimitViolations24h: number;
    dataAccessAttempts24h: number;
  };
  systemHealth: {
    rateLimitingActive: boolean;
    inputValidationActive: boolean;
    sessionSecurityActive: boolean;
    monitoringActive: boolean;
  };
}

export function useProductionSecurity() {
  const [status, setStatus] = useState<ProductionSecurityStatus>({
    riskLevel: 'low',
    riskScore: 0,
    activeThreats: 0,
    lastSecurityScan: null,
    securityMetrics: {
      authFailures24h: 0,
      suspiciousActivities24h: 0,
      rateLimitViolations24h: 0,
      dataAccessAttempts24h: 0,
    },
    systemHealth: {
      rateLimitingActive: true,
      inputValidationActive: true,
      sessionSecurityActive: true,
      monitoringActive: true,
    },
  });
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const loadSecurityStatus = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      
      // Get security trends
      const trends = await productionSecurity.metrics.getSecurityTrends(24);
      
      if (trends) {
        const authFailures = trends.find((t: any) => t.metric_name === 'failed_logins')?.current_value || 0;
        const suspiciousActivities = trends.find((t: any) => t.metric_name === 'high_risk_events')?.current_value || 0;
        
        // Calculate risk score based on metrics
        const riskScore = Math.min(
          (authFailures * 5) + (suspiciousActivities * 10),
          100
        );
        
        let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
        if (riskScore >= 80) riskLevel = 'critical';
        else if (riskScore >= 60) riskLevel = 'high';
        else if (riskScore >= 30) riskLevel = 'medium';

        setStatus(prev => ({
          ...prev,
          riskLevel,
          riskScore,
          activeThreats: suspiciousActivities,
          lastSecurityScan: new Date(),
          securityMetrics: {
            authFailures24h: authFailures,
            suspiciousActivities24h: suspiciousActivities,
            rateLimitViolations24h: trends.find((t: any) => t.metric_name === 'rate_limit_violations')?.current_value || 0,
            dataAccessAttempts24h: trends.find((t: any) => t.metric_name === 'data_access_attempts')?.current_value || 0,
          },
        }));
      }
    } catch (error) {
      console.error('Failed to load production security status:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const logSecurityEvent = useCallback(async (
    type: 'authentication' | 'authorization' | 'suspicious_activity' | 'system_error' | 'data_access',
    level: 'low' | 'medium' | 'high' | 'critical',
    message: string,
    metadata?: Record<string, any>
  ) => {
    try {
      await productionSecurity.logger.logSecurityEvent({
        type,
        level,
        message,
        userId: user?.id,
        metadata: {
          ...metadata,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
        },
      });
      
      // Refresh status after logging critical events
      if (level === 'critical' || level === 'high') {
        loadSecurityStatus();
      }
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }, [user, loadSecurityStatus]);

  const validateInput = useCallback((
    input: string,
    options?: {
      maxLength?: number;
      allowHtml?: boolean;
      checkSqlInjection?: boolean;
      checkXss?: boolean;
    }
  ) => {
    const result = productionSecurity.validator.validateInput(input, options);
    
    if (!result.isValid) {
      logSecurityEvent(
        'suspicious_activity',
        'medium',
        'Invalid input detected',
        { input: input.substring(0, 100), errors: result.errors }
      );
    }
    
    return result;
  }, [logSecurityEvent]);

  const checkRateLimit = useCallback(async (
    identifier: string,
    limitType: 'AUTH_ATTEMPTS' | 'API_REQUESTS_PER_MINUTE' | 'FILE_UPLOADS_PER_HOUR' | 'PASSWORD_RESET_PER_DAY',
    windowMinutes?: number
  ) => {
    try {
      const result = await productionSecurity.rateLimiter.checkLimit(
        identifier,
        limitType,
        windowMinutes
      );
      
      if (!result.allowed) {
        await logSecurityEvent(
          'suspicious_activity',
          'high',
          `Rate limit exceeded for ${limitType}`,
          { identifier, limitType, remaining: result.remaining }
        );
      }
      
      return result;
    } catch (error) {
      console.error('Rate limit check failed:', error);
      return { allowed: true, remaining: 0, resetTime: Date.now() };
    }
  }, [logSecurityEvent]);

  const performSecurityScan = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Record security scan metric
      await productionSecurity.metrics.recordMetric('security_scan', 1, {
        scanType: 'manual',
        triggeredBy: user?.id,
      });
      
      // Refresh security status
      await loadSecurityStatus();
      
      await logSecurityEvent(
        'system_error', // Using system_error as closest match for system scan
        'low',
        'Manual security scan performed',
        { scanTime: new Date().toISOString() }
      );
    } catch (error) {
      console.error('Security scan failed:', error);
      await logSecurityEvent(
        'system_error',
        'medium',
        'Security scan failed',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, loadSecurityStatus, logSecurityEvent]);

  useEffect(() => {
    loadSecurityStatus();
    
    // Refresh security status every 5 minutes
    const interval = setInterval(loadSecurityStatus, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [loadSecurityStatus]);

  return {
    status,
    isLoading,
    loadSecurityStatus,
    logSecurityEvent,
    validateInput,
    checkRateLimit,
    performSecurityScan,
    config: productionSecurity.config,
    headers: productionSecurity.headers,
  };
}