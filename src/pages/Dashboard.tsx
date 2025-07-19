
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Briefcase } from "lucide-react";
import Navigation from "@/components/Navigation";
import { JobQueries } from "@/lib/api/queries/jobQueries";
import { Job } from "@/types/domains";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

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
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const [currentMatters, setCurrentMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [mattersLoading, setMattersLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadRecentJobs();
    loadCurrentMatters();
  }, [user, navigate]);

  const loadRecentJobs = async () => {
    try {
      setLoading(true);
      const result = await JobQueries.getJobs({ limit: 5, status: ['posted'] });
      setRecentJobs(result.data);
    } catch (error) {
      console.error('Error loading recent jobs:', error);
      toast({
        title: "Error",
        description: "Failed to load recent jobs. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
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

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome to Your Dashboard</h1>
          <p className="text-muted-foreground">
            Here's a quick overview of recent activity and opportunities
          </p>
        </div>

        {/* Current Matters Section */}
        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 flex items-center">
            <Briefcase className="h-6 w-6 mr-2" />
            Current Matters
          </h2>
          {mattersLoading ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground">Loading current matters...</p>
            </div>
          ) : currentMatters.length === 0 ? (
            <Card>
              <CardContent className="text-center py-6">
                <p className="text-muted-foreground">No active matters at the moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {currentMatters.map((matter) => (
                <Card 
                  key={matter.id} 
                  className="cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-blue-500" 
                  onClick={() => navigate(`/matters/${matter.id}`)}
                >
                  <CardContent className="pt-4">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-medium text-sm">{matter.job.job_title}</h3>
                      <Badge variant="default" className="text-xs bg-blue-100 text-blue-800">
                        Active Matter
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {matter.job.job_description.length > 100 
                        ? `${matter.job.job_description.substring(0, 100)}...`
                        : matter.job.job_description}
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
        </section>

        {/* Recent Jobs */}
        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4">Recent Opportunities</h2>
          {loading ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground">Loading recent opportunities...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentJobs.map((job) => (
                <Card key={job.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate(`/jobs/${job.id}`)}>
                  <CardContent className="pt-4">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-medium text-sm">{job.job_title}</h3>
                      <Badge variant={job.urgency_level === 'urgent' ? 'destructive' : 'secondary'} className="text-xs">
                        {job.urgency_level}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {job.job_description.length > 100 
                        ? `${job.job_description.substring(0, 100)}...`
                        : job.job_description}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {new Date(job.posted_date).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-3 w-3" />
                        <span>
                          {job.payment_type === 'hourly' && job.hourly_rate 
                            ? `$${job.hourly_rate}/hr`
                            : job.payment_type === 'fixed_price' && job.fixed_budget 
                            ? `$${job.fixed_budget.toLocaleString()}`
                            : 'Open'}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <Button variant="secondary" className="w-full mt-4" onClick={() => navigate('/jobs')}>
            View All Opportunities
          </Button>
        </section>

        {/* Quick Actions */}
        <section>
          <h2 className="text-2xl font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Card className="bg-accent hover:bg-accent-foreground transition-colors">
              <CardContent className="text-center py-6">
                <CardTitle className="text-lg font-semibold mb-2">Post a New Job</CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  Create a detailed brief for legal professionals to review and submit proposals
                </CardDescription>
                <Button variant="default" className="mt-4" onClick={() => navigate('/post-job')}>
                  Get Started
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-accent hover:bg-accent-foreground transition-colors">
              <CardContent className="text-center py-6">
                <CardTitle className="text-lg font-semibold mb-2">Manage Your Profile</CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  Update your profile information, preferences, and expertise
                </CardDescription>
                <Button variant="default" className="mt-4" onClick={() => navigate('/profile')}>
                  Edit Profile
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
