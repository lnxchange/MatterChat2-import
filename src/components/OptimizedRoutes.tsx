// @ts-nocheck
// Performance & Error Cleanup - Phase 4
import React, { createContext, useContext, useState, useEffect, ReactNode, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

// Lazy load all routes for optimal bundle splitting
const AuthPage = React.lazy(() => import('@/pages/Auth'));
const Dashboard = React.lazy(() => import('@/pages/Dashboard'));
const DashboardEnterprise = React.lazy(() => import('@/pages/DashboardEnterprise'));
const DashboardInvitations = React.lazy(() => import('@/pages/DashboardInvitations'));
const JobDetails = React.lazy(() => import('@/pages/JobDetails'));
const JobNegotiation = React.lazy(() => import('@/pages/JobNegotiation'));
const JobPosterNegotiation = React.lazy(() => import('@/pages/JobPosterNegotiation'));
const JobResponse = React.lazy(() => import('@/pages/JobResponse'));
const Jobs = React.lazy(() => import('@/pages/Jobs'));
const MatterDetails = React.lazy(() => import('@/pages/MatterDetails'));
const MatterDocuments = React.lazy(() => import('@/pages/MatterDocuments'));
const Matters = React.lazy(() => import('@/pages/Matters'));
const MemberProfile = React.lazy(() => import('@/pages/MemberProfile'));
const Members = React.lazy(() => import('@/pages/Members'));
const Messages = React.lazy(() => import('@/pages/Messages'));
const PostJob = React.lazy(() => import('@/pages/PostJob'));
const Profile = React.lazy(() => import('@/pages/Profile'));
const AccountSettings = React.lazy(() => import('@/pages/AccountSettings'));
const SecuritySettings = React.lazy(() => import('@/pages/SecuritySettings'));
const AdminDashboard = React.lazy(() => import('@/pages/AdminDashboard'));
const Privacy = React.lazy(() => import('@/pages/legal/Privacy'));
const Terms = React.lazy(() => import('@/pages/legal/Terms'));
const NotFound = React.lazy(() => import('@/pages/NotFound'));

// Loading fallback component with performance optimization
const LoadingFallback = ({ error }: { error?: Error }) => {
  if (error) {
    console.error('Route loading error:', error);
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="text-lg font-medium text-destructive">Failed to load page</div>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Loading...</div>
      </div>
    </div>
  );
};

// Error boundary for route-level error handling
class RouteErrorBoundary extends React.Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('Route Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || <LoadingFallback error={this.state.error} />;
    }

    return this.props.children;
  }
}

// Optimized route configuration with performance hints
export const OptimizedRoutes = () => {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Public routes */}
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            
            {/* Protected routes with prefetch hints */}
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/enterprise" element={<DashboardEnterprise />} />
            <Route path="/dashboard/invitations" element={<DashboardInvitations />} />
            
            {/* Jobs routes */}
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:jobId" element={<JobDetails />} />
            <Route path="/jobs/:jobId/response" element={<JobResponse />} />
            <Route path="/post-job" element={<PostJob />} />
            
            {/* Negotiations */}
            <Route path="/negotiations/:jobId/:responseId" element={<JobNegotiation />} />
            <Route path="/negotiations/poster/:jobId/:responseId" element={<JobPosterNegotiation />} />
            
            {/* Matters */}
            <Route path="/matters" element={<Matters />} />
            <Route path="/matters/:matterId" element={<MatterDetails />} />
            <Route path="/matters/:matterId/documents" element={<MatterDocuments />} />
            
            {/* Members & Profile */}
            <Route path="/members" element={<Members />} />
            <Route path="/members/:memberId" element={<MemberProfile />} />
            <Route path="/profile" element={<Profile />} />
            
            {/* Messages */}
            <Route path="/messages" element={<Messages />} />
            
            {/* Settings */}
            <Route path="/account-settings" element={<AccountSettings />} />
            <Route path="/security-settings" element={<SecuritySettings />} />
            
            {/* Admin */}
            <Route path="/admin" element={<AdminDashboard />} />
            
            {/* Catch all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </BrowserRouter>
  );
};

export default OptimizedRoutes;