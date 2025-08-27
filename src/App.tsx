
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import { AppShell } from "@/shared/ui/layout/AppShell";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import AccountSettings from "./pages/AccountSettings";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import PostJob from "./pages/PostJob";
import Members from "./pages/Members";
import Messages from "./pages/Messages";
import Profile from "./pages/Profile";
import MemberProfile from "./pages/MemberProfile";
import JobResponse from "./pages/JobResponse";
import JobResponses from "./pages/JobResponses";
import JobNegotiation from "./pages/JobNegotiation";
import JobPosterNegotiation from "./pages/JobPosterNegotiation";
import MatterDetails from "./pages/MatterDetails";
import Matters from "./pages/Matters";
import MatterAddTeamMember from "./pages/MatterAddTeamMember";
import SecuritySettings from "./pages/SecuritySettings";
import NotFound from "./pages/NotFound";
import RedirectToCorrectNegotiation from "./components/RedirectToCorrectNegotiation";
import AdminDashboard from "./pages/AdminDashboard";
import DashboardEnterprise from "./pages/DashboardEnterprise";

// New imports
import Terms from "./pages/legal/Terms";
import Privacy from "./pages/legal/Privacy";
import AdminLegalDocuments from "./pages/AdminLegalDocuments";
import LegalAcceptanceGate from "./components/legal/LegalAcceptanceGate";
import MatterDocuments from "./pages/MatterDocuments";

const queryClient = new QueryClient();

// Protected layout that wraps authenticated routes with AppShell
function ProtectedLayout() {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <div>Loading...</div>;
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

// Simple placeholder components for missing routes
function NotificationsPage() {
  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-4">Notifications</h1>
      <p className="text-muted-foreground">Your notifications will appear here.</p>
    </div>
  );
}

function PaymentsPage() {
  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-4">Payments</h1>
      <p className="text-muted-foreground">Your payment information will appear here.</p>
    </div>
  );
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          {/* Legal acceptance gate overlays the app for signed-in users if needed */}
          <LegalAcceptanceGate />
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/legal/terms" element={<Terms />} />
              <Route path="/legal/privacy" element={<Privacy />} />
              
              {/* Protected routes wrapped with AppShell */}
              <Route path="/" element={<ProtectedLayout />}>
                <Route path="account-settings" element={<AccountSettings />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="dashboard-enterprise" element={<DashboardEnterprise />} />
                <Route path="jobs" element={<Jobs />} />
                <Route path="jobs/:jobId" element={<JobDetails />} />
                <Route path="jobs/:jobId/respond" element={<JobResponse />} />
                <Route path="jobs/:jobId/responses" element={<JobResponses />} />
                <Route path="jobs/:jobId/respond/:responseId" element={<JobNegotiation />} />
                <Route path="jobs/:jobId/negotiate/:responseId" element={<JobPosterNegotiation />} />
                <Route path="post-job" element={<PostJob />} />
                <Route path="members" element={<Members />} />
                <Route path="members/:userId" element={<MemberProfile />} />
                <Route path="messages" element={<Messages />} />
                <Route path="profile" element={<Profile />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="matters" element={<Matters />} />
                <Route path="matters/:matterId" element={<MatterDetails />} />
                <Route path="matters/:matterId/documents" element={<MatterDocuments />} />
                <Route path="matters/:matterId/add-team-member" element={<MatterAddTeamMember />} />
                <Route path="security" element={<SecuritySettings />} />
                <Route path="admin" element={<AdminDashboard />} />
                <Route path="admin/legal" element={<AdminLegalDocuments />} />
              </Route>
              
              {/* Legacy redirect for old job-negotiation URLs */}
              <Route path="/job-negotiation/:jobId" element={<RedirectToCorrectNegotiation />} />
              
              {/* Catch-all route */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
