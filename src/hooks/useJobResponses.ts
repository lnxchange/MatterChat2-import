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
        .in("thread_status", ["negotiating", "accepted"]);

      if (threadsError) throw threadsError;

      // Get all lawyer IDs that have negotiation threads
      const lawyersWithThreads = new Set(
        (threadsData || []).map(thread => thread.lawyer_id).filter(Boolean)
      );

      // Fetch direct job responses that are NOT part of any negotiation thread
      let directResponses = [];
      
      if (lawyersWithThreads.size === 0) {
        // If no negotiation threads exist, get all active responses
        const { data, error } = await supabase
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
        
        if (error) throw error;
        directResponses = data || [];
      } else {
        // If negotiation threads exist, exclude those lawyers
        const lawyerIdArray = Array.from(lawyersWithThreads);
        const { data, error } = await supabase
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
          .not("lawyer_id", "in", `(${lawyerIdArray.map(id => `"${id}"`).join(",")})`)
          .order("created_at", { ascending: false });
        
        if (error && error.code !== 'PGRST116') throw error;
        directResponses = data || [];
      }

      const processedResponses: JobResponse[] = [];
      
      // Process responses from negotiation threads (current active position only)
      for (const thread of threadsData || []) {
        if (!thread.current_active_response) continue;

        const currentResponse = thread.current_active_response;
        
        // Determine negotiation status based on thread status first, then whose turn
        let negotiationStatus = "new_response";
        if (thread.thread_status === "accepted") {
          negotiationStatus = "accepted_awaiting_finalization";
        } else if (currentResponse.status === "accepted") {
          negotiationStatus = "accepted";
        } else if (currentResponse.status === "rejected") {
          negotiationStatus = "rejected";
        } else if (thread.whose_turn === "job_poster") {
          negotiationStatus = "awaiting_your_response";
        } else if (thread.whose_turn === "lawyer") {
          negotiationStatus = "awaiting_lawyer_response";
        }

        // Get total count of responses in this thread for display
        const { data: threadResponseCount } = await supabase
          .from("job_responses")
          .select("id", { count: "exact" })
          .eq("job_id", jobId)
          .eq("lawyer_id", thread.lawyer_id);

        // Add negotiation metadata to the response
        const processedResponse = {
          ...currentResponse,
          negotiationStatus,
          threadCount: threadResponseCount?.length || 1,
          whose_turn: thread.whose_turn
        } as JobResponse & { 
          negotiationStatus: string;
          threadCount: number;
          whose_turn: string;
        };

        processedResponses.push(processedResponse);
      }

      // Process direct responses (lawyers who haven't started negotiation threads yet)
      for (const response of directResponses || []) {
        const processedResponse = {
          ...response,
          negotiationStatus: "new_response",
          threadCount: 1,
          whose_turn: "job_poster"
        } as JobResponse & { 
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