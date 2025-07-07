import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Plus, FileText, Users, DollarSign, Clock } from "lucide-react";

interface Job {
  id: string;
  job_title: string;
  practice_area_required: string;
  urgency_level: string;
  job_status: string;
  budget_range_min?: number;
  budget_range_max?: number;
  posted_date: string;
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

      // Load recent jobs from other users
      const { data: recent } = await supabase
        .from('jobs')
        .select('*')
        .neq('posted_by', user?.id)
        .eq('job_status', 'posted')
        .order('posted_date', { ascending: false })
        .limit(6);

      if (recent) setRecentJobs(recent);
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

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="bg-card border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Link to="/" className="flex items-center space-x-2">
              <img 
                src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
                alt="Lex Nova Guild" 
                className="h-8"
              />
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/jobs">
              <Button variant="ghost">Browse Jobs</Button>
            </Link>
            <Link to="/members">
              <Button variant="ghost">Members</Button>
            </Link>
            <Link to="/messages">
              <Button variant="ghost">Messages</Button>
            </Link>
            <Link to="/profile">
              <Button variant="ghost">Profile</Button>
            </Link>
            <Button variant="outline" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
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
                        <div key={job.id} className="flex items-center justify-between p-4 border rounded-lg">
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
                      <div key={job.id} className="p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                        <h5 className="font-medium text-sm mb-1">{job.job_title}</h5>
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