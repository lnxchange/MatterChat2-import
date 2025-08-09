
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DollarSign, Briefcase, Mail, MessageCircle, Users, Eye, TrendingUp, Plus, Search, Clock } from "lucide-react";
import Navigation from "@/components/Navigation";
import DashboardSearch from "@/components/dashboard/DashboardSearch";
import { Job } from "@/types/domains";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { DashboardSearchResult } from "@/types/dashboard-search.types";
import { JobInvitationsSection } from "@/components/dashboard/JobInvitationsSection";
import { ActiveNegotiationsSection } from "@/components/dashboard/ActiveNegotiationsSection";
import { MyJobPostingsSection } from "@/components/dashboard/MyJobPostingsSection";
import { PendingChangeRequestsWidget } from "@/components/dashboard/PendingChangeRequestsWidget";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
interface Matter {
  id: string;
  job_id: string;
  status: string;
  start_date: string;
  job: {
    id: string;
    job_title: string;
    job_description: string;
    payment_type?: string;
    hourly_rate?: number;
    fixed_budget?: number;
    posted_date: string;
    urgency_level: string;
  };
}

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [currentMatters, setCurrentMatters] = useState<Matter[]>([]);
  const [mattersLoading, setMattersLoading] = useState(true);
  const [dashboardStats, setDashboardStats] = useState({
    invitations: 0,
    negotiations: 0,
    jobPostings: 0,
    matters: 0
  });

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadCurrentMatters();
    loadDashboardStats();
  }, [user, navigate]);

  const handleSearchResultSelect = (result: DashboardSearchResult) => {
    if (result.navigateTo.startsWith('/dashboard?tab=')) {
      // Handle dashboard tab navigation
      const tab = result.navigateTo.split('tab=')[1];
      // You can add tab switching logic here if needed
    } else {
      // Navigate to external pages
      navigate(result.navigateTo);
    }
  };

  const loadDashboardStats = async () => {
    try {
      // Get user's profile ID
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user!.id)
        .single();

      if (profileError || !profile) return;

      // Get IDs of jobs posted by user (for poster-side negotiations)
      const { data: myJobs, error: myJobsError } = await supabase
        .from('jobs')
        .select('id')
        .eq('posted_by', user!.id);

      if (myJobsError) return;
      const myJobIds = (myJobs || []).map(j => j.id);

      // Get counts for each section
      const [invitationsResult, respondentNegosResult, jobPostingsResult, mattersResult, posterNegosResult] = await Promise.allSettled([
        supabase.from('job_distributions').select('id', { count: 'exact', head: true }).eq('member_id', profile.id),
        supabase.from('job_responses').select('id', { count: 'exact', head: true }).eq('lawyer_id', profile.id).in('status', ['submitted', 'under_review']).eq('is_active', true),
        supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('posted_by', user!.id),
        supabase.from('matters').select('id', { count: 'exact', head: true }).or(`instructing_lawyer_id.eq.${profile.id},responding_lawyer_id.eq.${profile.id}`),
        // poster-side negotiations (only if user has jobs)
        myJobIds.length > 0
          ? supabase.from('job_responses').select('id', { count: 'exact', head: true }).in('job_id', myJobIds).in('status', ['submitted', 'under_review']).eq('is_active', true)
          : Promise.resolve({ count: 0 } as any)
      ]);

      const invitations = invitationsResult.status === 'fulfilled' ? (invitationsResult.value as any).count || 0 : 0;
      const respondentNegos = respondentNegosResult.status === 'fulfilled' ? (respondentNegosResult.value as any).count || 0 : 0;
      const posterNegos = posterNegosResult.status === 'fulfilled' ? (posterNegosResult.value as any).count || 0 : 0;
      const jobPostings = jobPostingsResult.status === 'fulfilled' ? (jobPostingsResult.value as any).count || 0 : 0;
      const matters = mattersResult.status === 'fulfilled' ? (mattersResult.value as any).count || 0 : 0;

      setDashboardStats({
        invitations,
        negotiations: respondentNegos + posterNegos,
        jobPostings,
        matters
      });
    } catch (error) {
      console.error('Error loading dashboard stats:', error);
    }
  };

  const loadCurrentMatters = async () => {
    try {
      setMattersLoading(true);
      
      // Get current user's profile ID
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user!.id)
        .single();

      if (profileError) {
        console.error('Error getting profile:', profileError);
        return;
      }

        // Fetch matters where user is either instructing or responding lawyer
        const { data: matters, error: mattersError } = await supabase
          .from("matters")
          .select(`
            id,
            job_id,
            status,
            start_date,
            jobs!matters_job_id_fkey (
              id,
              job_title,
              job_description,
              payment_type,
              hourly_rate,
              fixed_budget,
              posted_date,
              urgency_level
            )
          `)
          .or(`instructing_lawyer_id.eq.${profile.id},responding_lawyer_id.eq.${profile.id}`)
          .eq("status", "active")
          .order("start_date", { ascending: false })
          .limit(5);

      if (mattersError) {
        console.error('Error loading matters:', mattersError);
        toast({
          title: "Error",
          description: "Failed to load current matters.",
          variant: "destructive"
        });
        return;
      }

      // Transform the data to match our interface
      const transformedMatters = matters?.map(matter => ({
        id: matter.id,
        job_id: matter.job_id,
        status: matter.status,
        start_date: matter.start_date,
        job: matter.jobs
      })) || [];

      setCurrentMatters(transformedMatters);
    } catch (error) {
      console.error('Error loading current matters:', error);
      toast({
        title: "Error",
        description: "Failed to load current matters.",
        variant: "destructive"
      });
    } finally {
      setMattersLoading(false);
    }
  };
  const refreshToken = useRealtimeSync(user?.id, loadDashboardStats);

  if (!user) return null;
  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Header with Stats Overview */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <div className="flex items-center gap-3">
              <DashboardSearch onResultSelect={handleSearchResultSelect} />
              <Button size="sm" variant="outline" onClick={() => navigate('/post-job')}>
                <Plus className="h-4 w-4 mr-1" />
                Post Job
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigate('/jobs')}>
                <Search className="h-4 w-4 mr-1" />
                Browse Jobs
              </Button>
            </div>
          </div>
          
          {/* Quick Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Card className="p-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-destructive" />
                <div>
                  <p className="text-xs text-muted-foreground">Invitations</p>
                  <p className="text-lg font-semibold">{dashboardStats.invitations}</p>
                </div>
              </div>
            </Card>
            
            <Card className="p-3">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-orange-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Negotiations</p>
                  <p className="text-lg font-semibold">{dashboardStats.negotiations}</p>
                </div>
              </div>
            </Card>
            
            <Card className="p-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-green-500" />
                <div>
                  <p className="text-xs text-muted-foreground">My Postings</p>
                  <p className="text-lg font-semibold">{dashboardStats.jobPostings}</p>
                </div>
              </div>
            </Card>
            
            <Card className="p-3">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-blue-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Active Matters</p>
                  <p className="text-lg font-semibold">{dashboardStats.matters}</p>
                </div>
              </div>
            </Card>
          </div>
        </div>


        {/* Tabbed Interface */}
        <Tabs defaultValue="invitations" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="invitations" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Invitations
              {dashboardStats.invitations > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0.5 text-xs">
                  {dashboardStats.invitations}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="negotiations" className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Negotiations
              {dashboardStats.negotiations > 0 && (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0.5 text-xs">
                  {dashboardStats.negotiations}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="postings" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              My Postings
            </TabsTrigger>
            <TabsTrigger value="matters" className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Matters
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invitations" className="space-y-4">
            <JobInvitationsSection refreshToken={refreshToken} />
          </TabsContent>

          <TabsContent value="negotiations" className="space-y-4">
            <ActiveNegotiationsSection refreshToken={refreshToken} />
          </TabsContent>

          <TabsContent value="postings" className="space-y-4">
            <MyJobPostingsSection />
          </TabsContent>

          <TabsContent value="matters" className="space-y-4">
            {mattersLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Loading current matters...</p>
              </div>
            ) : currentMatters.length === 0 ? (
              <Card>
                <CardContent className="text-center py-8">
                  <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No active matters at the moment.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {currentMatters.map((matter) => (
                  <Card 
                    key={matter.id} 
                    className="cursor-pointer hover:shadow-md transition-all duration-200 border-l-4 border-l-blue-500" 
                    onClick={() => navigate(`/matters/${matter.id}`)}
                  >
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-medium text-sm">{matter.job.job_title}</h3>
                        <Badge variant="default" className="text-xs">
                          Active
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                        {matter.job.job_description}
                      </p>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Started: {new Date(matter.start_date).toLocaleDateString()}
                        </span>
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3" />
                          <span>
                            {matter.job.payment_type === 'hourly' && matter.job.hourly_rate 
                              ? `$${matter.job.hourly_rate}/hr`
                              : matter.job.payment_type === 'fixed_price' && matter.job.fixed_budget 
                              ? `$${matter.job.fixed_budget.toLocaleString()}`
                              : 'Open'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            {/* Pending change requests (shown only when present) */}
            <PendingChangeRequestsWidget hideWhenEmpty />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Dashboard;
