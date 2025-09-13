import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { MemoryRouter } from 'react-router-dom';
import { ProtectedLayout } from '@/components/ProtectedLayout';
import { AuthContext } from '@/contexts/auth-context';
import { vi, describe, it, expect } from 'vitest';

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

describe('ProtectedLayout', () => {
  it('should show loading state when loading', () => {
    render(
      <AuthContext.Provider value={{ ...mockAuthContext, loading: true }}>
        <MemoryRouter>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('should show reconnecting state during grace window', () => {
    render(
      <AuthContext.Provider value={{ ...mockAuthContext, isGraceWindow: true }}>
        <MemoryRouter>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Reconnecting...')).toBeInTheDocument();
  });

  it('should redirect to auth when no user', () => {
    const { container } = render(
      <AuthContext.Provider value={mockAuthContext}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    // Should not render protected content
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should render children when user is authenticated', () => {
    const authenticatedContext = {
      ...mockAuthContext,
      user: { id: '1', email: 'test@example.com' } as any,
      session: {} as any,
    };

    render(
      <AuthContext.Provider value={authenticatedContext}>
        <MemoryRouter>
          <ProtectedLayout>
            <div>Protected Content</div>
          </ProtectedLayout>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});