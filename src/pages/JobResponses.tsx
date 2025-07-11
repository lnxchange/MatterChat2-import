import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import JobResponseCard from "@/components/JobResponseCard";
import CounterOfferDialog from "@/components/CounterOfferDialog";
import MessageDialog from "@/components/MessageDialog";

interface JobResponse {
  id: string;
  payment_type: string;
  proposed_rate: number;
  fixed_price_amount: number;
  estimated_hours: number;
  proposed_start_date: string;
  estimated_delivery_date: string;
  payment_terms: string;
  counter_terms: string;
  special_requirements: string;
  status: string;
  created_at: string;
  lawyer_id: string;
  profiles: {
    id: string;
    user_id: string;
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
  
  // Dialog state
  const [counterOfferResponse, setCounterOfferResponse] = useState<JobResponse | null>(null);
  const [messagingResponse, setMessagingResponse] = useState<JobResponse | null>(null);
  const [submittingCounterOffer, setSubmittingCounterOffer] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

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

      // Get current user's profile to determine who they are
      const { data: currentUserProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user?.id)
        .single();

      if (profileError) throw profileError;

      // Fetch ALL responses for this job, ordered chronologically
      const { data: allResponsesData, error: responsesError } = await supabase
        .from("job_responses")
        .select(`
          *,
          profiles!inner (
            id,
            user_id,
            first_name,
            last_name,
            practice_areas,
            rating_score,
            review_count,
            practice_description
          )
        `)
        .eq("job_id", jobId)
        .order("created_at", { ascending: true });

      if (responsesError) throw responsesError;

      // Group responses by lawyer to create negotiation threads
      const negotiationThreads = new Map<string, JobResponse[]>();
      allResponsesData?.forEach((response) => {
        const lawyerId = response.lawyer_id;
        if (!negotiationThreads.has(lawyerId)) {
          negotiationThreads.set(lawyerId, []);
        }
        negotiationThreads.get(lawyerId)!.push(response);
      });

      // Process each thread to determine current state and latest response
      const processedResponses: JobResponse[] = [];
      negotiationThreads.forEach((thread, lawyerId) => {
        const latestResponse = thread[thread.length - 1];
        
        // Determine who made the last response
        const lastResponseByPoster = thread.filter(r => r.lawyer_id === currentUserProfile.id).length > 0;
        const lastResponseByLawyer = !lastResponseByPoster || 
          (thread.length > 1 && thread[thread.length - 1].lawyer_id === lawyerId);
        
        // Calculate negotiation status
        let negotiationStatus = "new_response";
        if (latestResponse.status === "accepted") {
          negotiationStatus = "accepted";
        } else if (latestResponse.status === "rejected") {
          negotiationStatus = "rejected";
        } else if (lastResponseByPoster) {
          negotiationStatus = "awaiting_their_response";
        } else if (lastResponseByLawyer) {
          negotiationStatus = "awaiting_your_response";
        }

        // Add negotiation metadata to the response
        const processedResponse = {
          ...latestResponse,
          negotiationThread: thread,
          negotiationStatus,
          threadCount: thread.length
        } as JobResponse & { 
          negotiationThread: JobResponse[];
          negotiationStatus: string;
          threadCount: number;
        };

        processedResponses.push(processedResponse);
      });

      setJob(jobData);
      setResponses(processedResponses);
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

  const handleCounterOffer = (response: JobResponse) => {
    setCounterOfferResponse(response);
  };

  const getCounterOfferData = () => ({
    payment_type: counterOfferResponse?.payment_type as "hourly" | "fixed_price" || "hourly",
    proposed_rate: counterOfferResponse?.proposed_rate?.toString() || "",
    fixed_price_amount: counterOfferResponse?.fixed_price_amount?.toString() || "",
    estimated_hours: counterOfferResponse?.estimated_hours?.toString() || "",
    proposed_start_date: counterOfferResponse?.proposed_start_date || "",
    estimated_delivery_date: counterOfferResponse?.estimated_delivery_date || "",
    payment_terms: counterOfferResponse?.payment_terms || "Net 30",
    counter_terms: "",
    special_requirements: ""
  });

  const handleSubmitCounterOffer = async (counterOfferData: any) => {
    if (!counterOfferResponse) return;

    setSubmittingCounterOffer(true);
    try {
      // Get current user's profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      if (profileError) throw profileError;

      const { error } = await supabase
        .from("job_responses")
        .insert([{
          job_id: jobId,
          lawyer_id: profile.id,
          payment_type: counterOfferData.payment_type,
          proposed_rate: counterOfferData.payment_type === "hourly" ? parseFloat(counterOfferData.proposed_rate) : null,
          fixed_price_amount: counterOfferData.payment_type === "fixed_price" ? parseFloat(counterOfferData.fixed_price_amount) : null,
          payment_terms: counterOfferData.payment_terms,
          estimated_hours: parseInt(counterOfferData.estimated_hours) || null,
          proposed_start_date: counterOfferData.proposed_start_date || null,
          estimated_delivery_date: counterOfferData.estimated_delivery_date || null,
          counter_terms: counterOfferData.counter_terms || null,
          special_requirements: counterOfferData.special_requirements || null,
          status: "submitted"
        }]);

      if (error) throw error;

      // Create notification for the responding lawyer
      await supabase
        .from("notifications")
        .insert([{
          user_id: counterOfferResponse.profiles.id,
          title: "Counter Offer Received",
          content: `${profile.first_name} ${profile.last_name} has sent a counter offer for "${job.job_title}"`,
          type: "counter_offer",
          related_id: jobId
        }]);

      toast({
        title: "Counter Offer Sent",
        description: "Your counter offer has been sent to the lawyer"
      });

      setCounterOfferResponse(null);
      fetchJobAndResponses();
    } catch (error) {
      console.error("Error submitting counter offer:", error);
      toast({
        title: "Error",
        description: "Failed to submit counter offer",
        variant: "destructive"
      });
    } finally {
      setSubmittingCounterOffer(false);
    }
  };

  const handleSendMessage = async (messageContent: string) => {
    if (!messageContent.trim() || !messagingResponse) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: messagingResponse.profiles.user_id,
          subject: job.job_title,
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${messagingResponse.profiles.first_name} ${messagingResponse.profiles.last_name}`,
      });

      setMessagingResponse(null);
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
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
                <JobResponseCard
                  key={response.id}
                  response={response}
                  onAccept={handleAcceptResponse}
                  onReject={handleRejectResponse}
                  onCounterOffer={handleCounterOffer}
                  onMessage={setMessagingResponse}
                  onViewProfile={(lawyerId) => navigate(`/members/${lawyerId}`)}
                  processingResponse={processingResponse}
                />
              ))
            )}
          </div>

          {/* Dialogs */}
          {counterOfferResponse && (
            <CounterOfferDialog
              isOpen={!!counterOfferResponse}
              onClose={() => setCounterOfferResponse(null)}
              onSubmit={handleSubmitCounterOffer}
              recipientName={`${counterOfferResponse.profiles.first_name} ${counterOfferResponse.profiles.last_name}`}
              initialData={getCounterOfferData()}
              isSubmitting={submittingCounterOffer}
            />
          )}

          {messagingResponse && (
            <MessageDialog
              isOpen={!!messagingResponse}
              onClose={() => setMessagingResponse(null)}
              onSend={handleSendMessage}
              recipientName={`${messagingResponse.profiles.first_name} ${messagingResponse.profiles.last_name}`}
              jobTitle={job.job_title}
              isSending={sendingMessage}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default JobResponses;