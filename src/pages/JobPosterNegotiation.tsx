import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowLeft, ChevronDown, MessageSquare, FileText, UserCheck, Ban, DollarSign } from "lucide-react";
import Navigation from "@/components/Navigation";
import CounterOfferDialog from "@/components/CounterOfferDialog";
import MessageDialog from "@/components/MessageDialog";
import { submitCounterOffer, getCounterOfferInitialData, acceptJobResponse, rejectJobResponse } from "@/utils/jobResponseActions";

interface JobResponse {
  id: string;
  job_id: string;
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
  negotiation_round?: number;
  parent_response_id?: string;
  response_type?: string;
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

const JobPosterNegotiation = () => {
  const { jobId, lawyerId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [job, setJob] = useState<any>(null);
  const [lawyer, setLawyer] = useState<any>(null);
  const [responses, setResponses] = useState<JobResponse[]>([]);
  const [negotiationThread, setNegotiationThread] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showJobDetails, setShowJobDetails] = useState(false);
  
  // Dialog state
  const [showCounterOfferDialog, setShowCounterOfferDialog] = useState(false);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [submittingCounterOffer, setSubmittingCounterOffer] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [processingResponse, setProcessingResponse] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !jobId || !lawyerId) return;
    fetchJobAndNegotiations();
  }, [user, jobId, lawyerId]);

  const fetchJobAndNegotiations = async () => {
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
        throw new Error("Access denied");
      }

      // Fetch lawyer's profile
      const { data: lawyerProfile, error: lawyerError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", lawyerId)
        .single();

      if (lawyerError) throw lawyerError;

      // Check if there's a negotiation thread for this lawyer
      const { data: threadData, error: threadError } = await supabase
        .from("negotiation_threads")
        .select("*")
        .eq("job_id", jobId)
        .eq("lawyer_id", lawyerId)
        .single();

      let negotiationThread = null;
      if (!threadError && threadData) {
        negotiationThread = threadData;
      }

      // Fetch all responses in this negotiation (ordered newest first)
      const { data: responsesData, error: responsesError } = await supabase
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
        .eq("lawyer_id", lawyerId)
        .order("created_at", { ascending: false });

      if (responsesError) throw responsesError;

      setJob(jobData);
      setLawyer(lawyerProfile);
      setResponses(responsesData || []);
      setNegotiationThread(negotiationThread);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load negotiation data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getLatestResponse = () => {
    return responses[0]; // Since responses are ordered newest first
  };

  const getNegotiationStatus = () => {
    if (responses.length === 0) return "No Response";
    
    const latest = getLatestResponse();
    
    // Check if the response was accepted or rejected
    if (latest.status === "accepted") return "Accepted";
    if (latest.status === "rejected") return "Rejected";
    
    // Check negotiation thread status if available
    if (negotiationThread) {
      if (negotiationThread.whose_turn === "job_poster") {
        return "Your Turn";
      } else if (negotiationThread.whose_turn === "lawyer") {
        return "Awaiting Response";
      }
    }
    
    // Fallback for responses not in a thread yet
    return "Awaiting Review";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Accepted": return "default";
      case "Your Turn": return "destructive";
      case "Awaiting Response": return "secondary";
      case "Awaiting Review": return "outline";
      case "Rejected": return "destructive";
      default: return "outline";
    }
  };

  const handleAccept = async () => {
    const latest = getLatestResponse();
    if (!latest) return;

    setProcessingResponse(latest.id);
    try {
      await acceptJobResponse(latest.id, latest.lawyer_id, jobId!, job);
      
      toast({
        title: "Response Accepted",
        description: "The response has been accepted and a matter has been created",
      });

      // Refresh data
      setTimeout(() => {
        fetchJobAndNegotiations();
      }, 500);
    } catch (error) {
      console.error("Error accepting response:", error);
      toast({
        title: "Error",
        description: "Failed to accept response",
        variant: "destructive",
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleReject = async () => {
    const latest = getLatestResponse();
    if (!latest) return;

    setProcessingResponse(latest.id);
    try {
      await rejectJobResponse(latest.id);
      
      toast({
        title: "Response Rejected",
        description: "The response has been rejected",
      });

      // Refresh data
      setTimeout(() => {
        fetchJobAndNegotiations();
      }, 500);
    } catch (error) {
      console.error("Error rejecting response:", error);
      toast({
        title: "Error",
        description: "Failed to reject response",
        variant: "destructive",
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleSubmitCounterOffer = async (counterOfferData: any) => {
    setSubmittingCounterOffer(true);
    try {
      const latestResponse = getLatestResponse();
      if (!latestResponse) {
        throw new Error("No existing response found for counter-offer");
      }

      await submitCounterOffer(
        jobId!,
        user!.id,
        counterOfferData,
        latestResponse,
        job
      );

      toast({
        title: "Counter Offer Sent",
        description: "Your counter offer has been sent successfully"
      });

      setShowCounterOfferDialog(false);
      
      // Add a small delay to ensure database consistency before refetching
      setTimeout(() => {
        fetchJobAndNegotiations();
      }, 500);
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
    if (!messageContent.trim()) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: lawyer.user_id,
          subject: job.job_title,
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${lawyer?.first_name || 'the lawyer'}`,
      });

      setShowMessageDialog(false);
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

  const getCounterOfferData = () => {
    const latest = getLatestResponse();
    return getCounterOfferInitialData(latest);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Loading negotiation details...</div>
        </div>
      </div>
    );
  }

  if (!job || !lawyer) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Negotiation not found</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto py-8 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/jobs/${jobId}/responses`)}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Job Responses
            </Button>
            <div>
              <h1 className="text-3xl font-bold">Job Negotiation</h1>
              <p className="text-muted-foreground">
                Managing negotiation with {lawyer?.first_name} {lawyer?.last_name} for "{job.job_title}"
              </p>
            </div>
          </div>

          {/* Current Status */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Negotiation Status</CardTitle>
                <Badge variant={getStatusColor(getNegotiationStatus())}>
                  {getNegotiationStatus()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <Button
                  variant="outline"
                  onClick={() => navigate(`/jobs/${jobId}`)}
                  className="flex items-center gap-2"
                >
                  <FileText className="h-4 w-4" />
                  View Original Job Post
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowMessageDialog(true)}
                  className="flex items-center gap-2"
                >
                  <MessageSquare className="h-4 w-4" />
                  Message {lawyer?.first_name || 'Lawyer'}
                </Button>
                {responses.length > 0 && getNegotiationStatus() !== "Accepted" && getNegotiationStatus() !== "Rejected" && (
                  <>
                    {getNegotiationStatus() === "Your Turn" && (
                      <>
                        <Button
                          variant="default"
                          onClick={handleAccept}
                          disabled={!!processingResponse}
                          className="flex items-center gap-2"
                        >
                          <UserCheck className="h-4 w-4" />
                          Accept
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleReject}
                          disabled={!!processingResponse}
                          className="flex items-center gap-2"
                        >
                          <Ban className="h-4 w-4" />
                          Reject
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => setShowCounterOfferDialog(true)}
                      disabled={!!processingResponse}
                      className="flex items-center gap-2"
                    >
                      <DollarSign className="h-4 w-4" />
                      Counter Offer
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Job Details (Collapsible) */}
          <Collapsible open={showJobDetails} onOpenChange={setShowJobDetails} className="mb-6">
            <Card>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-muted/50">
                  <div className="flex items-center justify-between">
                    <CardTitle>Job Details</CardTitle>
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium mb-2">Description</h4>
                      <p className="text-muted-foreground">{job.job_description}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge variant="secondary">{job.practice_area_required}</Badge>
                      <Badge 
                        variant={job.urgency_level === 'urgent' ? 'destructive' : 
                                 job.urgency_level === 'high' ? 'default' : 'secondary'}
                      >
                        {job.urgency_level} priority
                      </Badge>
                    </div>
                    
                    {/* Payment Information */}
                    {job.payment_type && (
                      <div className="mt-3 p-3 bg-muted/50 rounded-lg">
                        <h5 className="font-medium mb-2">Job Payment Requirements</h5>
                        <div className="space-y-1 text-sm">
                          <div>
                            <span className="font-medium">Payment Type:</span> {
                              job.payment_type === 'hourly' ? 'Hourly Rate' : 
                              job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'
                            }
                          </div>
                          {job.payment_type === 'hourly' && job.hourly_rate_min && (
                            <div>
                              <span className="font-medium">Expected Rate:</span> ${job.hourly_rate_min.toLocaleString()}/hour
                              {job.hourly_rate_max && ` - $${job.hourly_rate_max.toLocaleString()}/hour`}
                            </div>
                          )}
                          {job.payment_type === 'fixed_price' && job.budget_range_min && (
                            <div>
                              <span className="font-medium">Budget Range:</span> ${job.budget_range_min?.toLocaleString()}
                              {job.budget_range_max && ` - $${job.budget_range_max?.toLocaleString()}`}
                            </div>
                          )}
                          {job.payment_terms && (
                            <div>
                              <span className="font-medium">Payment Terms:</span> {job.payment_terms}
                            </div>
                          )}
                        </div>
                      </div>
                     )}
                   </div>
                 </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>

          {/* Negotiation History */}
          <Card>
            <CardHeader>
              <CardTitle>Negotiation History</CardTitle>
              <CardDescription>
                {responses.length} response{responses.length !== 1 ? 's' : ''} from {lawyer.first_name} {lawyer.last_name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {responses.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No responses received yet</p>
                </div>
              ) : (
                 <div className="space-y-4">
                   {responses.map((response, index) => {
                     const isLatest = index === 0; // Since responses are now ordered newest first
                     const roundNumber = responses.length - index;
                     const responseType = response.response_type === "counter_offer" ? "Counter Offer" : "Response";
                     const roundTitle = roundNumber === 1 ? "Initial Response" : `${responseType} #${roundNumber - 1}`;
                     
                     return (
                       <div 
                         key={response.id} 
                         className={`border rounded-lg p-4 ${isLatest ? 'border-primary bg-primary/5' : 'border-muted'}`}
                       >
                         <div className="flex items-center justify-between mb-3">
                           <div className="flex items-center gap-2">
                             <h4 className="font-medium">{roundTitle}</h4>
                             {isLatest && (
                               <Badge variant="default" className="text-xs">
                                 Current Position
                               </Badge>
                             )}
                           </div>
                           <div className="flex items-center gap-2">
                             <Badge variant={getStatusColor(response.status)}>
                               {response.status}
                             </Badge>
                             <span className="text-sm text-muted-foreground">
                               {new Date(response.created_at).toLocaleDateString()}
                             </span>
                           </div>
                         </div>
                      
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium">Payment Type:</span> {response.payment_type}
                        </div>
                        {response.payment_type === "hourly" && response.proposed_rate && (
                          <div>
                            <span className="font-medium">Hourly Rate:</span> ${response.proposed_rate}/hour
                          </div>
                        )}
                        {response.payment_type === "fixed_price" && response.fixed_price_amount && (
                          <div>
                            <span className="font-medium">Fixed Price:</span> ${response.fixed_price_amount?.toLocaleString()}
                          </div>
                        )}
                        {response.estimated_hours && (
                          <div>
                            <span className="font-medium">Estimated Hours:</span> {response.estimated_hours}
                          </div>
                        )}
                        {response.proposed_start_date && (
                          <div>
                            <span className="font-medium">Start Date:</span> {new Date(response.proposed_start_date).toLocaleDateString()}
                          </div>
                        )}
                        {response.estimated_delivery_date && (
                          <div>
                            <span className="font-medium">Delivery Date:</span> {new Date(response.estimated_delivery_date).toLocaleDateString()}
                          </div>
                        )}
                        {response.payment_terms && (
                          <div>
                            <span className="font-medium">Payment Terms:</span> {response.payment_terms}
                          </div>
                        )}
                      </div>

                      {response.counter_terms && (
                        <div className="mt-3">
                          <span className="font-medium text-sm">Counter Terms:</span>
                          <p className="text-sm text-muted-foreground mt-1">{response.counter_terms}</p>
                        </div>
                      )}

                      {response.special_requirements && (
                        <div className="mt-3">
                          <span className="font-medium text-sm">Special Requirements:</span>
                          <p className="text-sm text-muted-foreground mt-1">{response.special_requirements}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
             )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialogs */}
      <CounterOfferDialog
        isOpen={showCounterOfferDialog}
        onClose={() => setShowCounterOfferDialog(false)}
        onSubmit={handleSubmitCounterOffer}
        recipientName={`${lawyer?.first_name} ${lawyer?.last_name}`}
        initialData={getCounterOfferData()}
        isSubmitting={submittingCounterOffer}
      />

      <MessageDialog
        isOpen={showMessageDialog}
        onClose={() => setShowMessageDialog(false)}
        onSend={handleSendMessage}
        recipientName={`${lawyer?.first_name} ${lawyer?.last_name}`}
        jobTitle={job?.job_title || ''}
        isSending={sendingMessage}
      />
    </div>
  );
};

export default JobPosterNegotiation;