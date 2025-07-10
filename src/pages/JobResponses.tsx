import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, X, MessageSquare, DollarSign, Clock, Calendar } from "lucide-react";
import Navigation from "@/components/Navigation";

interface JobResponse {
  id: string;
  proposed_rate: number;
  estimated_hours: number;
  proposed_start_date: string;
  counter_terms: string;
  special_requirements: string;
  status: string;
  created_at: string;
  lawyer_id: string;
  profiles: {
    id: string;
    first_name: string;
    last_name: string;
    practice_areas: string[];
    rating_score: number;
    review_count: number;
    practice_description: string;
  };
}

const JobResponses = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [job, setJob] = useState<any>(null);
  const [responses, setResponses] = useState<JobResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingResponse, setProcessingResponse] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !jobId) return;
    fetchJobAndResponses();
  }, [user, jobId]);

  const fetchJobAndResponses = async () => {
    try {
      // Fetch job data
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .single();

      if (jobError) throw jobError;

      // Check if current user is the job poster
      if (jobData.posted_by !== user?.id) {
        toast({
          title: "Access Denied",
          description: "You can only view responses to your own jobs",
          variant: "destructive"
        });
        navigate(`/jobs/${jobId}`);
        return;
      }

      // Fetch responses with lawyer profiles
      const { data: responsesData, error: responsesError } = await supabase
        .from("job_responses")
        .select(`
          *,
          profiles!inner (
            id,
            first_name,
            last_name,
            practice_areas,
            rating_score,
            review_count,
            practice_description
          )
        `)
        .eq("job_id", jobId)
        .order("created_at", { ascending: false });

      if (responsesError) throw responsesError;

      setJob(jobData);
      setResponses(responsesData || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load job responses",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptResponse = async (responseId: string, lawyerId: string) => {
    setProcessingResponse(responseId);

    try {
      // Update response status to accepted
      const { error: updateError } = await supabase
        .from("job_responses")
        .update({ status: "accepted" })
        .eq("id", responseId);

      if (updateError) throw updateError;

      // Reject all other responses for this job
      const { error: rejectError } = await supabase
        .from("job_responses")
        .update({ status: "rejected" })
        .eq("job_id", jobId)
        .neq("id", responseId);

      if (rejectError) throw rejectError;

      // Create a matter for the accepted response
      const { data: matterData, error: matterError } = await supabase
        .from("matters")
        .insert([{
          job_id: jobId,
          instructing_lawyer_id: job.posted_by,
          responding_lawyer_id: lawyerId,
          accepted_response_id: responseId,
          start_date: new Date().toISOString().split('T')[0],
          status: 'active'
        }])
        .select()
        .single();

      if (matterError) throw matterError;

      // Create notification for the responding lawyer
      await supabase
        .from("notifications")
        .insert([{
          user_id: lawyerId,
          title: "Response Accepted",
          content: `Your response to "${job.job_title}" has been accepted. The matter is now active.`,
          type: "response_accepted",
          related_id: matterData.id
        }]);

      toast({
        title: "Response Accepted",
        description: "The response has been accepted and a matter has been created"
      });

      // Refresh data
      fetchJobAndResponses();
    } catch (error) {
      console.error("Error accepting response:", error);
      toast({
        title: "Error",
        description: "Failed to accept response",
        variant: "destructive"
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleRejectResponse = async (responseId: string) => {
    setProcessingResponse(responseId);

    try {
      const { error } = await supabase
        .from("job_responses")
        .update({ status: "rejected" })
        .eq("id", responseId);

      if (error) throw error;

      toast({
        title: "Response Rejected",
        description: "The response has been rejected"
      });

      fetchJobAndResponses();
    } catch (error) {
      console.error("Error rejecting response:", error);
      toast({
        title: "Error",
        description: "Failed to reject response",
        variant: "destructive"
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Loading responses...</div>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Job not found</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto py-8 px-4">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/jobs/${jobId}`)}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Job
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Job Responses</h1>
              <p className="text-muted-foreground">
                Review and manage responses to "{job.job_title}"
              </p>
            </div>
          </div>

          {/* Job Summary */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{job.job_title}</CardTitle>
              <CardDescription>
                {responses.length} response{responses.length !== 1 ? 's' : ''} received
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <Badge variant="secondary">{job.practice_area_required}</Badge>
                <Badge 
                  variant={job.urgency_level === 'urgent' ? 'destructive' : 
                           job.urgency_level === 'high' ? 'default' : 'secondary'}
                >
                  {job.urgency_level} priority
                </Badge>
                {job.budget_range_min && job.budget_range_max && (
                  <span className="text-sm text-muted-foreground">
                    Budget: ${job.budget_range_min?.toLocaleString()} - ${job.budget_range_max?.toLocaleString()}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Responses */}
          <div className="space-y-6">
            {responses.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">No responses received yet</p>
                </CardContent>
              </Card>
            ) : (
              responses.map((response) => (
                <Card key={response.id} className="border-l-4 border-l-primary">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">
                          {response.profiles.first_name} {response.profiles.last_name}
                        </CardTitle>
                        <CardDescription>
                          Submitted {new Date(response.created_at).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <Badge 
                        variant={
                          response.status === 'accepted' ? 'default' :
                          response.status === 'rejected' ? 'destructive' :
                          response.status === 'under_review' ? 'secondary' : 'outline'
                        }
                      >
                        {response.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Proposal Details */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm text-muted-foreground">Proposed Rate</p>
                          <p className="font-medium">${response.proposed_rate}/hour</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm text-muted-foreground">Estimated Hours</p>
                          <p className="font-medium">{response.estimated_hours} hours</p>
                        </div>
                      </div>
                      
                      {response.proposed_start_date && (
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="text-sm text-muted-foreground">Start Date</p>
                            <p className="font-medium">
                              {new Date(response.proposed_start_date).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Counter Terms */}
                    {response.counter_terms && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Counter Terms</p>
                        <p className="text-sm bg-muted p-3 rounded">{response.counter_terms}</p>
                      </div>
                    )}

                    {/* Special Requirements */}
                    {response.special_requirements && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Special Requirements</p>
                        <p className="text-sm bg-muted p-3 rounded">{response.special_requirements}</p>
                      </div>
                    )}

                    {/* Lawyer Info */}
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">Practice Areas</p>
                          <div className="flex gap-2 mt-1">
                            {response.profiles.practice_areas?.slice(0, 3).map((area, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {area}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        
                        {response.profiles.rating_score && (
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Rating</p>
                            <p className="font-medium">
                              ⭐ {response.profiles.rating_score.toFixed(1)} 
                              ({response.profiles.review_count} reviews)
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {response.status === 'submitted' && (
                      <div className="flex gap-3 pt-4 border-t">
                        <Button
                          onClick={() => handleAcceptResponse(response.id, response.profiles.id)}
                          disabled={processingResponse === response.id}
                          className="flex-1"
                        >
                          <Check className="h-4 w-4 mr-2" />
                          Accept Response
                        </Button>
                        
                        <Button
                          variant="outline"
                          onClick={() => handleRejectResponse(response.id)}
                          disabled={processingResponse === response.id}
                        >
                          <X className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                        
                        <Button
                          variant="outline"
                          onClick={() => navigate(`/members/${response.lawyer_id}`)}
                        >
                          <MessageSquare className="h-4 w-4 mr-2" />
                          View Profile
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobResponses;