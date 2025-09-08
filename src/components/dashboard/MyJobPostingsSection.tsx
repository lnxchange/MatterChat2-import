import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, Users, MessageCircle, Briefcase, Plus, ArrowUpDown } from "lucide-react";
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
  const [sortBy, setSortBy] = useState<'date' | 'responses' | 'status'>('date');

  const loadMyJobPostings = useCallback(async () => {
    if (!user) return;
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
  }, [user, toast]);

  useEffect(() => {
    if (user) {
      loadMyJobPostings();
    }
  }, [user, loadMyJobPostings]);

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

  const sortedJobPostings = [...jobPostings].sort((a, b) => {
    switch (sortBy) {
      case 'responses':
        return b.response_count - a.response_count;
      case 'status':
        if (a.has_active_negotiations !== b.has_active_negotiations) {
          return a.has_active_negotiations ? -1 : 1;
        }
        return b.response_count - a.response_count;
      case 'date':
      default:
        return new Date(b.posted_date || 0).getTime() - new Date(a.posted_date || 0).getTime();
    }
  });

  if (loading) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Loading your job postings...</p>
      </div>
    );
  }

  if (jobPostings.length === 0) {
    return (
      <div className="text-center py-8">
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
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
          <Select value={sortBy} onValueChange={(value: 'date' | 'responses' | 'status') => setSortBy(value)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Latest posted</SelectItem>
              <SelectItem value="responses">Most responses</SelectItem>
              <SelectItem value="status">Active first</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <span className="text-sm text-muted-foreground">
          {jobPostings.length} posting{jobPostings.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Job postings list */}
      <div className="space-y-2">
        {sortedJobPostings.map((job) => {
          const statusInfo = getJobStatusInfo(job);
          
          return (
            <div
              key={job.id}
              className="group border rounded-lg p-4 cursor-pointer hover:bg-accent/50 transition-colors border-l-4 border-l-primary/20 hover:border-l-primary"
              onClick={() => navigate(`/jobs/${job.id}/responses`)}
            >
              <div className="flex items-start justify-between gap-4">
                {/* Main content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-3 mb-2">
                    {job.latest_responder_profile && (
                      <ProfileImage
                        src={job.latest_responder_profile.profile_picture}
                        alt={`${getDisplayName(job.latest_responder_profile)} profile picture`}
                        fallbackText={getDisplayName(job.latest_responder_profile)}
                        size="sm"
                        className="h-10 w-10 flex-shrink-0 mt-1"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-base leading-tight mb-1 break-words text-left">
                        {job.job_title}
                      </h3>
                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2 text-left">
                        {job.practice_area_required} • {job.job_description}
                      </p>
                      {job.latest_responder_profile && (
                        <p className="text-xs text-muted-foreground">
                          Latest response from {getDisplayName(job.latest_responder_profile)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Status and metrics */}
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <Badge variant={statusInfo.variant} className="text-xs">
                    {statusInfo.status}
                  </Badge>
                  
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {job.response_count > 0 && (
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>{job.response_count} response{job.response_count !== 1 ? 's' : ''}</span>
                      </div>
                    )}
                    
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
                      <div className="flex items-center gap-1 text-orange-600 font-medium">
                        <MessageCircle className="h-3 w-3" />
                        <span>Active</span>
                      </div>
                    )}
                  </div>
                  
                  <span className="text-xs text-muted-foreground">
                    {job.posted_date ? new Date(job.posted_date).toLocaleDateString() : 'Unknown'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      
      {jobPostings.length > 20 && (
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