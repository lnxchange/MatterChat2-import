import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, Users, MessageCircle, Briefcase, Plus } from "lucide-react";
import { DashboardQueries, MyJobPosting } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName } from "@/utils/displayHelpers";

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
      const data = await DashboardQueries.getMyJobPostings(user!.id, 20);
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
      return { status: "In Negotiation", variant: "default" as const, color: "text-orange-600" };
    }
    if (job.response_count > 0) {
      return { status: "Has Responses", variant: "secondary" as const, color: "text-green-600" };
    }
    if (job.job_status === 'posted') {
      return { status: "Awaiting Responses", variant: "outline" as const, color: "text-blue-600" };
    }
    return { status: job.job_status, variant: "secondary" as const, color: "text-muted-foreground" };
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Loading your job postings...</p>
      </div>
    );
  }

  if (jobPostings.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">You haven't posted any jobs yet.</p>
          <p className="text-sm text-muted-foreground mt-2 mb-4">
            Create your first job posting to find legal professionals for your needs.
          </p>
          <Button 
            variant="default" 
            onClick={() => navigate('/post-job')}
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Post Your First Job
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {jobPostings.map((job) => {
          const statusInfo = getJobStatusInfo(job);
          
          return (
            <Card 
              key={job.id} 
              className="cursor-pointer hover:shadow-md transition-all duration-200 border-l-4 border-l-green-500"
              onClick={() => navigate(`/jobs/${job.id}/responses`)}
            >
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {job.latest_responder_profile && (
                      <ProfileImage
                        src={job.latest_responder_profile.profile_picture}
                        alt={`${getDisplayName(job.latest_responder_profile)} profile picture`}
                        fallbackText={getDisplayName(job.latest_responder_profile)}
                        size="sm"
                        className="h-8 w-8 flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-sm line-clamp-1">{job.job_title}</h3>
                      {job.latest_responder_profile && (
                        <p className="text-xs text-muted-foreground">
                          Latest: {getDisplayName(job.latest_responder_profile)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 items-end ml-2">
                    <Badge variant={statusInfo.variant} className="text-xs px-2 py-0.5">
                      {statusInfo.status}
                    </Badge>
                    {job.response_count > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span>{job.response_count}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                  {job.practice_area_required} • {job.job_description}
                </p>
                
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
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
                    {job.has_active_negotiations && (
                      <div className="flex items-center gap-1 text-orange-600">
                        <MessageCircle className="h-3 w-3" />
                        <span>Active</span>
                      </div>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    {job.posted_date ? new Date(job.posted_date).toLocaleDateString() : 'Unknown'}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {jobPostings.length > 12 && (
        <Button 
          variant="outline" 
          className="w-full" 
          onClick={() => navigate('/jobs?filter=my-postings')}
        >
          View All My Postings ({jobPostings.length})
        </Button>
      )}
    </div>
  );
};