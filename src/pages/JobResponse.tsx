// @ts-nocheck
import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Send, DollarSign, Clock, Calendar, Check, Edit3 } from "lucide-react";

import { acceptJobAsIs } from "@/utils/jobResponseActions";
import { Job } from "@/types/domains/job.types";
import { User as Profile } from "@/types/domains/user.types";

const JobResponse = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [job, setJob] = useState<Job | null>(null);
  const [jobPoster, setJobPoster] = useState<Profile | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionType, setActionType] = useState<"accept" | "counter" | null>("counter"); // Default to counter
  
  const [responseData, setResponseData] = useState({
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

  useEffect(() => {
    if (!user || !jobId) return;
    fetchJobDetails();
  }, [user, jobId, fetchJobDetails]);

  const fetchJobDetails = useCallback(async () => {
    if (!user || !jobId) return;
    try {
      // Fetch job data with milestones
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select(`
          *,
          milestones(
            id,
            title,
            description,
            amount,
            due_date,
            status,
            milestone_type,
            order_index
          )
        `)
        .eq("id", jobId)
        .maybeSingle();

      if (jobError) throw jobError;
      if (!jobData) {
        toast({ title: "Error", description: "Job not found", variant: "destructive" });
        navigate(`/jobs`);
        return;
      }

      // Fetch job poster profile
      const { data: posterData, error: posterError } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", jobData.posted_by)
        .maybeSingle();

      if (posterError) throw posterError;
      if (!posterData) {
        toast({ title: "Error", description: "Job poster profile not found", variant: "destructive" });
        navigate(`/jobs`);
        return;
      }

      // Fetch current user's profile
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profileData) {
        toast({ title: "Error", description: "User profile not found", variant: "destructive" });
        navigate(`/jobs`);
        return;
      }

      setJob(jobData);
      setJobPoster(posterData);
      setProfile(profileData);

      // Pre-populate counter-offer form with job's payment information
      if (jobData.payment_type && jobData.payment_type !== 'open_to_offer') {
        setResponseData(prev => ({
          ...prev,
          payment_type: (jobData.payment_type as "hourly" | "fixed_price") || 'hourly',
          proposed_rate: jobData.payment_type === 'hourly' && jobData.hourly_rate ? jobData.hourly_rate.toString() : "",
          fixed_price_amount: jobData.payment_type === 'fixed_price' && jobData.fixed_budget ? jobData.fixed_budget.toString() : "",
          payment_terms: jobData.payment_terms || "Net 30",
          proposed_start_date: jobData.preferred_start_date || "",
          estimated_delivery_date: jobData.timeline_deadline || ""
        }));
      }
    } catch (error) {
      console.error("Error fetching job details:", error);
      toast({ title: "Error", description: "Failed to load job details", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [user, jobId, navigate, toast]);

  const handleInputChange = (field: string, value: string) => {
    setResponseData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleAcceptJob = async () => {
    if (!profile?.id || !jobId) {
      console.error("Missing profile or jobId:", { profile: profile?.id, jobId });
      toast({ title: "Error", description: "Missing required information to accept job", variant: "destructive" });
      return;
    }

    setSubmitting(true);

    try {
      console.log("Accepting job with:", { jobId, profileId: profile.id });
      
      // Use the imported function directly
      const result = await acceptJobAsIs(jobId, profile.id);

      toast({ title: "Success", description: "You have accepted this job with the original terms. A matter has been created." });

      // Navigate directly to the matter if we have a matter ID
      if (result.matterId) {
        navigate(`/matters/${result.matterId}`);
      } else {
        // Fallback to job details
        navigate(`/jobs/${jobId}`);
      }
    } catch (error) {
      console.error("Error accepting job:", error);
      toast({ title: "Error", description: error instanceof Error ? error.message : "Failed to accept job", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCounter = async () => {
    if (!profile?.id || !jobId) {
      console.error("Missing profile or jobId:", { profile: profile?.id, jobId });
      toast({ title: "Error", description: "Missing required information to submit response", variant: "destructive" });
      return;
    }

    // Enhanced validation with specific error messages
    if (responseData.payment_type === "hourly" && !responseData.proposed_rate) {
      toast({ title: "Missing Information", description: "Please provide a proposed hourly rate", variant: "destructive" });
      return;
    }

    if (responseData.payment_type === "fixed_price" && !responseData.fixed_price_amount) {
      toast({ title: "Missing Information", description: "Please provide a fixed price amount", variant: "destructive" });
      return;
    }

    if (!responseData.estimated_hours && responseData.payment_type === "hourly") {
      toast({ title: "Missing Information", description: "Please provide estimated hours for hourly work", variant: "destructive" });
      return;
    }

    setSubmitting(true);

    try {
      console.debug("🚀 Submitting initial response", { 
        jobId, 
        payment_type: responseData.payment_type,
        proposed_rate: responseData.proposed_rate,
        fixed_price_amount: responseData.fixed_price_amount
      });
      
      // Use the RPC for initial responses
      const { data: responseId, error: rpcError } = await supabase.rpc('submit_initial_response', {
        p_job_id: jobId,
        p_payment_type: responseData.payment_type,
        p_proposed_rate: responseData.payment_type === "hourly" ? parseFloat(responseData.proposed_rate) : null,
        p_fixed_price_amount: responseData.payment_type === "fixed_price" ? parseFloat(responseData.fixed_price_amount) : null,
        p_payment_terms: responseData.payment_terms,
        p_estimated_hours: parseInt(responseData.estimated_hours) || null,
        p_proposed_start_date: responseData.proposed_start_date || null,
        p_estimated_delivery_date: responseData.estimated_delivery_date || null,
        p_counter_terms: responseData.counter_terms || null,
        p_special_requirements: responseData.special_requirements || null
      });

      if (rpcError) {
        console.error("RPC Error:", rpcError);
        throw new Error(rpcError.message || "Failed to submit response via RPC");
      }

      console.debug("✅ Initial response submitted successfully", { responseId });
      
      toast({ title: "Success", description: "Response submitted successfully!" });

      // Validate responseId before navigation
      if (responseId) {
        navigate(`/jobs/${jobId}/negotiation/${responseId}`);
      } else {
        toast({ title: "Error", description: "Failed to get response ID. Please try again.", variant: "destructive" });
      }
    } catch (error) {
      console.error("Error submitting response:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to submit response";
      toast({ title: "Error", description: `Submission failed: ${errorMessage}`, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const getJobPaymentDisplay = () => {
    if (job.payment_type === 'hourly' && job.hourly_rate) {
      return `$${job.hourly_rate.toLocaleString()}/hour`;
    }
    if (job.payment_type === 'fixed_price' && job.fixed_budget) {
      return `$${job.fixed_budget.toLocaleString()}`;
    }
    return job.payment_type || 'Open to Offer';
  };

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">Loading job details...</div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">Job not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">{/* Navigation removed - handled by AppShell */}
      <div className="container mx-auto py-8 px-4">
        <div className="max-w-4xl mx-auto">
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
              <h1 className="text-3xl font-bold">Respond to Job Brief</h1>
              <p className="text-muted-foreground">Submit your proposal for this opportunity</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Job Summary */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{job.job_title}</CardTitle>
                  <CardDescription>
                    Posted by {jobPoster?.first_name} {jobPoster?.last_name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Practice Area</p>
                    <Badge variant="secondary">{job.practice_area_required}</Badge>
                  </div>
                  
                  {job.estimated_hours && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Estimated Hours</p>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        <span className="font-medium">{job.estimated_hours} hours</span>
                      </div>
                    </div>
                  )}

                  {job.timeline_deadline && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Deadline</p>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span className="font-medium">
                          {new Date(job.timeline_deadline).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                   )}

                   <div>
                     <p className="text-sm text-muted-foreground mb-2">Payment</p>
                     <div className="space-y-1">
                       <div className="flex items-center gap-2">
                         <DollarSign className="h-4 w-4" />
                         <span className="font-medium">{getJobPaymentDisplay()}</span>
                       </div>
                       {job.payment_terms && (
                         <p className="text-sm text-muted-foreground ml-6">{job.payment_terms}</p>
                       )}
                     </div>
                    </div>

                    {/* Milestones for fixed-price jobs */}
                    {job.payment_type === 'fixed_price' && job.milestones && job.milestones.length > 0 && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Payment Milestones</p>
                        <div className="space-y-2">
                          {job.milestones
                            .sort((a, b) => a.order_index - b.order_index)
                            .map((milestone) => (
                              <div key={milestone.id} className="border-l-2 border-primary/20 pl-3">
                                <div className="font-medium text-sm">{milestone.title}</div>
                                <div className="text-sm text-muted-foreground">
                                  ${milestone.amount.toLocaleString()}
                                  {milestone.due_date && (
                                    <span> • Due: {new Date(milestone.due_date).toLocaleDateString()}</span>
                                  )}
                                </div>
                                {milestone.description && (
                                  <div className="text-xs text-muted-foreground mt-1">
                                    {milestone.description}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    <div>
                     <Badge 
                       variant={job.urgency_level === 'urgent' ? 'destructive' : 
                                job.urgency_level === 'high' ? 'default' : 'secondary'}
                     >
                       {job.urgency_level} priority
                     </Badge>
                   </div>
                 </CardContent>
               </Card>
             </div>

            {/* Response Form */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your Response</CardTitle>
                  <CardDescription>
                    Choose how you'd like to respond to this job opportunity
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Action Selection */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Button
                      variant={actionType === "accept" ? "default" : "outline"}
                      size="lg"
                      onClick={() => setActionType("accept")}
                      className="h-20 flex flex-col gap-2"
                    >
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-medium">Accept Job As-Is</span>
                      <span className="text-xs text-muted-foreground">
                        Accept with original terms
                      </span>
                    </Button>
                    
                    <Button
                      variant={actionType === "counter" ? "default" : "outline"}
                      size="lg"
                      onClick={() => {
                        setActionType("counter");
                        // Auto-scroll to form
                        setTimeout(() => {
                          document.getElementById("counter-offer-form")?.scrollIntoView({ 
                            behavior: "smooth",
                            block: "start"
                          });
                        }, 100);
                      }}
                      className="h-20 flex flex-col gap-2"
                    >
                      <Edit3 className="h-5 w-5" />
                      <span className="text-sm font-medium">Submit Counter-Offer</span>
                      <span className="text-xs text-muted-foreground">
                        Propose custom terms
                      </span>
                    </Button>
                  </div>

                  {actionType === "accept" && (
                    <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                      <h4 className="font-medium">You will accept this job with the following terms:</h4>
                      <div className="text-sm space-y-2">
                        {job.payment_type && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Payment Type:</span>
                            <span className="font-medium">{job.payment_type}</span>
                          </div>
                        )}
                        {job.payment_type === 'hourly' && job.hourly_rate && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Rate:</span>
                            <span className="font-medium">${job.hourly_rate}/hour</span>
                          </div>
                        )}
                        {job.payment_type === 'fixed_price' && job.fixed_budget && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Budget:</span>
                            <span className="font-medium">${job.fixed_budget.toLocaleString()}</span>
                          </div>
                        )}
                        {job.estimated_hours && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Hours:</span>
                            <span className="font-medium">{job.estimated_hours} hours</span>
                          </div>
                        )}
                        {job.payment_terms && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Payment Terms:</span>
                            <span className="font-medium">{job.payment_terms}</span>
                          </div>
                        )}
                        {job.timeline_deadline && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Deadline:</span>
                            <span className="font-medium">
                              {new Date(job.timeline_deadline).toLocaleDateString()}
                            </span>
                           </div>
                         )}
                         {/* Show milestones in acceptance summary */}
                         {job.payment_type === 'fixed_price' && job.milestones && job.milestones.length > 0 && (
                           <div className="mt-3 pt-3 border-t">
                             <span className="text-muted-foreground text-sm">Payment Milestones:</span>
                             <div className="mt-1 space-y-1">
                               {job.milestones
                                 .sort((a, b) => a.order_index - b.order_index)
                                 .map((milestone) => (
                                   <div key={milestone.id} className="text-sm">
                                     <span className="font-medium">{milestone.title}</span>
                                     <span className="text-muted-foreground"> - ${milestone.amount.toLocaleString()}</span>
                                   </div>
                                 ))}
                             </div>
                           </div>
                         )}
                       </div>
                     </div>
                  )}

                  {actionType === "counter" && (
                    <div id="counter-offer-form" className="space-y-6">
                      <div>
                        <Label htmlFor="payment_type">Payment Type *</Label>
                        <Select value={responseData.payment_type} onValueChange={(value) => handleInputChange("payment_type", value)}>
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
                        {responseData.payment_type === "hourly" ? (
                          <div>
                            <Label htmlFor="proposed_rate">Proposed Rate ($/hour) *</Label>
                            <Input
                              id="proposed_rate"
                              type="number"
                              step="0.01"
                              value={responseData.proposed_rate}
                              onChange={(e) => handleInputChange("proposed_rate", e.target.value)}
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
                              value={responseData.fixed_price_amount}
                              onChange={(e) => handleInputChange("fixed_price_amount", e.target.value)}
                              placeholder="10000.00"
                            />
                          </div>
                        )}
                        
                        <div>
                          <Label htmlFor="estimated_hours">
                            {responseData.payment_type === "hourly" ? "Estimated Hours *" : "Estimated Hours"}
                          </Label>
                          <Input
                            id="estimated_hours"
                            type="number"
                            value={responseData.estimated_hours}
                            onChange={(e) => handleInputChange("estimated_hours", e.target.value)}
                            placeholder="40"
                          />
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="payment_terms">Payment Terms</Label>
                        <Select value={responseData.payment_terms} onValueChange={(value) => handleInputChange("payment_terms", value)}>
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
                            value={responseData.proposed_start_date}
                            onChange={(e) => handleInputChange("proposed_start_date", e.target.value)}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="estimated_delivery_date">Estimated Delivery Date</Label>
                          <Input
                            id="estimated_delivery_date"
                            type="date"
                            value={responseData.estimated_delivery_date}
                            onChange={(e) => handleInputChange("estimated_delivery_date", e.target.value)}
                          />
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="counter_terms">Counter Terms & Conditions</Label>
                        <Textarea
                          id="counter_terms"
                          value={responseData.counter_terms}
                          onChange={(e) => handleInputChange("counter_terms", e.target.value)}
                          placeholder="Any modifications to the original terms, payment conditions, or additional requirements..."
                          className="min-h-[100px]"
                        />
                      </div>

                      <div>
                        <Label htmlFor="special_requirements">Special Requirements</Label>
                        <Textarea
                          id="special_requirements"
                          value={responseData.special_requirements}
                          onChange={(e) => handleInputChange("special_requirements", e.target.value)}
                          placeholder="Any special requirements, additional resources needed, or clarifications required..."
                          className="min-h-[100px]"
                        />
                      </div>
                    </div>
                  )}

                  {actionType && (
                    <div className="flex justify-end gap-4">
                      <Button
                        variant="outline"
                        onClick={() => navigate(`/jobs/${jobId}`)}
                        disabled={submitting}
                      >
                        Cancel
                      </Button>
                      
                      {actionType === "accept" ? (
                        <Button
                          onClick={handleAcceptJob}
                          disabled={submitting}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          {submitting ? "Accepting..." : "Accept Job"}
                        </Button>
                      ) : (
                        <Button
                          onClick={handleSubmitCounter}
                          disabled={submitting}
                          className="bg-primary hover:bg-primary/90"
                        >
                          <Send className="h-4 w-4 mr-2" />
                          {submitting ? "Submitting..." : "Submit Counter-Offer"}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobResponse;
