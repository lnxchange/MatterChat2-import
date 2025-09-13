// Navigation types for consistent routing and type safety
export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresAuth?: boolean;
  external?: boolean;
}

export interface RouteConfig {
  path: string;
  element: React.ComponentType;
  protected?: boolean;
  exact?: boolean;
}

// Centralized route definitions to prevent 404s and maintain consistency
export const ROUTES = {
  // Public routes
  HOME: '/',
  AUTH: '/auth',
  RESET_PASSWORD: '/reset-password',
  PUBLIC_PROFILE: '/profile/:profileId',
  TERMS: '/legal/terms',
  PRIVACY: '/legal/privacy',

  // Protected main routes
  DASHBOARD: '/dashboard',
  DASHBOARD_INVITATIONS: '/dashboard-invitations',
  DASHBOARD_ENTERPRISE: '/dashboard-enterprise',
  
  // Jobs
  JOBS: '/jobs',
  JOB_DETAILS: '/jobs/:jobId',
  JOB_POST: '/post-job',
  JOB_RESPONSE: '/jobs/:jobId/response',
  JOB_RESPONSES: '/jobs/:jobId/responses',
  JOB_NEGOTIATION: '/jobs/:jobId/negotiation/:responseId',
  JOB_POSTER_NEGOTIATION: '/jobs/:jobId/poster-negotiation/:responseId',

  // Matters
  MATTERS: '/matters',
  MATTER_DETAILS: '/matters/:matterId',
  MATTER_DOCUMENTS: '/matters/:matterId/documents',
  MATTER_ADD_MEMBER: '/matters/:matterId/add-member',

  // Other features
  MESSAGES: '/messages',
  MEMBERS: '/members',
  EMAILS: '/emails',
  PROFILE: '/profile',
  ACCOUNT_SETTINGS: '/account-settings',
  SECURITY_SETTINGS: '/security-settings',

  // Admin
  ADMIN: '/admin',
  ADMIN_LEGAL: '/admin/legal-documents',
} as const;
