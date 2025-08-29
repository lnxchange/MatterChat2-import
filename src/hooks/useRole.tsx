import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

export type UserRole = 'admin' | 'moderator' | 'user';

interface UseRoleReturn {
  userRole: UserRole | null;
  isLoading: boolean;
  hasRole: (role: UserRole) => boolean;
  hasAnyRole: (roles: UserRole[]) => boolean;
  isAdmin: boolean;
  isModerator: boolean;
  isUser: boolean;
  refreshRole: () => Promise<void>;
}

export function useRole(): UseRoleReturn {
  const { user } = useAuth();
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const checkUserRole = async () => {
    if (!user?.id) {
      setUserRole(null);
      setIsLoading(false);
      return;
    }

    try {
      // Use auth user ID directly for role checking
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .order('role')
        .limit(1)
        .maybeSingle();
      
      if (error) {
        console.error('Error checking user role:', error);
        setUserRole('user'); // Default to user role
      } else {
        setUserRole(data?.role || 'user');
      }
    } catch (error) {
      console.error('Error checking user role:', error);
      setUserRole('user'); // Default to user role
    } finally {
      setIsLoading(false);
    }
  };

  const hasRole = (role: UserRole): boolean => {
    if (!userRole) return false;
    
    // Admin has all permissions
    if (userRole === 'admin') return true;
    
    // Moderator has moderator and user permissions
    if (userRole === 'moderator') return role === 'moderator' || role === 'user';
    
    // User only has user permissions
    return userRole === role;
  };

  const hasAnyRole = (roles: UserRole[]): boolean => {
    return roles.some(role => hasRole(role));
  };

  useEffect(() => {
    checkUserRole();
  }, [user?.id]);

  return {
    userRole,
    isLoading,
    hasRole,
    hasAnyRole,
    isAdmin: userRole === 'admin',
    isModerator: userRole === 'moderator',
    isUser: userRole === 'user',
    refreshRole: checkUserRole
  };
}

// HOC for role-based access control
export function withRole<T extends {}>(
  Component: React.ComponentType<T>,
  allowedRoles: UserRole[]
) {
  return function WithRoleComponent(props: T) {
    const { hasAnyRole, isLoading } = useRole();

    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      );
    }

    if (!hasAnyRole(allowedRoles)) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <div className="text-2xl font-bold text-muted-foreground mb-2">
            Access Denied
          </div>
          <div className="text-muted-foreground">
            You don't have permission to access this page
          </div>
        </div>
      );
    }

    return <Component {...props} />;
  };
}

// Component for conditional rendering based on roles
interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  fallback?: React.ReactNode;
}

export function RoleGuard({ children, allowedRoles, fallback = null }: RoleGuardProps) {
  const { hasAnyRole, isLoading } = useRole();

  if (isLoading) {
    return (
      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
    );
  }

  if (!hasAnyRole(allowedRoles)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}