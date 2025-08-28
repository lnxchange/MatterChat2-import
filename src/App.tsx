
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { Navigation } from "@/components/Navigation";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import DashboardEnterprise from "./pages/DashboardEnterprise";
import DashboardInvitations from "./pages/DashboardInvitations";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import JobResponse from "./pages/JobResponse";
import JobResponses from "./pages/JobResponses";
import JobNegotiation from "./pages/JobNegotiation";
import JobPosterNegotiation from "./pages/JobPosterNegotiation";
import PostJob from "./pages/PostJob";
import Profile from "./pages/Profile";
import MemberProfile from "./pages/MemberProfile";
import Members from "./pages/Members";
import AccountSettings from "./pages/AccountSettings";
import SecuritySettings from "./pages/SecuritySettings";
import Messages from "./pages/Messages";
import Matters from "./pages/Matters";
import MatterDetails from "./pages/MatterDetails";
import MatterDocuments from "./pages/MatterDocuments";
import MatterAddTeamMember from "./pages/MatterAddTeamMember";
import Emails from "./pages/Emails";
import AdminDashboard from "./pages/AdminDashboard";
import AdminLegalDocuments from "./pages/AdminLegalDocuments";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/legal/Privacy";
import Terms from "./pages/legal/Terms";
import "./App.css";

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BrowserRouter>
          <AuthProvider>
            <div className="min-h-screen bg-background">
              <Navigation />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dashboard-enterprise" element={<DashboardEnterprise />} />
                <Route path="/dashboard-invitations" element={<DashboardInvitations />} />
                <Route path="/jobs" element={<Jobs />} />
                <Route path="/jobs/:id" element={<JobDetails />} />
                <Route path="/jobs/:id/response" element={<JobResponse />} />
                <Route path="/jobs/:id/responses" element={<JobResponses />} />
                <Route path="/jobs/:jobId/negotiation/:responseId" element={<JobNegotiation />} />
                <Route path="/jobs/:jobId/poster-negotiation/:responseId" element={<JobPosterNegotiation />} />
                <Route path="/post-job" element={<PostJob />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/members/:id" element={<MemberProfile />} />
                <Route path="/members" element={<Members />} />
                <Route path="/account-settings" element={<AccountSettings />} />
                <Route path="/security-settings" element={<SecuritySettings />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/matters" element={<Matters />} />
                <Route path="/matters/:id" element={<MatterDetails />} />
                <Route path="/matters/:id/documents" element={<MatterDocuments />} />
                <Route path="/matters/:id/add-team-member" element={<MatterAddTeamMember />} />
                <Route path="/emails" element={<Emails />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/legal-documents" element={<AdminLegalDocuments />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
