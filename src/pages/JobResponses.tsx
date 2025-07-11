import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, X, MessageSquare, DollarSign, Clock, Calendar, Reply, FileText } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Navigation from "@/components/Navigation";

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
  
  // Counter-offer state
  const [counterOfferResponse, setCounterOfferResponse] = useState<JobResponse | null>(null);
  const [counterOfferData, setCounterOfferData] = useState({
    payment_type: "hourly" as "hourly" | "fixed_price",
    proposed_rate: "",
    fixed_price_amount: "",
    estimated_hours: "",
    proposed_start_date: "",
    estimated_delivery_date: "",
    payment_terms: "Net 30",
    counter_terms: "",
    special_requirements: ""
  });
  const [submittingCounterOffer, setSubmittingCounterOffer] = useState(false);
  
  // Messaging state
  const [messagingResponse, setMessagingResponse] = useState<JobResponse | null>(null);
  const [messageContent, setMessageContent] = useState("");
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

      // Fetch responses with lawyer profiles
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

  const handleCounterOffer = (response: JobResponse) => {
    setCounterOfferResponse(response);
    setCounterOfferData({
      payment_type: response.payment_type as "hourly" | "fixed_price",
      proposed_rate: response.proposed_rate?.toString() || "",
      fixed_price_amount: response.fixed_price_amount?.toString() || "",
      estimated_hours: response.estimated_hours?.toString() || "",
      proposed_start_date: response.proposed_start_date || "",
      estimated_delivery_date: response.estimated_delivery_date || "",
      payment_terms: response.payment_terms || "Net 30",
      counter_terms: "",
      special_requirements: ""
    });
  };

  const handleSubmitCounterOffer = async () => {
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

  const handleSendMessage = async () => {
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

      setMessageContent("");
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
                    <div className="space-y-4">
                      {/* Payment Information */}
                      <div className="bg-muted/50 p-4 rounded-lg">
                        <h4 className="font-medium mb-3">Payment Proposal</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-muted-foreground">Payment Type</p>
                            <p className="font-medium capitalize">{response.payment_type}</p>
                          </div>
                          
                          {response.payment_type === "hourly" ? (
                            <div>
                              <p className="text-sm text-muted-foreground">Hourly Rate</p>
                              <p className="font-medium">${response.proposed_rate}/hour</p>
                            </div>
                          ) : (
                            <div>
                              <p className="text-sm text-muted-foreground">Fixed Price</p>
                              <p className="font-medium">${response.fixed_price_amount?.toLocaleString()}</p>
                            </div>
                          )}
                          
                          {response.estimated_hours && (
                            <div>
                              <p className="text-sm text-muted-foreground">Estimated Hours</p>
                              <p className="font-medium">{response.estimated_hours} hours</p>
                            </div>
                          )}
                          
                          {response.payment_terms && (
                            <div>
                              <p className="text-sm text-muted-foreground">Payment Terms</p>
                              <p className="font-medium">{response.payment_terms}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Timeline Information */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {response.proposed_start_date && (
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Proposed Start Date</p>
                              <p className="font-medium">
                                {new Date(response.proposed_start_date).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        )}
                        
                        {response.estimated_delivery_date && (
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground">Estimated Delivery</p>
                              <p className="font-medium">
                                {new Date(response.estimated_delivery_date).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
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

                    {/* Lawyer Info - ratings hidden for members */}
                    <div className="border-t pt-4">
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
                    </div>

                    {/* Actions */}
                    {response.status === 'submitted' && (
                      <div className="flex flex-wrap gap-3 pt-4 border-t">
                        <Button
                          onClick={() => handleAcceptResponse(response.id, response.profiles.id)}
                          disabled={processingResponse === response.id}
                          className="flex-1 min-w-[140px]"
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
                        
                        <Dialog open={counterOfferResponse?.id === response.id} onOpenChange={(open) => !open && setCounterOfferResponse(null)}>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              onClick={() => handleCounterOffer(response)}
                            >
                              <Reply className="h-4 w-4 mr-2" />
                              Counter Offer
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>Counter Offer for {response.profiles.first_name} {response.profiles.last_name}</DialogTitle>
                              <DialogDescription>
                                Submit a counter offer with your preferred terms
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-6">
                              <div>
                                <Label htmlFor="payment_type">Payment Type *</Label>
                                <Select 
                                  value={counterOfferData.payment_type} 
                                  onValueChange={(value) => setCounterOfferData(prev => ({ ...prev, payment_type: value as "hourly" | "fixed_price" }))}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="hourly">Hourly Rate</SelectItem>
                                    <SelectItem value="fixed_price">Fixed Price</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {counterOfferData.payment_type === "hourly" ? (
                                  <div>
                                    <Label htmlFor="proposed_rate">Proposed Rate ($/hour) *</Label>
                                    <Input
                                      id="proposed_rate"
                                      type="number"
                                      step="0.01"
                                      value={counterOfferData.proposed_rate}
                                      onChange={(e) => setCounterOfferData(prev => ({ ...prev, proposed_rate: e.target.value }))}
                                      placeholder="250.00"
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <Label htmlFor="fixed_price_amount">Fixed Price Amount ($) *</Label>
                                    <Input
                                      id="fixed_price_amount"
                                      type="number"
                                      step="0.01"
                                      value={counterOfferData.fixed_price_amount}
                                      onChange={(e) => setCounterOfferData(prev => ({ ...prev, fixed_price_amount: e.target.value }))}
                                      placeholder="10000.00"
                                    />
                                  </div>
                                )}
                                
                                <div>
                                  <Label htmlFor="estimated_hours">
                                    {counterOfferData.payment_type === "hourly" ? "Estimated Hours *" : "Estimated Hours"}
                                  </Label>
                                  <Input
                                    id="estimated_hours"
                                    type="number"
                                    value={counterOfferData.estimated_hours}
                                    onChange={(e) => setCounterOfferData(prev => ({ ...prev, estimated_hours: e.target.value }))}
                                    placeholder="40"
                                  />
                                </div>
                              </div>

                              <div>
                                <Label htmlFor="payment_terms">Payment Terms</Label>
                                <Select 
                                  value={counterOfferData.payment_terms} 
                                  onValueChange={(value) => setCounterOfferData(prev => ({ ...prev, payment_terms: value }))}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Net 7">Net 7</SelectItem>
                                    <SelectItem value="Net 14">Net 14</SelectItem>
                                    <SelectItem value="Net 30">Net 30</SelectItem>
                                    <SelectItem value="Net 60">Net 60</SelectItem>
                                    <SelectItem value="Net 90">Net 90</SelectItem>
                                    <SelectItem value="Due on delivery">Due on delivery</SelectItem>
                                    <SelectItem value="50% Upfront">50% Upfront</SelectItem>
                                    <SelectItem value="100% Upfront">100% Upfront</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <Label htmlFor="proposed_start_date">Proposed Start Date</Label>
                                  <Input
                                    id="proposed_start_date"
                                    type="date"
                                    value={counterOfferData.proposed_start_date}
                                    onChange={(e) => setCounterOfferData(prev => ({ ...prev, proposed_start_date: e.target.value }))}
                                  />
                                </div>
                                
                                <div>
                                  <Label htmlFor="estimated_delivery_date">Estimated Delivery Date</Label>
                                  <Input
                                    id="estimated_delivery_date"
                                    type="date"
                                    value={counterOfferData.estimated_delivery_date}
                                    onChange={(e) => setCounterOfferData(prev => ({ ...prev, estimated_delivery_date: e.target.value }))}
                                  />
                                </div>
                              </div>

                              <div>
                                <Label htmlFor="counter_terms">Counter Terms & Conditions</Label>
                                <Textarea
                                  id="counter_terms"
                                  value={counterOfferData.counter_terms}
                                  onChange={(e) => setCounterOfferData(prev => ({ ...prev, counter_terms: e.target.value }))}
                                  placeholder="Explain your counter terms and any modifications..."
                                  className="min-h-[100px]"
                                />
                              </div>

                              <div>
                                <Label htmlFor="special_requirements">Special Requirements</Label>
                                <Textarea
                                  id="special_requirements"
                                  value={counterOfferData.special_requirements}
                                  onChange={(e) => setCounterOfferData(prev => ({ ...prev, special_requirements: e.target.value }))}
                                  placeholder="Any special requirements or clarifications..."
                                  className="min-h-[100px]"
                                />
                              </div>

                              <div className="flex justify-end gap-4">
                                <Button
                                  variant="outline"
                                  onClick={() => setCounterOfferResponse(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  onClick={handleSubmitCounterOffer}
                                  disabled={submittingCounterOffer}
                                >
                                  {submittingCounterOffer ? "Submitting..." : "Submit Counter Offer"}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>

                        <Dialog open={messagingResponse?.id === response.id} onOpenChange={(open) => !open && setMessagingResponse(null)}>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              onClick={() => setMessagingResponse(response)}
                            >
                              <MessageSquare className="h-4 w-4 mr-2" />
                              Message
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Message {response.profiles.first_name} {response.profiles.last_name}</DialogTitle>
                              <DialogDescription>
                                Subject: {job.job_title}
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="content">Message</Label>
                                <Textarea
                                  id="content"
                                  rows={4}
                                  placeholder="Type your message here..."
                                  value={messageContent}
                                  onChange={(e) => setMessageContent(e.target.value)}
                                />
                              </div>

                              <div className="flex justify-end gap-4">
                                <Button
                                  variant="outline"
                                  onClick={() => setMessagingResponse(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  onClick={handleSendMessage}
                                  disabled={!messageContent.trim() || sendingMessage}
                                >
                                  {sendingMessage ? "Sending..." : "Send Message"}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                        
                        <Button
                          variant="outline"
                          onClick={() => navigate(`/members/${response.lawyer_id}`)}
                        >
                          <FileText className="h-4 w-4 mr-2" />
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