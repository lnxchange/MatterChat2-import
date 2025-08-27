import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const RedirectToCorrectNegotiation = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const redirectToCorrectPath = async () => {
      if (!jobId) {
        navigate("/jobs");
        return;
      }

      try {
        // Try to find the most recent response for this job and current user
        const { data: responses, error } = await supabase
          .from('job_responses')
          .select('id')
          .eq('job_id', jobId)
          .eq('lawyer_id', (await supabase.auth.getUser()).data.user?.id)
          .order('created_at', { ascending: false })
          .limit(1);

        if (error || !responses || responses.length === 0) {
          // If no response found, redirect to job details
          navigate(`/jobs/${jobId}`);
        } else {
          // Redirect to the correct negotiation path
          navigate(`/jobs/${jobId}/respond/${responses[0].id}`);
        }
      } catch (error) {
        console.error('Error finding negotiation:', error);
        navigate(`/jobs/${jobId}`);
      }
    };

    redirectToCorrectPath();
  }, [jobId, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
        <p className="mt-4 text-muted-foreground">Redirecting to negotiation...</p>
      </div>
    </div>
  );
};

export default RedirectToCorrectNegotiation;