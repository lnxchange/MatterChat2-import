import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '@/contexts/auth-context';
import { ProtectedLayout } from '@/components/ProtectedLayout';

const mockAuthContext = {
  user: null,
  session: null,
  loading: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn(),
  lastActivity: null,
  isGraceWindow: false,
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

const TestWrapper = ({ 
  children, 
  authOverrides = {} 
}: { 
  children: React.ReactNode; 
  authOverrides?: Partial<typeof mockAuthContext>;
}) => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthContext.Provider value={{ ...mockAuthContext, ...authOverrides }}>
        {children}
      </AuthContext.Provider>
    </BrowserRouter>
  </QueryClientProvider>
);

describe('Session Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Session States', () => {
    it('should show loading state during authentication check', () => {
      render(
        <TestWrapper authOverrides={{ loading: true }}>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('should show reconnecting state during grace window', () => {
      render(
        <TestWrapper authOverrides={{ isGraceWindow: true }}>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      expect(screen.getByText('Reconnecting...')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('should redirect unauthenticated users to auth page', () => {
      const mockNavigate = vi.fn();
      vi.mock('react-router-dom', async () => {
        const actual = await vi.importActual('react-router-dom');
        return {
          ...actual,
          useNavigate: () => mockNavigate,
        };
      });

      render(
        <TestWrapper>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('should render protected content for authenticated users', () => {
      const authenticatedUser = {
        id: '123',
        email: 'test@example.com',
      };

      render(
        <TestWrapper 
          authOverrides={{ 
            user: authenticatedUser, 
            session: { access_token: 'token' } as any 
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });
  });

  describe('Session Timeout', () => {
    it('should handle session expiry after 2 hours of inactivity', async () => {
      const mockSignOut = vi.fn();
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000 - 1);

      render(
        <TestWrapper 
          authOverrides={{ 
            user: { id: '123', email: 'test@example.com' },
            session: { access_token: 'token' } as any,
            lastActivity: twoHoursAgo,
            signOut: mockSignOut
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      // Simulate activity check
      fireEvent.click(document.body);

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalled();
      });
    });

    it('should maintain session with recent activity', () => {
      const mockSignOut = vi.fn();
      const recentActivity = new Date(Date.now() - 30 * 60 * 1000); // 30 minutes ago

      render(
        <TestWrapper 
          authOverrides={{ 
            user: { id: '123', email: 'test@example.com' },
            session: { access_token: 'token' } as any,
            lastActivity: recentActivity,
            signOut: mockSignOut
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      // Simulate activity
      fireEvent.click(document.body);

      expect(mockSignOut).not.toHaveBeenCalled();
      expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });
  });

  describe('Activity Tracking', () => {
    it('should update activity on user interactions', async () => {
      const user = { id: '123', email: 'test@example.com' };
      let lastActivity = new Date();

      const mockUpdateActivity = vi.fn((newActivity) => {
        lastActivity = newActivity;
      });

      render(
        <TestWrapper 
          authOverrides={{ 
            user,
            session: { access_token: 'token' } as any,
            lastActivity
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      const initialActivity = lastActivity.getTime();

      // Simulate user activity
      vi.advanceTimersByTime(1000);
      fireEvent.click(document.body);
      fireEvent.keyDown(document.body, { key: 'a' });
      fireEvent.scroll(window);

      await waitFor(() => {
        // Activity should be updated
        expect(lastActivity.getTime()).toBeGreaterThan(initialActivity);
      });
    });

    it('should track different types of user activity', () => {
      const user = { id: '123', email: 'test@example.com' };
      const activityEvents = ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'];

      render(
        <TestWrapper 
          authOverrides={{ 
            user,
            session: { access_token: 'token' } as any,
            lastActivity: new Date()
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      // Test each activity type
      activityEvents.forEach(eventType => {
        fireEvent[eventType as keyof typeof fireEvent]?.(document.body);
      });

      // All events should be captured without errors
      expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });
  });

  describe('Grace Window Recovery', () => {
    it('should attempt session recovery during grace window', async () => {
      const mockGetSession = vi.fn().mockResolvedValue({
        data: { session: { access_token: 'recovered-token', user: { id: '123' } } },
        error: null
      });

      vi.mock('@/integrations/supabase/client', () => ({
        supabase: {
          auth: {
            getSession: mockGetSession,
            onAuthStateChange: vi.fn(() => ({
              data: { subscription: { unsubscribe: vi.fn() } }
            }))
          }
        }
      }));

      render(
        <TestWrapper authOverrides={{ isGraceWindow: true }}>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      expect(screen.getByText('Reconnecting...')).toBeInTheDocument();

      // Advance time to trigger recovery attempt
      vi.advanceTimersByTime(3000);

      await waitFor(() => {
        expect(mockGetSession).toHaveBeenCalled();
      });
    });

    it('should proceed with logout if recovery fails', async () => {
      const mockGetSession = vi.fn().mockResolvedValue({
        data: { session: null },
        error: null
      });

      const mockSignOut = vi.fn();

      render(
        <TestWrapper 
          authOverrides={{ 
            isGraceWindow: true,
            signOut: mockSignOut
          }}
        >
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </TestWrapper>
      );

      // Advance time beyond grace window
      vi.advanceTimersByTime(3000);

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalled();
      });
    });
  });
});