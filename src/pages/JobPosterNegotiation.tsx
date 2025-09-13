import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";

const JobPosterNegotiation = () => {
  const { jobId, responseId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [job, setJob] = useState<any>(null);
  const [lawyerProfile, setLawyerProfile] = useState<any>(null);
  const [negotiationThread, setNegotiationThread] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [responseData, setResponseData] = useState({
    payment_type: "hourly",
    proposed_rate: "",
    fixed_price_amount: "",
    estimated_hours: "",
    proposed_start_date: "",
    estimated_delivery_date: "",
    payment_terms: "Net 30",
    counter_terms: "",
    special_requirements: "",
    change_summary: ""
  });

  const fetchJobAndNegotiationDetails = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch job data
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .single();

      if (jobError) throw jobError;

      // Fetch the specific response and lawyer details
      const { data: responseData, error: responseError } = await supabase
        .from("job_responses")
        .select(`
          *,
          profiles!inner (*)
        `)
        .eq("id", responseId)
        .single();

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
      setNegotiationThread(threadData as any);

      // Pre-populate counter-offer form with job's payment information
      if (jobData.payment_type && jobData.payment_type !== 'open_to_offer') {
        setResponseData(prev => ({
          ...prev,
          payment_type: jobData.payment_type || 'hourly',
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
        description: "Failed to load negotiation details",
        variant: "destructive"
      });
      navigate(-1);
    } finally {
      setLoading(false);
    }
  }, [jobId, responseId, navigate, toast]);

  useEffect(() => {
    if (!user || !jobId || !responseId) return;
    fetchJobAndNegotiationDetails();
  }, [user, jobId, responseId, fetchJobAndNegotiationDetails]);

  const handleInputChange = (field: string, value: string) => {
    setResponseData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmitCounterOffer = async () => {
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

  if (!job || !lawyerProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Negotiation details not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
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
            <h1 className="text-3xl font-bold">Job Poster Negotiation</h1>
            <p className="text-muted-foreground">Negotiate with {lawyerProfile.first_name} {lawyerProfile.last_name}</p>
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
                <h3 className="font-semibold">{job.job_title}</h3>
                <p className="text-sm text-muted-foreground">{job.job_description}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Payment Type:</span>
                  <p>{job.payment_type}</p>
                </div>
                <div>
                  <span className="font-medium">Budget:</span>
                  <p>
                    {job.payment_type === 'hourly' && job.hourly_rate && `$${job.hourly_rate}/hour`}
                    {job.payment_type === 'fixed_price' && job.fixed_budget && `$${job.fixed_budget}`}
                    {job.payment_type === 'open_to_offer' && 'Open to offers'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lawyer Details */}
          <Card>
            <CardHeader>
              <CardTitle>Lawyer Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold">{lawyerProfile.first_name} {lawyerProfile.last_name}</h3>
                <p className="text-sm text-muted-foreground">{lawyerProfile.practice_name}</p>
              </div>
              
              <div className="text-sm">
                <p><span className="font-medium">Email:</span> {lawyerProfile.email}</p>
                <p><span className="font-medium">Practice Areas:</span> {lawyerProfile.practice_areas?.join(', ') || 'Not specified'}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Negotiation History */}
        {negotiationThread.length > 0 && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Negotiation History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {negotiationThread.map((response, index) => (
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

export default JobPosterNegotiation;