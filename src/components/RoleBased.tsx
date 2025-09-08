import React from 'react';
import { useRole } from '@/hooks/useRole';
import { UserRole } from '@/hooks/useRole';

export function withRole<T extends object>(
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
