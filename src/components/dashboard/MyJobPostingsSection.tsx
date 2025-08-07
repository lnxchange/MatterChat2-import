import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, Users, MessageCircle, Briefcase } from "lucide-react";
import { DashboardQueries, MyJobPosting } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";

export const MyJobPostingsSection = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [jobPostings, setJobPostings] = useState<MyJobPosting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadMyJobPostings();
    }
  }, [user]);

  const loadMyJobPostings = async () => {
    try {
      setLoading(true);
      const data = await DashboardQueries.getMyJobPostings(user!.id, 5);
      setJobPostings(data);
    } catch (error) {
      console.error('Error loading job postings:', error);
      toast({
        title: "Error",
        description: "Failed to load your job postings.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getJobStatusInfo = (job: MyJobPosting) => {
    if (job.has_active_negotiations) {
      return { status: "In Negotiation", variant: "default" as const };
    }
    if (job.response_count > 0) {
      return { status: "Has Responses", variant: "secondary" as const };
    }
    if (job.job_status === 'posted') {
      return { status: "Awaiting Responses", variant: "outline" as const };
    }
    return { status: job.job_status, variant: "secondary" as const };
  };

  if (loading) {
    return (
      <div className="text-center py-6">
        <p className="text-muted-foreground">Loading your job postings...</p>
      </div>
    );
  }

  if (jobPostings.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-6">
          <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">You haven't posted any jobs yet.</p>
          <p className="text-sm text-muted-foreground mt-2">
            Create your first job posting to find legal professionals for your needs.
          </p>
          <Button 
            variant="default" 
            className="mt-4"
            onClick={() => navigate('/post-job')}
          >
            Post Your First Job
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        {jobPostings.map((job) => {
          const statusInfo = getJobStatusInfo(job);
          
          return (
            <Card 
              key={job.id} 
              className="cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-green-500"
              onClick={() => navigate(`/jobs/${job.id}/responses`)}
            >
              <CardContent className="pt-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="font-medium text-base mb-1">{job.job_title}</h3>
                    <p className="text-sm text-muted-foreground">
                      Practice Area: {job.practice_area_required}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 items-end">
                    <Badge variant={statusInfo.variant} className="text-xs">
                      {statusInfo.status}
                    </Badge>
                    {job.response_count > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span>{job.response_count} response{job.response_count !== 1 ? 's' : ''}</span>
                      </div>
                    )}
                    <Badge variant={job.urgency_level === 'urgent' ? 'destructive' : 'secondary'} className="text-xs">
                      {job.urgency_level}
                    </Badge>
                  </div>
                </div>
                
                <p className="text-sm text-muted-foreground mb-3">
                  {job.job_description.length > 120 
                    ? `${job.job_description.substring(0, 120)}...`
                    : job.job_description}
                </p>
                
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-4 w-4" />
                      <span>
                        {job.payment_type === 'hourly' && job.hourly_rate 
                          ? `$${job.hourly_rate}/hr`
                          : job.payment_type === 'fixed_price' && job.fixed_budget 
                          ? `$${job.fixed_budget.toLocaleString()}`
                          : 'Open'}
                      </span>
                    </div>
                    {job.has_active_negotiations && (
                      <div className="flex items-center gap-1 text-orange-600">
                        <MessageCircle className="h-4 w-4" />
                        <span>Active negotiations</span>
                      </div>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    Posted: {job.posted_date ? new Date(job.posted_date).toLocaleDateString() : 'Unknown'}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {jobPostings.length > 0 && (
        <Button 
          variant="outline" 
          className="w-full" 
          onClick={() => navigate('/jobs?filter=my-postings')}
        >
          View All My Job Postings
        </Button>
      )}
    </div>
  );
};