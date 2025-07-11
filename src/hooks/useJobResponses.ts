import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface JobResponse {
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
  negotiationStatus?: string;
  threadCount?: number;
  negotiationThread?: JobResponse[];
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

export const useJobResponses = (jobId: string | undefined) => {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [job, setJob] = useState<any>(null);
  const [responses, setResponses] = useState<JobResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingResponse, setProcessingResponse] = useState<string | null>(null);

  const fetchJobAndResponses = async () => {
    if (!user || !jobId) return;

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
      return { error: error };
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobAndResponses();
  }, [user, jobId]);

  return {
    job,
    responses,
    loading,
    processingResponse,
    setProcessingResponse,
    refetch: fetchJobAndResponses
  };
};