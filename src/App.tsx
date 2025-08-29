
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedLayout } from "@/components/ProtectedLayout";
// import Navigation from "@/components/Navigation"; // Commented out - replaced with AppShell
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
          <Routes>
            {/* Public routes (no AppShell) */}
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            
            {/* Protected routes (wrapped in AppShell) */}
            <Route path="/dashboard" element={<ProtectedLayout><Dashboard /></ProtectedLayout>} />
            <Route path="/dashboard-enterprise" element={<ProtectedLayout><DashboardEnterprise /></ProtectedLayout>} />
            <Route path="/dashboard-invitations" element={<ProtectedLayout><DashboardInvitations /></ProtectedLayout>} />
            <Route path="/jobs" element={<ProtectedLayout><Jobs /></ProtectedLayout>} />
            <Route path="/post-job" element={<ProtectedLayout><PostJob /></ProtectedLayout>} />
            <Route path="/jobs/:jobId" element={<ProtectedLayout><JobDetails /></ProtectedLayout>} />
            <Route path="/jobs/:jobId/responses" element={<ProtectedLayout><JobResponses /></ProtectedLayout>} />
            <Route path="/jobs/:jobId/response" element={<ProtectedLayout><JobResponse /></ProtectedLayout>} />
            <Route path="/jobs/:jobId/negotiation/:responseId" element={<ProtectedLayout><JobNegotiation /></ProtectedLayout>} />
            <Route path="/jobs/:jobId/poster-negotiation/:responseId" element={<ProtectedLayout><JobPosterNegotiation /></ProtectedLayout>} />
            <Route path="/matters" element={<ProtectedLayout><Matters /></ProtectedLayout>} />
            <Route path="/matters/:matterId" element={<ProtectedLayout><MatterDetails /></ProtectedLayout>} />
            <Route path="/matters/:matterId/documents" element={<ProtectedLayout><MatterDocuments /></ProtectedLayout>} />
            <Route path="/matters/:matterId/add-team-member" element={<ProtectedLayout><MatterAddTeamMember /></ProtectedLayout>} />
            <Route path="/members" element={<ProtectedLayout><Members /></ProtectedLayout>} />
            <Route path="/members/:id" element={<ProtectedLayout><MemberProfile /></ProtectedLayout>} />
            <Route path="/messages" element={<ProtectedLayout><Messages /></ProtectedLayout>} />
            <Route path="/emails" element={<ProtectedLayout><Emails /></ProtectedLayout>} />
            <Route path="/profile" element={<ProtectedLayout><Profile /></ProtectedLayout>} />
            <Route path="/account-settings" element={<ProtectedLayout><AccountSettings /></ProtectedLayout>} />
            <Route path="/security-settings" element={<ProtectedLayout><SecuritySettings /></ProtectedLayout>} />
            <Route path="/admin" element={<ProtectedLayout><AdminDashboard /></ProtectedLayout>} />
            <Route path="/admin/legal-documents" element={<ProtectedLayout><AdminLegalDocuments /></ProtectedLayout>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
