import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { JobResponse } from "@/types/jobResponse";

const useJobResponses = (jobId: string | undefined) => {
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

      // Fetch negotiation threads with their current active responses
      const { data: threadsData, error: threadsError } = await supabase
        .from("negotiation_threads")
        .select(`
          *,
          current_active_response:job_responses!negotiation_threads_current_active_response_id_fkey (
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
          )
        `)
        .eq("job_id", jobId)
        .eq("thread_status", "negotiating");

      if (threadsError) throw threadsError;

      // Fetch direct job responses that are not part of a negotiation thread yet
      const { data: directResponses, error: directResponsesError } = await supabase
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
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (directResponsesError) throw directResponsesError;

      // Get IDs of responses that are already in negotiation threads
      const threadResponseIds = new Set(
        (threadsData || [])
          .map(thread => thread.current_active_response?.id)
          .filter(Boolean)
      );

      // Filter direct responses to exclude those already in threads
      const newDirectResponses = (directResponses || []).filter(
        response => !threadResponseIds.has(response.id)
      );

      const processedResponses: JobResponse[] = [];
      
      // Process responses from negotiation threads
      for (const thread of threadsData || []) {
        if (!thread.current_active_response) continue;

        // Fetch all responses in this thread for history
        const { data: threadResponses, error: threadResponsesError } = await supabase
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
          .eq("lawyer_id", thread.lawyer_id)
          .order("negotiation_round", { ascending: true });

        if (threadResponsesError) throw threadResponsesError;

        const currentResponse = thread.current_active_response;
        
        // Determine negotiation status based on whose turn it is and thread status
        let negotiationStatus = "new_response";
        if (currentResponse.status === "accepted") {
          negotiationStatus = "accepted";
        } else if (currentResponse.status === "rejected") {
          negotiationStatus = "rejected";
        } else if (thread.whose_turn === "job_poster") {
          negotiationStatus = "awaiting_your_response";
        } else if (thread.whose_turn === "lawyer") {
          negotiationStatus = "awaiting_lawyer_response";
        }

        // Add negotiation metadata to the response
        const processedResponse = {
          ...currentResponse,
          negotiationThread: threadResponses || [],
          negotiationStatus,
          threadCount: threadResponses?.length || 1,
          whose_turn: thread.whose_turn
        } as JobResponse & { 
          negotiationThread: JobResponse[];
          negotiationStatus: string;
          threadCount: number;
          whose_turn: string;
        };

        processedResponses.push(processedResponse);
      }

      // Process direct responses (not in negotiation threads yet)
      for (const response of newDirectResponses) {
        const processedResponse = {
          ...response,
          negotiationThread: [response],
          negotiationStatus: "new_response",
          threadCount: 1,
          whose_turn: "job_poster"
        } as JobResponse & { 
          negotiationThread: JobResponse[];
          negotiationStatus: string;
          threadCount: number;
          whose_turn: string;
        };

        processedResponses.push(processedResponse);
      }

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

export { useJobResponses };