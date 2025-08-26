import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<AppShell><Index /></AppShell>} />
            <Route path="/auth" element={<AppShell><Auth /></AppShell>} />
            <Route path="/dashboard" element={<AppShell><Dashboard /></AppShell>} />
            {/* Enterprise preview route retains its own AppShell internally */}
            <Route path="/dashboard-enterprise" element={<DashboardEnterprise />} />
            <Route path="/jobs" element={<AppShell><Jobs /></AppShell>} />
            <Route path="/jobs/:jobId" element={<AppShell><JobDetails /></AppShell>} />
            <Route path="/post-job" element={<AppShell><PostJob /></AppShell>} />
            <Route path="/members" element={<AppShell><Members /></AppShell>} />
            <Route path="/messages" element={<AppShell><Messages /></AppShell>} />
            <Route path="/profile" element={<AppShell><Profile /></AppShell>} />
            <Route path="/members/:memberId" element={<AppShell><MemberProfile /></AppShell>} />
            <Route path="*" element={<AppShell><NotFound /></AppShell>} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
