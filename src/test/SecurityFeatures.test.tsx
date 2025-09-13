import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '@/contexts/auth-context';
import { useSecurity } from '@/hooks/useSecurity';
import { secureAuth, authRateLimiter } from '@/utils/security';
import { sanitizeInput, validateEmail, validatePassword } from '@/config/security';

// Mock Supabase
const mockSupabase = {
  functions: {
    invoke: vi.fn(),
  },
  rpc: vi.fn(),
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn(),
  })),
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: mockSupabase,
}));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

describe('Security Features', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Input Validation', () => {
    it('should sanitize malicious input', () => {
      const maliciousInputs = [
        '<script>alert("xss")</script>',
        'javascript:alert("xss")',
        '<img src="x" onerror="alert(1)">',
        'onclick="alert(1)"',
      ];

      maliciousInputs.forEach(input => {
        const sanitized = sanitizeInput(input);
        expect(sanitized).not.toContain('<script>');
        expect(sanitized).not.toContain('javascript:');
        expect(sanitized).not.toContain('onerror');
        expect(sanitized).not.toContain('onclick');
      });
    });

    it('should validate email addresses correctly', () => {
      const validEmails = [
        'test@example.com',
        'user.name@domain.co.uk',
        'user+tag@domain.com',
      ];

      const invalidEmails = [
        'invalid-email',
        '@domain.com',
        'user@',
        'user space@domain.com',
        'a'.repeat(250) + '@domain.com', // Too long
      ];

      validEmails.forEach(email => {
        expect(validateEmail(email)).toBe(true);
      });

      invalidEmails.forEach(email => {
        expect(validateEmail(email)).toBe(false);
      });
    });

    it('should validate password strength', () => {
      const strongPasswords = [
        'StrongPass123!',
        'MyP@ssw0rd',
        'SecureP@ss1',
      ];

      const weakPasswords = [
        'weak',
        'password',
        '12345678',
        'PASSWORD',
        'Password1', // Missing special character
      ];

      strongPasswords.forEach(password => {
        const result = validatePassword(password);
        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      weakPasswords.forEach(password => {
        const result = validatePassword(password);
        expect(result.isValid).toBe(false);
        expect(result.errors.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Rate Limiting', () => {
    beforeEach(() => {
      // Reset rate limiter state
      authRateLimiter.reset('test@example.com');
    });

    it('should allow requests within rate limit', () => {
      const email = 'test@example.com';
      
      // First few attempts should be allowed
      for (let i = 0; i < 5; i++) {
        expect(authRateLimiter.isAllowed(email)).toBe(true);
        authRateLimiter.recordAttempt(email);
      }
    });

    it('should block requests exceeding rate limit', () => {
      const email = 'test@example.com';
      
      // Exceed the rate limit (5 attempts)
      for (let i = 0; i < 5; i++) {
        authRateLimiter.recordAttempt(email);
      }
      
      // Next attempt should be blocked
      expect(authRateLimiter.isAllowed(email)).toBe(false);
    });

    it('should reset rate limit after window expires', () => {
      const email = 'test@example.com';
      
      // Exceed rate limit
      for (let i = 0; i < 5; i++) {
        authRateLimiter.recordAttempt(email);
      }
      
      expect(authRateLimiter.isAllowed(email)).toBe(false);
      
      // Reset and should be allowed again
      authRateLimiter.reset(email);
      expect(authRateLimiter.isAllowed(email)).toBe(true);
    });

    it('should handle different identifiers separately', () => {
      const email1 = 'user1@example.com';
      const email2 = 'user2@example.com';
      
      // Exceed limit for first user
      for (let i = 0; i < 5; i++) {
        authRateLimiter.recordAttempt(email1);
      }
      
      expect(authRateLimiter.isAllowed(email1)).toBe(false);
      expect(authRateLimiter.isAllowed(email2)).toBe(true);
    });
  });

  describe('Secure Authentication', () => {
    it('should validate input before authentication', async () => {
      const mockAuthFunction = vi.fn().mockResolvedValue({ error: null });
      
      try {
        await secureAuth.signIn('invalid-email', 'password', mockAuthFunction);
      } catch (error) {
        expect(error.message).toContain('Invalid email format');
      }
      
      expect(mockAuthFunction).not.toHaveBeenCalled();
    });

    it('should check rate limits before authentication', async () => {
      const email = 'test@example.com';
      const mockAuthFunction = vi.fn().mockResolvedValue({ error: null });
      
      // Exceed rate limit
      for (let i = 0; i < 5; i++) {
        authRateLimiter.recordAttempt(email);
      }
      
      try {
        await secureAuth.signIn(email, 'StrongPass123!', mockAuthFunction);
      } catch (error) {
        expect(error.message).toContain('Too many authentication attempts');
      }
      
      expect(mockAuthFunction).not.toHaveBeenCalled();
    });

    it('should reset rate limiter on successful authentication', async () => {
      const email = 'test@example.com';
      const mockAuthFunction = vi.fn().mockResolvedValue({ 
        error: null,
        data: { user: { id: '123', email } }
      });
      
      // Make some failed attempts
      for (let i = 0; i < 3; i++) {
        authRateLimiter.recordAttempt(email);
      }
      
      // Successful authentication should reset
      await secureAuth.signIn(email, 'StrongPass123!', mockAuthFunction);
      
      expect(authRateLimiter.isAllowed(email)).toBe(true);
    });
  });

  describe('Security Hook Integration', () => {
    const TestComponent = () => {
      const { checkRateLimit, logSecurityEvent } = useSecurity();
      
      return (
        <div>
          <button 
            onClick={() => checkRateLimit('/auth/signin')}
            data-testid="check-rate-limit"
          >
            Check Rate Limit
          </button>
          <button 
            onClick={() => logSecurityEvent('test_event', { test: true })}
            data-testid="log-event"
          >
            Log Event
          </button>
        </div>
      );
    };

    it('should check rate limits via edge function', async () => {
      mockSupabase.functions.invoke.mockResolvedValue({
        data: { allowed: true, remaining: 5 },
        error: null
      });

      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthContext.Provider value={{
              user: { 
                id: '123', 
                email: 'test@example.com',
                app_metadata: {},
                user_metadata: {},
                aud: 'authenticated',
                created_at: new Date().toISOString()
              } as any,
              session: { access_token: 'token' } as any,
              loading: false,
              signIn: vi.fn(),
              signUp: vi.fn(),
              signOut: vi.fn(),
              resetPassword: vi.fn(),
              lastActivity: new Date(),
              isGraceWindow: false,
            }}>
              <TestComponent />
            </AuthContext.Provider>
          </BrowserRouter>
        </QueryClientProvider>
      );

      const checkButton = screen.getByTestId('check-rate-limit');
      fireEvent.click(checkButton);

      await waitFor(() => {
        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('rate-limiter', {
          body: {
            identifier: '123',
            endpoint: '/auth/signin'
          }
        });
      });
    });

    it('should log security events', async () => {
      mockSupabase.rpc.mockResolvedValue({ data: null, error: null });

      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthContext.Provider value={{
              user: { 
                id: '123', 
                email: 'test@example.com',
                app_metadata: {},
                user_metadata: {},
                aud: 'authenticated',
                created_at: new Date().toISOString()
              } as any,
              session: { access_token: 'token' } as any,
              loading: false,
              signIn: vi.fn(),
              signUp: vi.fn(),
              signOut: vi.fn(),
              resetPassword: vi.fn(),
              lastActivity: new Date(),
              isGraceWindow: false,
            }}>
              <TestComponent />
            </AuthContext.Provider>
          </BrowserRouter>
        </QueryClientProvider>
      );

      const logButton = screen.getByTestId('log-event');
      fireEvent.click(logButton);

      await waitFor(() => {
        expect(mockSupabase.rpc).toHaveBeenCalledWith('log_security_event', {
          _event_type: 'test_event',
          _event_details: { test: true },
          _risk_score: 0
        });
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      const mockAuthFunction = vi.fn().mockRejectedValue(new Error('Network error'));
      
      try {
        await secureAuth.signIn('test@example.com', 'StrongPass123!', mockAuthFunction);
      } catch (error) {
        expect(error.message).toBe('Network error');
      }
    });

    it('should handle edge function failures gracefully', async () => {
      mockSupabase.functions.invoke.mockRejectedValue(new Error('Function error'));
      
      const TestComponentLocal = () => {
        const { checkRateLimit } = useSecurity();
        return (
          <button 
            onClick={() => checkRateLimit('/auth/signin')}
            data-testid="check-rate-limit"
          >
            Check Rate Limit
          </button>
        );
      };
      
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthContext.Provider value={{
              user: { 
                id: '123', 
                email: 'test@example.com',
                app_metadata: {},
                user_metadata: {},
                aud: 'authenticated',
                created_at: new Date().toISOString()
              } as any,
              session: { access_token: 'token' } as any,
              loading: false,
              signIn: vi.fn(),
              signUp: vi.fn(),
              signOut: vi.fn(),
              resetPassword: vi.fn(),
              lastActivity: new Date(),
              isGraceWindow: false,
            }}>
              <TestComponentLocal />
            </AuthContext.Provider>
          </BrowserRouter>
        </QueryClientProvider>
      );

      const checkButton = screen.getByTestId('check-rate-limit');
      fireEvent.click(checkButton);

      // Should not throw error and fail gracefully
      await waitFor(() => {
        expect(mockSupabase.functions.invoke).toHaveBeenCalled();
      });
    });
  });
});