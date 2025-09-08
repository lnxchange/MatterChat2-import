
import { useEffect, useState, useCallback } from "react";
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
import { FinancialOverview } from "@/components/dashboard/FinancialOverview";
import { WorkflowSummary } from "@/components/dashboard/WorkflowSummary";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName } from "@/utils/displayHelpers";

interface HasCount {
  count: number | null;
}

interface Matter {
  id: string;
  job_id: string;
  status: string;
  start_date: string;
  counterparty_profile?: {
    user_id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    profile_picture: string | null;
  };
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
    matters: 0,
    postingsAttention: 0,
    mattersAttention: 0
  });
  
  type TabKey = 'invitations' | 'negotiations' | 'postings' | 'matters';
  const [activeTab, setActiveTab] = useState<TabKey>('invitations');
  const tabLabels: Record<TabKey, string> = {
    invitations: 'Invitations',
    negotiations: 'Negotiations',
    postings: 'My Postings',
    matters: 'Matters',
  };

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

  const loadDashboardStats = useCallback(async () => {
    if (!user) return;
    try {
      // Get user's profile ID
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profileError || !profile) return;

      // Get IDs of jobs posted by user (for poster-side negotiations)
      const { data: myJobs, error: myJobsError } = await supabase
        .from('jobs')
        .select('id')
        .eq('posted_by', user.id);

      if (myJobsError) return;
      const myJobIds = (myJobs || []).map(j => j.id);

      // Get counts for each section
      const [invitationsResult, respondentNegosResult, jobPostingsResult, mattersResult, posterNegosResult, changeReqsResult, milestonesDueResult] = await Promise.allSettled([
        supabase.from('job_distributions').select('id', { count: 'exact', head: true }).eq('member_id', profile.id),
        supabase.from('job_responses').select('id', { count: 'exact', head: true }).eq('lawyer_id', profile.id).in('status', ['submitted', 'under_review']).eq('is_active', true),
        supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('posted_by', user.id),
        supabase.from('matters').select('id', { count: 'exact', head: true }).or(`instructing_lawyer_id.eq.${user.id},responding_lawyer_id.eq.${user.id}`),
        // poster-side negotiations (only if user has jobs)
        myJobIds.length > 0
          ? supabase.from('job_responses').select('id', { count: 'exact', head: true }).in('job_id', myJobIds).in('status', ['submitted', 'under_review']).eq('is_active', true)
          : Promise.resolve({ count: 0 }),
        // attention counts
        supabase.from('matter_change_requests').select('id', { count: 'exact', head: true }).eq('status', 'proposed'),
        supabase.from('matter_milestones').select('id', { count: 'exact', head: true }).in('status', ['pending','in_progress']).lte('due_date', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
      ]);

      const invitations = invitationsResult.status === 'fulfilled' ? (invitationsResult.value as HasCount).count || 0 : 0;
      const respondentNegos = respondentNegosResult.status === 'fulfilled' ? (respondentNegosResult.value as HasCount).count || 0 : 0;
      const posterNegos = posterNegosResult.status === 'fulfilled' ? (posterNegosResult.value as HasCount).count || 0 : 0;
      const jobPostings = jobPostingsResult.status === 'fulfilled' ? (jobPostingsResult.value as HasCount).count || 0 : 0;
      const matters = mattersResult.status === 'fulfilled' ? (mattersResult.value as HasCount).count || 0 : 0;
      const changeReqs = changeReqsResult.status === 'fulfilled' ? (changeReqsResult.value as HasCount).count || 0 : 0;
      const milestonesDue = milestonesDueResult.status === 'fulfilled' ? (milestonesDueResult.value as HasCount).count || 0 : 0;

      setDashboardStats({
        invitations,
        negotiations: respondentNegos + posterNegos,
        jobPostings,
        matters,
        postingsAttention: posterNegos,
        mattersAttention: changeReqs + milestonesDue,
      });
    } catch (error) {
      console.error('Error loading dashboard stats:', error);
    }
  }, [user]);

  const loadCurrentMatters = useCallback(async () => {
    if (!user) return;
    try {
      setMattersLoading(true);
      
      // Get current user's profile ID
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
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
          .or(`instructing_lawyer_id.eq.${user.id},responding_lawyer_id.eq.${user.id}`)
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

      // Use the MatterQueries to get enriched data with counterparty profiles
      const { mattersRepo } = await import('@/lib/repos/mattersRepo');
      const enrichedMatters = await mattersRepo.listForUser(user.id);
      
      const transformedMatters = enrichedMatters?.map(matter => ({
        id: matter.id,
        job_id: matter.job_id,
        status: matter.status,
        start_date: matter.start_date,
        counterparty_profile: matter.counterparty_profile,
        job: matter.jobs ? {
          id: matter.jobs.id,
          job_title: matter.jobs.job_title,
          job_description: matter.jobs.job_description,
          payment_type: matter.jobs.payment_type,
          hourly_rate: matter.jobs.hourly_rate,
          fixed_budget: matter.jobs.fixed_budget,
          posted_date: matter.jobs.posted_date,
          urgency_level: matter.jobs.urgency_level
        } : {
          id: matter.job_id,
          job_title: 'Unknown Job',
          job_description: '',
          payment_type: 'hourly',
          hourly_rate: 0,
          fixed_budget: 0,
          posted_date: matter.start_date,
          urgency_level: 'medium'
        }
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
  }, [user, toast]);

  useEffect(() => {
    if (user) {
      loadCurrentMatters();
      loadDashboardStats();
    }
  }, [user, loadCurrentMatters, loadDashboardStats]);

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
              <Button size="sm" variant="outline" onClick={() => navigate('/dashboard-enterprise')}>
                Enterprise Dashboard
              </Button>
            </div>
          </div>
          
{/* Quick Stats removed in favor of tab badges */}
        </div>

        {/* Tabs at top, content below overview */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)} className="w-full">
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
              {dashboardStats.postingsAttention > 0 && (
                <Badge variant="outline" className="ml-1 px-1.5 py-0.5 text-xs">
                  {dashboardStats.postingsAttention}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="matters" className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Matters
              {dashboardStats.mattersAttention > 0 && (
                <Badge variant="outline" className="ml-1 px-1.5 py-0.5 text-xs">
                  {dashboardStats.mattersAttention}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Financial + Workflow Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-2 mb-6">
            <FinancialOverview />
            <WorkflowSummary />
          </div>

          {/* Context header */}
          <section className="mb-4" aria-live="polite">
            
            <h2 className="text-2xl md:text-3xl font-semibold text-center py-3 rounded-md bg-muted text-foreground tracking-tight mx-auto max-w-xl">{tabLabels[activeTab]}</h2>
          </section>
          {/* Tabbed Content */}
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
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {matter.counterparty_profile && (
                            <ProfileImage
                              src={matter.counterparty_profile.profile_picture}
                              alt={`${getDisplayName(matter.counterparty_profile)} profile picture`}
                              fallbackText={getDisplayName(matter.counterparty_profile)}
                              size="sm"
                              className="h-8 w-8 flex-shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="font-medium text-sm line-clamp-1">{matter.job.job_title}</h3>
                            {matter.counterparty_profile && (
                              <p className="text-xs text-muted-foreground">
                                With: {getDisplayName(matter.counterparty_profile)}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge variant="default" className="text-xs ml-2">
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
