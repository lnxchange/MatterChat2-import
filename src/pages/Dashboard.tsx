import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Plus, FileText, Users, DollarSign, Clock } from "lucide-react";
import Navigation from "@/components/Navigation";

interface Job {
  id: string;
  job_title: string;
  practice_area_required: string;
  urgency_level: string;
  job_status: string;
  budget_range_min?: number;
  budget_range_max?: number;
  posted_date: string;
  negotiation_status?: string;
}

interface Proposal {
  id: string;
  proposed_fee: number;
  proposal_status: string;
  jobs: {
    job_title: string;
    practice_area_required: string;
  };
}

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [myProposals, setMyProposals] = useState<Proposal[]>([]);
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    loadDashboardData();
  }, [user, navigate]);

  const loadDashboardData = async () => {
    try {
      // Get current user's profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user?.id)
        .single();

      // Load user's posted jobs
      const { data: jobs } = await supabase
        .from('jobs')
        .select('*')
        .eq('posted_by', user?.id)
        .order('posted_date', { ascending: false })
        .limit(5);

      if (jobs) setMyJobs(jobs);

      // Load user's proposals
      const { data: proposals } = await supabase
        .from('proposals')
        .select(`
          *,
          jobs (
            job_title,
            practice_area_required
          )
        `)
        .eq('proposing_member_id', user?.id)
        .order('proposal_date', { ascending: false })
        .limit(5);

      if (proposals) setMyProposals(proposals);

      // Load recent jobs from other users with negotiation status
      const { data: recent } = await supabase
        .from('jobs')
        .select('*')
        .neq('posted_by', user?.id)
        .eq('job_status', 'posted')
        .order('posted_date', { ascending: false })
        .limit(6);

      if (recent && profile) {
        // Check negotiation status for each job
        const jobsWithStatus = await Promise.all(
          recent.map(async (job) => {
            const { data: responses } = await supabase
              .from('job_responses')
              .select('status, created_at')
              .eq('job_id', job.id)
              .eq('lawyer_id', profile.id)
              .order('created_at', { ascending: false })
              .limit(1);

            let negotiation_status = "New";
            if (responses && responses.length > 0) {
              const latest = responses[0];
              switch (latest.status) {
                case "submitted": negotiation_status = "Awaiting Review"; break;
                case "accepted": negotiation_status = "Accepted"; break;
                case "rejected": negotiation_status = "Rejected"; break;
                default: negotiation_status = "Under Review"; break;
              }
            }

            return { ...job, negotiation_status };
          })
        );
        setRecentJobs(jobsWithStatus);
      } else {
        setRecentJobs(recent || []);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'default';
      case 'submitted': return 'secondary';
      case 'under_review': return 'outline';
      case 'rejected': return 'destructive';
      default: return 'outline';
    }
  };

  const getNegotiationStatusColor = (status: string) => {
    switch (status) {
      case 'New': return 'outline';
      case 'Awaiting Review': return 'secondary';
      case 'Under Review': return 'secondary';
      case 'Accepted': return 'default';
      case 'Rejected': return 'destructive';
      default: return 'outline';
    }
  };

  const handleRecentJobClick = (job: Job) => {
    if (job.negotiation_status && job.negotiation_status !== "New") {
      // User has responded, go to negotiation page
      navigate(`/jobs/${job.id}/negotiation`);
    } else {
      // User hasn't responded, go to job details
      navigate(`/jobs/${job.id}`);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back to your professional legal community</p>
          </div>
          <Link to="/post-job">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Post New Job
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading your dashboard...</p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* My Posted Jobs */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center">
                      <FileText className="h-5 w-5 mr-2" />
                      My Posted Jobs
                    </CardTitle>
                    <Link to="/jobs?filter=my-jobs">
                      <Button variant="ghost" size="sm">View All</Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  {myJobs.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      You haven't posted any jobs yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {myJobs.map((job) => (
                        <div 
                          key={job.id} 
                          className="flex items-center justify-between p-4 border rounded-lg bg-white hover:bg-accent/50 transition-colors cursor-pointer"
                          onClick={() => navigate(`/jobs/${job.id}`)}
                        >
                          <div className="flex-1">
                            <h4 className="font-medium">{job.job_title}</h4>
                            <p className="text-sm text-muted-foreground">{job.practice_area_required}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge variant={getUrgencyColor(job.urgency_level)}>
                              {job.urgency_level}
                            </Badge>
                            <Badge variant="outline">{job.job_status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* My Proposals */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center">
                      <Users className="h-5 w-5 mr-2" />
                      My Proposals
                    </CardTitle>
                    <Link to="/jobs?filter=my-proposals">
                      <Button variant="ghost" size="sm">View All</Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  {myProposals.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      You haven't submitted any proposals yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {myProposals.map((proposal) => (
                        <div key={proposal.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <h4 className="font-medium">{proposal.jobs.job_title}</h4>
                            <p className="text-sm text-muted-foreground">{proposal.jobs.practice_area_required}</p>
                            <p className="text-sm font-medium text-primary">
                              ${proposal.proposed_fee?.toLocaleString()}
                            </p>
                          </div>
                          <Badge variant={getStatusColor(proposal.proposal_status)}>
                            {proposal.proposal_status.replace('_', ' ')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Quick Stats */}
              <Card>
                <CardHeader>
                  <CardTitle>Quick Stats</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Active Jobs</span>
                    </div>
                    <span className="font-medium">{myJobs.filter(j => j.job_status === 'posted').length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <Users className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Pending Proposals</span>
                    </div>
                    <span className="font-medium">{myProposals.filter(p => p.proposal_status === 'submitted').length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Completed Jobs</span>
                    </div>
                    <span className="font-medium">{myJobs.filter(j => j.job_status === 'completed').length}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Opportunities */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Recent Opportunities</CardTitle>
                    <Link to="/jobs">
                      <Button variant="ghost" size="sm">Browse All</Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {recentJobs.slice(0, 4).map((job) => (
                      <div 
                        key={job.id} 
                        className="p-3 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                        onClick={() => handleRecentJobClick(job)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h5 className="font-medium text-sm">{job.job_title}</h5>
                          {job.negotiation_status && (
                            <Badge variant={getNegotiationStatusColor(job.negotiation_status)} className="text-xs">
                              {job.negotiation_status}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mb-2">{job.practice_area_required}</p>
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-xs">
                            {job.urgency_level}
                          </Badge>
                          {job.budget_range_min && (
                            <span className="text-xs text-primary font-medium">
                              ${job.budget_range_min?.toLocaleString()}+
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;