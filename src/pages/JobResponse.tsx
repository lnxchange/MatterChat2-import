import { useState, useCallback, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";

const JobResponse = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [job, setJob] = useState<any>(null);
  const [jobPoster, setJobPoster] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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

      setJob(jobData as any);
      setJobPoster(posterData);
      setProfile(profileData);

    } catch (error) {
      console.error("Error fetching job details:", error);
      toast({
        title: "Error",
        description: "Failed to load job details",
        variant: "destructive"
      });
      navigate("/jobs");
    } finally {
      setLoading(false);
    }
  }, [jobId, user, navigate, toast]);

  useEffect(() => {
    if (!user || !jobId) return;
    fetchJobDetails();
  }, [user, jobId, fetchJobDetails]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!job || !jobPoster) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Job not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/jobs')}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>

        <Card>
          <CardHeader>
            <CardTitle>Respond to Job: {job.job_title}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold">Job Description</h3>
                <p className="text-muted-foreground">{job.job_description}</p>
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

              <div className="pt-4 border-t">
                <h4 className="font-medium mb-2">Job Poster Information</h4>
                <p className="text-sm">
                  <span className="font-medium">Posted by:</span> {jobPoster.first_name} {jobPoster.last_name}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Practice:</span> {jobPoster.practice_name || 'Not specified'}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Contact:</span> {jobPoster.email || 'Not available'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default JobResponse;