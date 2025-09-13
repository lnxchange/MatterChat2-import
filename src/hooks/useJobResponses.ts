import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { responseAdapter } from "@/lib/adapters/responseAdapter";
import type { Job } from "@/types/domains/job.types";
import type { JobResponse, JobResponseWithLawyer, NegotiationThread } from "@/types/domains/negotiation.types";
import type { User as Profile } from "@/types/domains/user.types";

const useJobResponses = (jobId: string | undefined) => {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [job, setJob] = useState<Job | null>(null);
  const [responses, setResponses] = useState<JobResponseWithLawyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingResponse, setProcessingResponse] = useState<string | null>(null);

  const fetchJobAndResponses = useCallback(async () => {
    if (!user || !jobId) return;

    try {
      // Fetch job data
      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .single<Job>();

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
        .single<{id: string}>();

      if (profileError) throw profileError;

      // Fetch negotiation threads with their current active responses
      const { data: threadsData, error: threadsError } = await supabase
        .from("negotiation_threads")
        .select(`
          *,
          current_active_response:job_responses!negotiation_threads_current_active_response_id_fkey (*)
        `)
        .eq("job_id", jobId)
        .in("thread_status", ["negotiating", "accepted"])
        .returns<(NegotiationThread & { current_active_response: JobResponse | null })[]>();

      if (threadsError) throw threadsError;

      // Get all lawyer IDs that have negotiation threads
      const lawyersWithThreads = new Set(
        (threadsData || []).map(thread => thread.lawyer_id).filter(Boolean)
      );

      // Fetch direct job responses that are NOT part of any negotiation thread
      let directResponses: JobResponse[] = [];
      
      if (lawyersWithThreads.size === 0) {
        // If no negotiation threads exist, get all active responses
        const { data, error } = await supabase
          .from("job_responses")
          .select("*")
          .eq("job_id", jobId)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .returns<JobResponse[]>();
        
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
          .order("created_at", { ascending: false })
          .returns<JobResponse[]>();
        
        if (error && error.code !== 'PGRST116') throw error;
        directResponses = data || [];
      }

      // Build profile map for all involved lawyers
      const lawyerIds = new Set<string>();
      (threadsData || []).forEach((t) => {
        if (t.lawyer_id) lawyerIds.add(t.lawyer_id);
        if (t.current_active_response?.lawyer_id) lawyerIds.add(t.current_active_response.lawyer_id);
      });
      (directResponses || []).forEach((r) => {
        if (r.lawyer_id) lawyerIds.add(r.lawyer_id);
      });

      const profilesMap: Record<string, Profile> = {};
      if (lawyerIds.size > 0) {
        // Fix: Fetch profiles by user_id (not id) since lawyer_id contains auth user IDs
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, user_id, first_name, last_name, practice_areas, rating_score, review_count, practice_description, profile_picture, display_name, practice_name, email')
          .in('user_id', Array.from(lawyerIds));
        (profilesData as unknown as Profile[] || []).forEach((p: Profile) => {
          // Map by user_id for correct joins
          profilesMap[p.user_id] = p;
        });
      }

      const processedResponses: JobResponseWithLawyer[] = [];
      
      // Process responses from negotiation threads (current active position only)
      for (const thread of threadsData || []) {
        if (!thread.current_active_response) continue;

        const currentResponse = thread.current_active_response;
        const lawyer = profilesMap[currentResponse.lawyer_id];
        
        if (!lawyer) continue;

        // Convert using adapter
        const processedResponse = responseAdapter.toDomain(currentResponse, [thread], lawyer);
        processedResponses.push(processedResponse);
      }

      // Process direct responses (lawyers who haven't started negotiation threads yet)
      for (const response of directResponses || []) {
        const lawyer = profilesMap[response.lawyer_id];
        if (!lawyer) continue;

        // Convert using adapter
        const processedResponse = responseAdapter.toDomain(response, [], lawyer);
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
  }, [user, jobId, toast]);

  useEffect(() => {
    fetchJobAndResponses();
  }, [user, jobId, fetchJobAndResponses]);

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