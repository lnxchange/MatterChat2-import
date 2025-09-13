import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from '@/pages/Dashboard';
import { AuthContext } from '@/contexts/auth-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi, describe, it, expect } from 'vitest';

const mockAuthContext = {
  user: { id: '1', email: 'test@example.com' } as any,
  session: {} as any,
  loading: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn(),
  lastActivity: new Date(),
  isGraceWindow: false,
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

describe('Dashboard', () => {
  it('should render dashboard components', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={mockAuthContext}>
          <MemoryRouter>
            <Dashboard />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    );

    // Check for dashboard elements
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('should render without crashing when user is authenticated', () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={mockAuthContext}>
          <MemoryRouter>
            <Dashboard />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    );

    expect(container).toBeTruthy();
  });
});