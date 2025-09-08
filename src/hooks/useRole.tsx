import React, { useState, useEffect, useCallback } from 'react';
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

  const checkUserRole = useCallback(async () => {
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
  }, [user?.id]);

  useEffect(() => {
    checkUserRole();
  }, [user?.id, checkUserRole]);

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

export function withRole<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  allowedRoles: UserRole[]
): React.FC<P> {
  const WithRoleWrapper = (props: P) => {
    const { hasAnyRole, isLoading, userRole } = useRole();

    if (isLoading) {
      // You can render a loading spinner here
      return <div>Loading...</div>;
    }

    if (!userRole || !hasAnyRole(allowedRoles)) {
      // Or a redirect, or a "not authorized" message
      return <div>Not Authorized</div>;
    }

    return <WrappedComponent {...props} />;
  };
  WithRoleWrapper.displayName = `WithRole(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;
  return WithRoleWrapper;
}