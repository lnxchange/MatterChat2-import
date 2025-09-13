// Centralized route configuration to prevent 404s and maintain consistency
import React from 'react';

// Import all page components
const Dashboard = React.lazy(() => import('@/pages/Dashboard'));
const DashboardInvitations = React.lazy(() => import('@/pages/DashboardInvitations'));
const DashboardEnterprise = React.lazy(() => import('@/pages/DashboardEnterprise'));
const Jobs = React.lazy(() => import('@/pages/Jobs'));
const JobDetails = React.lazy(() => import('@/pages/JobDetails'));
const JobForm = React.lazy(() => import('@/pages/PostJob'));
const JobResponse = React.lazy(() => import('@/pages/JobResponse'));
const JobResponses = React.lazy(() => import('@/pages/JobResponses'));
const JobNegotiation = React.lazy(() => import('@/pages/JobNegotiation'));
const JobPosterNegotiation = React.lazy(() => import('@/pages/JobPosterNegotiation'));
const Profile = React.lazy(() => import('@/pages/Profile'));
const Matters = React.lazy(() => import('@/pages/Matters'));
const MatterDetails = React.lazy(() => import('@/pages/MatterDetails'));
const MatterDocuments = React.lazy(() => import('@/pages/MatterDocuments'));
const MatterAddTeamMember = React.lazy(() => import('@/pages/MatterAddTeamMember'));
const Messages = React.lazy(() => import('@/pages/Messages'));
const Members = React.lazy(() => import('@/pages/Members'));
const Emails = React.lazy(() => import('@/pages/Emails'));
const AccountSettings = React.lazy(() => import('@/pages/AccountSettings'));
const SecuritySettings = React.lazy(() => import('@/pages/SecuritySettings'));
const AdminDashboard = React.lazy(() => import('@/pages/AdminDashboard'));
const AdminLegalDocuments = React.lazy(() => import('@/pages/AdminLegalDocuments'));

// Public routes
const Index = React.lazy(() => import('@/pages/Index'));
const Auth = React.lazy(() => import('@/pages/Auth'));
const ResetPassword = React.lazy(() => import('@/pages/ResetPassword'));
const PublicProfile = React.lazy(() => import('@/pages/MemberProfile'));
const Terms = React.lazy(() => import('@/pages/legal/Terms'));
const Privacy = React.lazy(() => import('@/pages/legal/Privacy'));

export interface RouteConfig {
  path: string;
  element: React.ComponentType;
  protected?: boolean;
}

// Public routes configuration
export const publicRoutes: RouteConfig[] = [
  { path: '/', element: Index },
  { path: '/auth', element: Auth },
  { path: '/reset-password', element: ResetPassword },
  { path: '/profile/:profileId', element: PublicProfile },
  { path: '/legal/terms', element: Terms },
  { path: '/legal/privacy', element: Privacy },
];

// Protected routes configuration
export const protectedRoutes: RouteConfig[] = [
  { path: 'dashboard', element: Dashboard, protected: true },
  { path: 'dashboard-invitations', element: DashboardInvitations, protected: true },
  { path: 'dashboard-enterprise', element: DashboardEnterprise, protected: true },
  
  // Jobs
  { path: 'jobs', element: Jobs, protected: true },
  { path: 'jobs/new', element: JobForm, protected: true },
  { path: 'post-job', element: JobForm, protected: true },
  { path: 'jobs/:jobId', element: JobDetails, protected: true },
  { path: 'jobs/:jobId/edit', element: JobForm, protected: true },
  { path: 'jobs/:jobId/respond', element: JobResponse, protected: true },
  { path: 'jobs/:jobId/response', element: JobResponse, protected: true },
  { path: 'jobs/:jobId/negotiation/:responseId', element: JobNegotiation, protected: true },
  { path: 'jobs/:jobId/poster-negotiation/:responseId', element: JobPosterNegotiation, protected: true },
  { path: 'jobs/:jobId/responses', element: JobResponses, protected: true },
  
  // Matters
  { path: 'matters', element: Matters, protected: true },
  { path: 'matters/:matterId', element: MatterDetails, protected: true },
  { path: 'matters/:matterId/documents', element: MatterDocuments, protected: true },
  { path: 'matters/:matterId/add-member', element: MatterAddTeamMember, protected: true },
  
  // Other features
  { path: 'profile', element: Profile, protected: true },
  { path: 'messages', element: Messages, protected: true },
  { path: 'members', element: Members, protected: true },
  { path: 'emails', element: Emails, protected: true },
  { path: 'account-settings', element: AccountSettings, protected: true },
  { path: 'security-settings', element: SecuritySettings, protected: true },
  
  // Admin
  { path: 'admin', element: AdminDashboard, protected: true },
  { path: 'admin/legal-documents', element: AdminLegalDocuments, protected: true },
];

// Route paths as constants to prevent typos
export const ROUTE_PATHS = {
  HOME: '/',
  AUTH: '/auth',
  RESET_PASSWORD: '/reset-password',
  
  DASHBOARD: '/dashboard',
  DASHBOARD_INVITATIONS: '/dashboard-invitations',
  DASHBOARD_ENTERPRISE: '/dashboard-enterprise',
  
  JOBS: '/jobs',
  JOB_DETAILS: (jobId: string) => `/jobs/${jobId}`,
  JOB_POST: '/post-job',
  JOB_RESPONSE: (jobId: string) => `/jobs/${jobId}/response`,
  JOB_RESPONSES: (jobId: string) => `/jobs/${jobId}/responses`,
  JOB_NEGOTIATION: (jobId: string, responseId: string) => `/jobs/${jobId}/negotiation/${responseId}`,
  JOB_POSTER_NEGOTIATION: (jobId: string, responseId: string) => `/jobs/${jobId}/poster-negotiation/${responseId}`,
  
  MATTERS: '/matters',
  MATTER_DETAILS: (matterId: string) => `/matters/${matterId}`,
  MATTER_DOCUMENTS: (matterId: string) => `/matters/${matterId}/documents`,
  MATTER_ADD_MEMBER: (matterId: string) => `/matters/${matterId}/add-member`,
  
  MESSAGES: '/messages',
  MEMBERS: '/members',
  EMAILS: '/emails',
  PROFILE: '/profile',
  ACCOUNT_SETTINGS: '/account-settings',
  SECURITY_SETTINGS: '/security-settings',
  
  ADMIN: '/admin',
  ADMIN_LEGAL: '/admin/legal-documents',
} as const;
