import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import JobBoard from "./pages/JobBoard";
import JobDetails from "./pages/JobDetails";
import JobForm from "./pages/JobForm";
import Profile from "./pages/Profile";
import Matters from "./pages/Matters";
import MatterDetails from "./pages/MatterDetails";
import JobResponse from "./pages/JobResponse";
import JobNegotiation from "./pages/JobNegotiation";
import JobResponses from "./pages/JobResponses";
import ClientManagement from "./pages/ClientManagement";
import ClientDetails from "./pages/ClientDetails";
import ClientForm from "./pages/ClientForm";
import TeamManagement from "./pages/TeamManagement";
import TeamDetails from "./pages/TeamDetails";
import TeamForm from "./pages/TeamForm";
import Billing from "./pages/Billing";
import Settings from "./pages/Settings";
import TaskDetails from "./pages/TaskDetails";
import TaskForm from "./pages/TaskForm";
import TaskManagement from "./pages/TaskManagement";
import ContractManagement from "./pages/ContractManagement";
import ContractDetails from "./pages/ContractDetails";
import ContractForm from "./pages/ContractForm";
import { Elements } from "@stripe/react-stripe-js";
import { stripePromise } from "./integrations/stripe/client";
import CheckoutForm from "./components/billing/CheckoutForm";
import Pricing from "./pages/Pricing";
import PublicProfile from "./pages/PublicProfile";
import Admin from "./pages/Admin";
import AdminJobs from "./pages/AdminJobs";
import AdminUsers from "./pages/AdminUsers";
import AdminClients from "./pages/AdminClients";
import AdminTeams from "./pages/AdminTeams";
import AdminSettings from "./pages/AdminSettings";
import AdminJobDetails from "./pages/AdminJobDetails";
import AdminUserDetails from "./pages/AdminUserDetails";
import AdminClientDetails from "./pages/AdminClientDetails";
import AdminTeamDetails from "./pages/AdminTeamDetails";
import AdminTaskDetails from "./pages/AdminTaskDetails";
import AdminContractDetails from "./pages/AdminContractDetails";
import TaskManagementForMatter from "./pages/TaskManagementForMatter";
import ContractManagementForMatter from "./pages/ContractManagementForMatter";
import JobManagementForMatter from "./pages/JobManagementForMatter";
import JobFormForMatter from "./pages/JobFormForMatter";
import ContractFormForMatter from "./pages/ContractFormForMatter";
import TaskFormForMatter from "./pages/TaskFormForMatter";
import JobResponsesForNegotiation from "./pages/JobResponsesForNegotiation";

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
            <Route path="/jobs/:jobId/negotiate/:responseId" element={<JobResponsesForNegotiation />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:profileId" element={<PublicProfile />} />
            <Route path="/matters" element={<Matters />} />
            <Route path="/matters/:matterId" element={<MatterDetails />} />
              <Route path="/matters/:matterId/jobs" element={<JobManagementForMatter />} />
              <Route path="/matters/:matterId/jobs/new" element={<JobFormForMatter />} />
              <Route path="/matters/:matterId/tasks" element={<TaskManagementForMatter />} />
              <Route path="/matters/:matterId/tasks/new" element={<TaskFormForMatter />} />
              <Route path="/matters/:matterId/contracts" element={<ContractManagementForMatter />} />
              <Route path="/matters/:matterId/contracts/new" element={<ContractFormForMatter />} />
            <Route path="/clients" element={<ClientManagement />} />
            <Route path="/clients/:clientId" element={<ClientDetails />} />
            <Route path="/clients/new" element={<ClientForm />} />
            <Route path="/teams" element={<TeamManagement />} />
            <Route path="/teams/:teamId" element={<TeamDetails />} />
            <Route path="/teams/new" element={<TeamForm />} />
            <Route path="/billing" element={<Billing />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/tasks/:taskId" element={<TaskDetails />} />
            <Route path="/tasks/:taskId/edit" element={<TaskForm />} />
            <Route path="/tasks" element={<TaskManagement />} />
            <Route path="/contracts/:contractId" element={<ContractDetails />} />
            <Route path="/contracts/:contractId/edit" element={<ContractForm />} />
            <Route path="/contracts" element={<ContractManagement />} />
            <Route path="/jobs/new" element={<JobForm />} />
              <Route path="/checkout" element={
                <Elements stripe={stripePromise}>
                  <CheckoutForm />
                </Elements>
              }/>
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/jobs" element={<AdminJobs />} />
            <Route path="/admin/jobs/:jobId" element={<AdminJobDetails />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/users/:userId" element={<AdminUserDetails />} />
            <Route path="/admin/clients" element={<AdminClients />} />
            <Route path="/admin/clients/:clientId" element={<AdminClientDetails />} />
            <Route path="/admin/teams" element={<AdminTeams />} />
              <Route path="/admin/teams/:teamId" element={<AdminTeamDetails />} />
            <Route path="/admin/tasks/:taskId" element={<AdminTaskDetails />} />
            <Route path="/admin/contracts/:contractId" element={<AdminContractDetails />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
