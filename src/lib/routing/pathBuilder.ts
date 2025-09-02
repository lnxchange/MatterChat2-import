/**
 * Centralized route building utilities
 * Provides type-safe route construction and parameter handling
 */

export const ROUTES = {
  HOME: '/',
  AUTH: '/auth',
  DASHBOARD: '/dashboard',
  DASHBOARD_INVITATIONS: '/dashboard/invitations',
  DASHBOARD_ENTERPRISE: '/dashboard/enterprise',
  
  // Jobs
  JOBS: '/jobs',
  JOB_DETAILS: '/jobs/:jobId',
  JOB_RESPONSES: '/jobs/:jobId/responses',
  JOB_RESPONSE: '/jobs/:jobId/responses/:responseId',
  JOB_NEGOTIATION: '/jobs/:jobId/negotiate/:responseId',
  JOB_POSTER_NEGOTIATION: '/jobs/:jobId/poster-negotiate/:responseId',
  POST_JOB: '/post-job',
  
  // Matters
  MATTERS: '/matters',
  MATTER_DETAILS: '/matters/:matterId',
  MATTER_DOCUMENTS: '/matters/:matterId/documents',
  MATTER_ADD_TEAM_MEMBER: '/matters/:matterId/add-member',
  
  // Members
  MEMBERS: '/members',
  MEMBER_PROFILE: '/members/:memberId',
  
  // Messages
  MESSAGES: '/messages',
  
  // Settings
  PROFILE: '/profile',
  ACCOUNT_SETTINGS: '/account-settings',
  SECURITY_SETTINGS: '/security-settings',
  
  // Admin
  ADMIN_DASHBOARD: '/admin',
  ADMIN_LEGAL_DOCUMENTS: '/admin/legal-documents',
  
  // Legal
  TERMS: '/legal/terms',
  PRIVACY: '/legal/privacy',
  
  // Emails
  EMAILS: '/emails'
} as const;

export type RouteParams = {
  jobId?: string;
  responseId?: string;
  matterId?: string;
  memberId?: string;
};

/**
 * Builds a route with parameters
 */
export function buildRoute(route: string, params: RouteParams = {}): string {
  let path = route;
  
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      path = path.replace(`:${key}`, value);
    }
  });
  
  return path;
}

/**
 * Job-related route builders
 */
export const jobRoutes = {
  details: (jobId: string) => buildRoute(ROUTES.JOB_DETAILS, { jobId }),
  responses: (jobId: string) => buildRoute(ROUTES.JOB_RESPONSES, { jobId }),
  response: (jobId: string, responseId: string) => 
    buildRoute(ROUTES.JOB_RESPONSE, { jobId, responseId }),
  negotiation: (jobId: string, responseId: string) => 
    buildRoute(ROUTES.JOB_NEGOTIATION, { jobId, responseId }),
  posterNegotiation: (jobId: string, responseId: string) => 
    buildRoute(ROUTES.JOB_POSTER_NEGOTIATION, { jobId, responseId })
};

/**
 * Matter-related route builders
 */
export const matterRoutes = {
  details: (matterId: string) => buildRoute(ROUTES.MATTER_DETAILS, { matterId }),
  documents: (matterId: string) => buildRoute(ROUTES.MATTER_DOCUMENTS, { matterId }),
  addTeamMember: (matterId: string) => buildRoute(ROUTES.MATTER_ADD_TEAM_MEMBER, { matterId })
};

/**
 * Member-related route builders
 */
export const memberRoutes = {
  profile: (memberId: string) => buildRoute(ROUTES.MEMBER_PROFILE, { memberId })
};

/**
 * Navigation utilities
 */
export function getJobIdFromPath(path: string): string | null {
  const match = path.match(/\/jobs\/([^\/]+)/);
  return match ? match[1] : null;
}

export function getResponseIdFromPath(path: string): string | null {
  const match = path.match(/\/responses\/([^\/]+)/);
  return match ? match[1] : null;
}

export function getMatterIdFromPath(path: string): string | null {
  const match = path.match(/\/matters\/([^\/]+)/);
  return match ? match[1] : null;
}

/**
 * Checks if a route requires authentication
 */
export function requiresAuth(path: string): boolean {
  const publicRoutes = [
    ROUTES.HOME,
    ROUTES.AUTH,
    ROUTES.TERMS,
    ROUTES.PRIVACY
  ];
  
  return !publicRoutes.some(route => path === route || path.startsWith(route));
}

/**
 * Checks if a route is an admin route
 */
export function isAdminRoute(path: string): boolean {
  return path.startsWith('/admin');
}