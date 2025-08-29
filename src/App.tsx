
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import JobBoard from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import JobForm from "./pages/PostJob";
import Profile from "./pages/Profile";
import Matters from "./pages/Matters";
import MatterDetails from "./pages/MatterDetails";
import JobResponse from "./pages/JobResponse";
import JobNegotiation from "./pages/JobNegotiation";
import JobResponses from "./pages/JobResponses";
import PublicProfile from "./pages/MemberProfile";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/jobs" element={<JobBoard />} />
            <Route path="/jobs/:jobId" element={<JobDetails />} />
            <Route path="/jobs/:jobId/edit" element={<JobForm />} />
            <Route path="/jobs/:jobId/respond" element={<JobResponse />} />
            <Route path="/jobs/:jobId/negotiation/:responseId" element={<JobNegotiation />} />
            <Route path="/jobs/:jobId/responses" element={<JobResponses />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:profileId" element={<PublicProfile />} />
            <Route path="/matters" element={<Matters />} />
            <Route path="/matters/:matterId" element={<MatterDetails />} />
            <Route path="/jobs/new" element={<JobForm />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
