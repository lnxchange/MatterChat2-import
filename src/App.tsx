import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppShell } from "@/shared/ui/layout/AppShell";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import DashboardEnterprise from "./pages/DashboardEnterprise";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import PostJob from "./pages/PostJob";
import Members from "./pages/Members";
import Messages from "./pages/Messages";
import Profile from "./pages/Profile";
import MemberProfile from "./pages/MemberProfile";
import AccountSettings from "./pages/AccountSettings";
import NotFound from "./pages/NotFound";
import { useAuth } from "@/contexts/AuthContext";
import { JobResponse, JobResponses, JobNegotiation, JobPosterNegotiation } from "./pages/JobNegotiationsPlaceholder";
import { MattersPage, MatterDetailsPage } from "./pages/MattersPlaceholder";

const queryClient = new QueryClient();

function ProtectedLayout() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function NotificationsPage() {
  return (
    <div className="p-4">
      <h1 className="text-xl font-semibold mb-2">Notifications</h1>
      <p className="text-sm text-muted-foreground">This area will surface alerts, reviews, and system messages.</p>
    </div>
  );
}

function PaymentsPage() {
  return (
    <div className="p-4">
      <h1 className="text-xl font-semibold mb-2">Payments</h1>
      <p className="text-sm text-muted-foreground">Reconciliation and settlements will appear here (placeholder).</p>
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />

            {/* Protected routes with single AppShell */}
            <Route element={<ProtectedLayout />}> 
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard-enterprise" element={<DashboardEnterprise />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/jobs/:jobId" element={<JobDetails />} />
              <Route path="/jobs/:jobId/respond" element={<JobResponse />} />
              <Route path="/jobs/:jobId/responses" element={<JobResponses />} />
              <Route path="/jobs/:jobId/negotiate/:responseId" element={<JobNegotiation />} />
              <Route path="/jobs/:jobId/poster/negotiate/:responseId" element={<JobPosterNegotiation />} />
              <Route path="/post-job" element={<PostJob />} />
              <Route path="/members" element={<Members />} />
              <Route path="/members/:memberId" element={<MemberProfile />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<AccountSettings />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/matters" element={<MattersPage />} />
              <Route path="/matters/:matterId" element={<MatterDetailsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Fallback for anything else */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
