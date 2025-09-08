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
import Navigation from "@/components/Navigation";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName, getProfileLink } from "@/utils/displayHelpers";
import { Job } from "@/types/domains/job.types";
import { User as Profile } from "@/types/domains/user.types";
import { JobResponse } from "@/types/domains/negotiation.types";

const JobPosterNegotiation = () => {
  const { jobId, responseId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [lawyerProfile, setLawyerProfile] = useState<Profile | null>(null);
  const [negotiationThread, setNegotiationThread] = useState<JobResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionType, setActionType] = useState<"counter" | null>(null);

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
    if (!user || !jobId || !responseId) return;
    fetchJobAndNegotiationDetails();
  }, [user, jobId, responseId, fetchJobAndNegotiationDetails]);

  const fetchJobAndNegotiationDetails = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch job data
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .single<Job>();

      if (jobError) throw jobError;

      // Fetch the specific response and lawyer details
      const { data: responseData, error: responseError } = await supabase
        .from("job_responses")
        .select(`
          *,
          profiles!inner (*)
        `)
        .eq("id", responseId)
        .single<JobResponse & { profiles: Profile }>();

      if (responseError) throw responseError;

      // Fetch negotiation thread for this lawyer and job
      const { data: threadData, error: threadError } = await supabase
        .from("job_responses")
        .select("*")
        .eq("job_id", jobId)
        .eq("lawyer_id", responseData.lawyer_id)
        .order("created_at", { ascending: true });

      if (threadError) throw threadError;

      setJob(jobData);
      setLawyerProfile(responseData.profiles);
      setNegotiationThread(threadData);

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
      console.error("Error fetching job and negotiation details:", error);
      toast({
        title: "Error",
        description: "Failed to load job and negotiation details",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }, [jobId, responseId, toast]);

  const handleInputChange = (field: string, value: string) => {
    setResponseData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmitCounter = async () => {
    if (!jobId || !responseId || !lawyerProfile?.id) return;

    // Validate required fields for counter-offer
    if (responseData.payment_type === "hourly" && !responseData.proposed_rate) {
      toast({
        title: "Missing Information",
        description: "Please provide a proposed hourly rate",
        variant: "destructive"
      });
      return;
    }

    if (responseData.payment_type === "fixed_price" && !responseData.fixed_price_amount) {
      toast({
        title: "Missing Information",
        description: "Please provide a fixed price amount",
        variant: "destructive"
      });
      return;
    }

    setSubmitting(true);

    try {
      // Use the new atomic RPC for counter-offers
      const { data: counterResponseId, error: rpcError } = await supabase.rpc('submit_counter_offer', {
        p_parent_response_id: responseId,
        p_payment_type: responseData.payment_type,
        p_proposed_rate: responseData.payment_type === "hourly" ? parseFloat(responseData.proposed_rate) : null,
        p_fixed_price_amount: responseData.payment_type === "fixed_price" ? parseFloat(responseData.fixed_price_amount) : null,
        p_payment_terms: responseData.payment_terms,
        p_estimated_hours: parseInt(responseData.estimated_hours) || null,
        p_proposed_start_date: responseData.proposed_start_date || null,
        p_estimated_delivery_date: responseData.estimated_delivery_date || null,
        p_counter_terms: responseData.counter_terms || null,
        p_special_requirements: responseData.special_requirements || null,
        p_change_summary: "Job poster counter-offer with updated terms"
      });

      if (rpcError) throw rpcError;

      toast({
        title: "Counter-Offer Submitted",
        description: "Your counter-offer has been sent to the lawyer"
      });

      navigate(`/jobs/${jobId}`);
    } catch (error) {
      console.error("Error submitting counter-offer:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit counter-offer",
        variant: "destructive"
      });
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
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Loading negotiation details...</div>
        </div>
      </div>
    );
  }

  if (!job || !lawyerProfile) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Job or lawyer not found</div>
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
              Back to Responses
            </Button>
            <div className="flex items-center gap-3">
              <ProfileImage
                src={lawyerProfile.profile_picture}
                alt={`${getDisplayName(lawyerProfile)} profile picture`}
                fallbackText={getDisplayName(lawyerProfile)}
                size="lg"
                onClick={() => {
                  const userId = getProfileLink(lawyerProfile);
                  if (userId) navigate(`/members/${userId}`);
                }}
              />
              <div>
                <h1 className="text-3xl font-bold">
                  Negotiation with{' '}
                  {getProfileLink(lawyerProfile) ? (
                    <button
                      onClick={() => navigate(`/members/${getProfileLink(lawyerProfile)}`)}
                      className="hover:text-primary transition-colors"
                    >
                      {getDisplayName(lawyerProfile)}
                    </button>
                  ) : (
                    <span>{getDisplayName(lawyerProfile)}</span>
                  )}
                </h1>
                <p className="text-muted-foreground">Review and respond to counter-offers</p>
                {lawyerProfile.practice_name && (
                  <p className="text-sm text-muted-foreground">{lawyerProfile.practice_name}</p>
                )}
              </div>
            </div>
          </div>

          {/* Job Summary with Updated Payment Display */}
          {job && (
            <div className="bg-muted/50 p-4 rounded-lg mb-6">
              <h3 className="font-medium mb-3">Job Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Type:</span>
                  <span className="font-medium">
                    {job.payment_type === 'hourly' ? 'Hourly Rate' : 
                     job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Your Budget:</span>
                  <span className="font-medium">
                    {job.payment_type === 'hourly' && job.hourly_rate 
                      ? `$${job.hourly_rate}/hour`
                      : job.payment_type === 'fixed_price' && job.fixed_budget
                      ? `$${job.fixed_budget.toLocaleString()}`
                      : 'Open to offers'}
                  </span>
                </div>
                {job.payment_terms && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Payment Terms:</span>
                    <span className="font-medium">{job.payment_terms}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Negotiation Thread */}
          <div className="space-y-6">
            {negotiationThread.map((response, index) => (
              <Card key={response.id}>
                <CardHeader>
                  <CardTitle>
                    {response.response_type === "counter_offer" ? "Counter Offer" : "Initial Offer"}
                  </CardTitle>
                  <CardDescription>
                    {new Date(response.created_at).toLocaleDateString()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Payment Type</Label>
                      <Input type="text" value={response.payment_type} readOnly />
                    </div>
                    {response.payment_type === "hourly" ? (
                      <div>
                        <Label>Proposed Rate ($/hour)</Label>
                        <Input type="text" value={response.proposed_rate} readOnly />
                      </div>
                    ) : (
                      <div>
                        <Label>Fixed Price Amount ($)</Label>
                        <Input type="text" value={response.fixed_price_amount} readOnly />
                      </div>
                    )}
                  </div>
                  <div>
                    <Label>Payment Terms</Label>
                    <Input type="text" value={response.payment_terms} readOnly />
                  </div>
                  <div>
                    <Label>Counter Terms & Conditions</Label>
                    <Textarea value={response.counter_terms} readOnly className="min-h-[100px]" />
                  </div>
                  <div>
                    <Label>Special Requirements</Label>
                    <Textarea value={response.special_requirements} readOnly className="min-h-[100px]" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Counter Offer Form */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Submit Your Counter Offer</CardTitle>
              <CardDescription>Propose different terms for this job</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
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

              <div className="flex justify-end gap-4">
                <Button
                  variant="outline"
                  onClick={() => navigate(`/jobs/${jobId}/responses`)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitCounter}
                  disabled={submitting}
                >
                  <Send className="h-4 w-4 mr-2" />
                  {submitting ? "Submitting..." : "Submit Counter-Offer"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default JobPosterNegotiation;
