
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedLayout } from "./components/ProtectedLayout";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import JobForm from "./pages/PostJob";
import Profile from "./pages/Profile";
import Matters from "./pages/Matters";
import MatterDetails from "./pages/MatterDetails";
import JobResponse from "./pages/JobResponse";
import JobNegotiation from "./pages/JobNegotiation";
import JobResponses from "./pages/JobResponses";
import PublicProfile from "./pages/MemberProfile";
import Messages from "./pages/Messages";
import Members from "./pages/Members";
import AccountSettings from "./pages/AccountSettings";
import AdminDashboard from "./pages/AdminDashboard";
import AdminLegalDocuments from "./pages/AdminLegalDocuments";
import SecuritySettings from "./pages/SecuritySettings";
import MatterDocuments from "./pages/MatterDocuments";
import MatterAddTeamMember from "./pages/MatterAddTeamMember";
import Emails from "./pages/Emails";
import NotFound from "./pages/NotFound";
import Terms from "./pages/legal/Terms";
import Privacy from "./pages/legal/Privacy";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes - no AppShell wrapper */}
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/profile/:profileId" element={<PublicProfile />} />
            <Route path="/legal/terms" element={<Terms />} />
            <Route path="/legal/privacy" element={<Privacy />} />
            
            {/* Protected routes - wrapped with ProtectedLayout (AppShell) */}
            <Route path="/" element={<ProtectedLayout><Outlet /></ProtectedLayout>}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="jobs" element={<Jobs />} />
              <Route path="jobs/new" element={<JobForm />} />
              <Route path="post-job" element={<JobForm />} />
              <Route path="jobs/:jobId" element={<JobDetails />} />
              <Route path="jobs/:jobId/edit" element={<JobForm />} />
              <Route path="jobs/:jobId/respond" element={<JobResponse />} />
              <Route path="jobs/:jobId/response" element={<JobResponse />} />
              <Route path="jobs/:jobId/negotiation/:responseId" element={<JobNegotiation />} />
              <Route path="jobs/:jobId/responses" element={<JobResponses />} />
              <Route path="profile" element={<Profile />} />
              <Route path="matters" element={<Matters />} />
              <Route path="matters/:matterId" element={<MatterDetails />} />
              <Route path="matters/:matterId/documents" element={<MatterDocuments />} />
              <Route path="matters/:matterId/add-member" element={<MatterAddTeamMember />} />
              <Route path="messages" element={<Messages />} />
              <Route path="members" element={<Members />} />
              <Route path="emails" element={<Emails />} />
              <Route path="account-settings" element={<AccountSettings />} />
              <Route path="security-settings" element={<SecuritySettings />} />
              <Route path="admin" element={<AdminDashboard />} />
              <Route path="admin/legal-documents" element={<AdminLegalDocuments />} />
            </Route>
            
            {/* Catch-all for 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
