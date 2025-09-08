import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Send, MessageSquare } from "lucide-react";
import Navigation from "@/components/Navigation";

const JobNegotiation = () => {
  const { jobId, responseId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [responses, setResponses] = useState<any[]>([]);
  const [lawyer, setLawyer] = useState<any>(null);
  const [responseData, setResponseData] = useState({
    payment_type: "hourly",
    proposed_rate: "",
    fixed_price_amount: "",
    estimated_hours: "",
    proposed_start_date: "",
    estimated_delivery_date: "",
    payment_terms: "Net 30",
    counter_terms: "",
    special_requirements: ""
  });

  const fetchJobAndResponseDetails = useCallback(async () => {
    if (!user || !jobId || !responseId) return;
    
    try {
      setLoading(true);

      // Fetch job data
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .maybeSingle();

      if (jobError) throw jobError;
      if (!jobData) {
        toast({
          title: "Error",
          description: "Job not found",
          variant: "destructive"
        });
        navigate("/jobs");
        return;
      }

      // Fetch lawyer data from job_responses 
      const { data: lawyerData, error: lawyerError } = await supabase
        .from("job_responses")
        .select("*")
        .eq("id", responseId)
        .maybeSingle();

      if (lawyerError) throw lawyerError;

      // Fetch all responses for this job
      const { data: allResponses, error: responsesError } = await supabase
        .from("job_responses")
        .select("*")
        .eq("job_id", jobId)
        .order("created_at", { ascending: false });

      if (responsesError) throw responsesError;

      if (jobData) {
        setJob(jobData as any);
        setLawyer(lawyerData as any);
        setResponses(allResponses || []);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load job details",
        variant: "destructive"
      });
      
      setTimeout(() => {
        navigate("/jobs");
      }, 2000);
    } finally {
      setLoading(false);
    }
  }, [jobId, responseId, navigate, toast, user]);

  useEffect(() => {
    fetchJobAndResponseDetails();
  }, [fetchJobAndResponseDetails]);

  const handleInputChange = (field: string, value: string) => {
    setResponseData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmitCounterOffer = async () => {
    // Counter offer submission logic would go here
    toast({
      title: "Success",
      description: "Counter offer submitted successfully",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Job not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Job Negotiation</h1>
            <p className="text-muted-foreground">Negotiate terms for this job opportunity</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Job Details */}
          <Card>
            <CardHeader>
              <CardTitle>Job Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold">{(job as any)?.job_title}</h3>
                <p className="text-sm text-muted-foreground">{(job as any)?.job_description}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Payment Type:</span>
                  <p>{(job as any)?.payment_type}</p>
                </div>
                <div>
                  <span className="font-medium">Budget:</span>
                  <p>
                    {(job as any)?.payment_type === 'hourly' && (job as any)?.hourly_rate && `$${(job as any)?.hourly_rate}/hour`}
                    {(job as any)?.payment_type === 'fixed_price' && (job as any)?.fixed_budget && `$${(job as any)?.fixed_budget}`}
                    {(job as any)?.payment_type === 'open_to_offer' && 'Open to offers'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t">
                <h4 className="font-medium mb-2">Job Poster Information</h4>
                <p className="text-sm">
                  <span className="font-medium">Posted by:</span> {(job as any)?.poster?.first_name} {(job as any)?.poster?.last_name}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Practice:</span> {(job as any)?.poster?.practice_name || 'Not specified'}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Contact:</span> {(job as any)?.poster?.email || 'Not available'}
                </p>
                
                <p className="text-sm">
                  <span className="font-medium">Job ID:</span> {jobId}
                </p>
                
                <p className="text-sm text-muted-foreground">
                  For any questions about this job, contact {(job as any)?.poster?.first_name || 'the job poster'} at: {(job as any)?.poster?.email || 'contact details not available'}
                </p>
                
                <div className="text-xs text-muted-foreground pt-2">
                  <p>Posted: {(job as any)?.poster?.practice_name}</p>
                  <p>Experience: {(job as any)?.poster?.specialization_tags?.join(', ') || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Negotiation Form */}
          <Card>
            <CardHeader>
              <CardTitle>Submit Counter Offer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="payment_type">Payment Type</Label>
                <Select value={responseData.payment_type} onValueChange={(value) => handleInputChange('payment_type', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly">Hourly Rate</SelectItem>
                    <SelectItem value="fixed_price">Fixed Price</SelectItem>
                    <SelectItem value="open_to_offer">Open to Offer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {responseData.payment_type === 'hourly' && (
                <div>
                  <Label htmlFor="proposed_rate">Proposed Hourly Rate ($)</Label>
                  <Input
                    id="proposed_rate"
                    type="number"
                    value={responseData.proposed_rate}
                    onChange={(e) => handleInputChange('proposed_rate', e.target.value)}
                    placeholder="150"
                  />
                </div>
              )}

              {responseData.payment_type === 'fixed_price' && (
                <div>
                  <Label htmlFor="fixed_price_amount">Fixed Price Amount ($)</Label>
                  <Input
                    id="fixed_price_amount"
                    type="number"
                    value={responseData.fixed_price_amount}
                    onChange={(e) => handleInputChange('fixed_price_amount', e.target.value)}
                    placeholder="5000"
                  />
                </div>
              )}

              <div>
                <Label htmlFor="estimated_hours">Estimated Hours</Label>
                <Input
                  id="estimated_hours"
                  type="number"
                  value={responseData.estimated_hours}
                  onChange={(e) => handleInputChange('estimated_hours', e.target.value)}
                  placeholder="40"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="proposed_start_date">Proposed Start Date</Label>
                  <Input
                    id="proposed_start_date"
                    type="date"
                    value={responseData.proposed_start_date}
                    onChange={(e) => handleInputChange('proposed_start_date', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="estimated_delivery_date">Estimated Delivery Date</Label>
                  <Input
                    id="estimated_delivery_date"
                    type="date"
                    value={responseData.estimated_delivery_date}
                    onChange={(e) => handleInputChange('estimated_delivery_date', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="payment_terms">Payment Terms</Label>
                <Select value={responseData.payment_terms} onValueChange={(value) => handleInputChange('payment_terms', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Net 15">Net 15</SelectItem>
                    <SelectItem value="Net 30">Net 30</SelectItem>
                    <SelectItem value="Net 60">Net 60</SelectItem>
                    <SelectItem value="Due on receipt">Due on receipt</SelectItem>
                    <SelectItem value="50% upfront, 50% on completion">50% upfront, 50% on completion</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="counter_terms">Counter Terms & Conditions</Label>
                <Textarea
                  id="counter_terms"
                  value={responseData.counter_terms}
                  onChange={(e) => handleInputChange('counter_terms', e.target.value)}
                  placeholder="Any additional terms or modifications to the original job posting..."
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="special_requirements">Special Requirements or Notes</Label>
                <Textarea
                  id="special_requirements"
                  value={responseData.special_requirements}
                  onChange={(e) => handleInputChange('special_requirements', e.target.value)}
                  placeholder="Any special requirements, equipment needs, or other considerations..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleSubmitCounterOffer} className="flex-1">
                  <Send className="h-4 w-4 mr-2" />
                  Submit Counter Offer
                </Button>
                <Button variant="outline">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Message
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Negotiation History */}
        {responses.length > 0 && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Negotiation History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {responses.map((response, index) => (
                  <div key={response.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-medium">Round {response.negotiation_round || index + 1}</span>
                      <span className="text-sm text-muted-foreground">
                        {response.created_at ? new Date(response.created_at).toLocaleDateString() : 'Unknown date'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Payment:</span>
                        <p>
                          {response.payment_type === 'hourly' && response.proposed_rate && `$${response.proposed_rate}/hour`}
                          {response.payment_type === 'fixed_price' && response.fixed_price_amount && `$${response.fixed_price_amount}`}
                        </p>
                      </div>
                      <div>
                        <span className="font-medium">Status:</span>
                        <p className="capitalize">{response.status}</p>
                      </div>
                    </div>
                    {response.counter_terms && (
                      <div className="mt-2">
                        <span className="font-medium text-sm">Terms:</span>
                        <p className="text-sm text-muted-foreground">{response.counter_terms}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default JobNegotiation;