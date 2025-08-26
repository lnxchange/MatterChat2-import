
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ErrorBoundary from "@/components/ErrorBoundary";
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
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/account-settings" element={<AccountSettings />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard-enterprise" element={<DashboardEnterprise />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/jobs/:jobId" element={<JobDetails />} />
              <Route path="/jobs/:jobId/respond" element={<JobResponse />} />
              <Route path="/jobs/:jobId/responses" element={<JobResponses />} />
              <Route path="/jobs/:jobId/respond/:responseId" element={<JobNegotiation />} />
              <Route path="/jobs/:jobId/negotiate/:responseId" element={<JobPosterNegotiation />} />
              <Route path="/post-job" element={<PostJob />} />
              <Route path="/members" element={<Members />} />
              <Route path="/members/:userId" element={<MemberProfile />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/matters" element={<Matters />} />
              <Route path="/matters/:matterId" element={<MatterDetails />} />
              <Route path="/matters/:matterId/documents" element={<MatterDocuments />} />
              <Route path="/matters/:matterId/add-team-member" element={<MatterAddTeamMember />} />
              <Route path="/security" element={<SecuritySettings />} />
              <Route path="/admin" element={<AdminDashboard />} />
              {/* Admin legal management */}
              <Route path="/admin/legal" element={<AdminLegalDocuments />} />
              {/* Public legal pages */}
              <Route path="/legal/terms" element={<Terms />} />
              <Route path="/legal/privacy" element={<Privacy />} />
              {/* Legacy redirect for old job-negotiation URLs */}
              <Route path="/job-negotiation/:jobId" element={<RedirectToCorrectNegotiation />} />
              {/* Email review prototype route removed - now under Matters > Documents */}
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
