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
          current_active_response:job_responses!negotiation_threads_current_active_response_id_fkey (*)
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
          .select("*")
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
          .select("*")
          .eq("job_id", jobId)
          .eq("is_active", true)
          .not("lawyer_id", "in", `(${lawyerIdArray.map(id => `"${id}"`).join(",")})`)
          .order("created_at", { ascending: false });
        
        if (error && error.code !== 'PGRST116') throw error;
        directResponses = data || [];
      }

      // Build profile map for all involved lawyers
      const lawyerIds = new Set<string>();
      (threadsData || []).forEach((t: any) => {
        if (t.lawyer_id) lawyerIds.add(t.lawyer_id);
        if (t.current_active_response?.lawyer_id) lawyerIds.add(t.current_active_response.lawyer_id);
      });
      (directResponses || []).forEach((r: any) => {
        if (r.lawyer_id) lawyerIds.add(r.lawyer_id);
      });

      let profilesMap: Record<string, any> = {};
      if (lawyerIds.size > 0) {
        // Fix: Fetch profiles by user_id (not id) since lawyer_id contains auth user IDs
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, user_id, first_name, last_name, practice_areas, rating_score, review_count, practice_description, profile_picture, display_name, practice_name, email')
          .in('user_id', Array.from(lawyerIds));
        (profilesData || []).forEach((p: any) => {
          // Map by user_id for correct joins
          profilesMap[p.user_id] = p;
        });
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

        // Attach profile to response and add negotiation metadata
        const responseWithProfile = {
          ...currentResponse,
          profiles: profilesMap[currentResponse.lawyer_id] || {
            id: currentResponse.lawyer_id,
            user_id: '',
            first_name: '',
            last_name: '',
            practice_areas: [],
            rating_score: 0,
            review_count: 0,
            practice_description: '',
            profile_picture: '',
            display_name: '',
            practice_name: '',
            email: ''
          }
        };

        const processedResponse = {
          ...responseWithProfile,
          negotiationStatus,
          threadCount: threadResponseCount?.length || 1,
          whose_turn: thread.whose_turn,
          // Add view negotiation flag for responses in active negotiation
          showViewNegotiation: thread.thread_status === "negotiating" && threadResponseCount?.length > 1
        } as JobResponse & { 
          negotiationStatus: string;
          threadCount: number;
          whose_turn: string;
          showViewNegotiation?: boolean;
        };

        processedResponses.push(processedResponse);
      }

      // Process direct responses (lawyers who haven't started negotiation threads yet)
      for (const response of directResponses || []) {
        const responseWithProfile = {
          ...response,
          profiles: profilesMap[response.lawyer_id] || {
            id: response.lawyer_id,
            user_id: '',
            first_name: '',
            last_name: '',
            practice_areas: [],
            rating_score: 0,
            review_count: 0,
            practice_description: '',
            profile_picture: '',
            display_name: '',
            practice_name: '',
            email: ''
          }
        };
        const processedResponse = {
          ...responseWithProfile,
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