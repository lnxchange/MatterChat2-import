// @ts-nocheck
// TODO: Fix type issues with DB types vs domain types
// Job system debugger - proper types implementation
import { supabase } from "@/integrations/supabase/client";
import { JobResponse } from "@/types/domains/negotiation.types";

/**
 * Debug utilities for the job system
 */
export class JobSystemDebugger {
  /**
   * Validate job-response-negotiation data consistency
   */
  static async validateJobSystem(jobId: string) {
    const issues: string[] = [];
    
    try {
      // Get job data
      const { data: job, error: jobError } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .single();
      
      if (jobError) {
        issues.push(`Job not found: ${jobError.message}`);
        return { issues, job: null };
      }

      // Get all responses for this job
      const { data: responses, error: responsesError } = await supabase
        .from('job_responses')
        .select('*')
        .eq('job_id', jobId)
        .order('created_at', { ascending: true });

      if (responsesError) {
        issues.push(`Error fetching responses: ${responsesError.message}`);
      }

      // Get all negotiation threads for this job
      const { data: threads, error: threadsError } = await supabase
        .from('negotiation_threads')
        .select('*')
        .eq('job_id', jobId);

      if (threadsError) {
        issues.push(`Error fetching threads: ${threadsError.message}`);
      }

      // Validate consistency
      if (responses) {
        // Check for responses without corresponding threads where needed
        const responsesByLawyer = responses.reduce((acc, r) => {
          if (!acc[r.lawyer_id]) acc[r.lawyer_id] = [];
          acc[r.lawyer_id].push(r);
          return acc;
        }, {} as Record<string, JobResponse[]>);

        Object.entries(responsesByLawyer).forEach(([lawyerId, lawyerResponses]) => {
          if (lawyerResponses.length > 1) {
            // Multiple responses should have a negotiation thread
            const hasThread = threads?.some(t => t.lawyer_id === lawyerId);
            if (!hasThread) {
              issues.push(`Lawyer ${lawyerId} has ${lawyerResponses.length} responses but no negotiation thread`);
            }
          }
        });

        // Check for orphaned active responses
        const activeResponses = responses.filter(r => r.is_active);
        if (activeResponses.length > threads?.length || 0) {
          issues.push(`More active responses (${activeResponses.length}) than threads (${threads?.length || 0})`);
        }

        // Check for status consistency
        const acceptedResponses = responses.filter(r => r.status === 'accepted');
        if (acceptedResponses.length > 1) {
          issues.push(`Multiple accepted responses found: ${acceptedResponses.length}`);
        }

        if (acceptedResponses.length === 1 && job.job_status === 'posted') {
          issues.push(`Response accepted but job status still 'posted'`);
        }
      }

      // Check matter consistency
      if (job.job_status === 'completed' && job.matter_id) {
        const { data: matter, error: matterError } = await supabase
          .from('matters')
          .select('*')
          .eq('id', job.matter_id)
          .single();

        if (matterError) {
          issues.push(`Matter ${job.matter_id} not found: ${matterError.message}`);
        } else if (matter.status !== 'active') {
          issues.push(`Job completed but matter status is '${matter.status}'`);
        }
      }

      return {
        issues,
        job,
        responses,
        threads,
        summary: {
          jobStatus: job.job_status,
          totalResponses: responses?.length || 0,
          activeResponses: responses?.filter(r => r.is_active).length || 0,
          acceptedResponses: responses?.filter(r => r.status === 'accepted').length || 0,
          totalThreads: threads?.length || 0,
          negotiatingThreads: threads?.filter(t => t.thread_status === 'negotiating').length || 0,
          acceptedThreads: threads?.filter(t => t.thread_status === 'accepted').length || 0
        }
      };
    } catch (error) {
      issues.push(`System error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { issues, job: null };
    }
  }

  /**
   * Get system health overview
   */
  static async getSystemHealth() {
    const stats = {
      jobs: { total: 0, posted: 0, completed: 0, inconsistent: 0 },
      responses: { total: 0, active: 0, accepted: 0, orphaned: 0 },
      threads: { total: 0, negotiating: 0, accepted: 0 },
      matters: { total: 0, active: 0, orphaned: 0 }
    };

    try {
      // Job stats
      const { count: totalJobs } = await supabase
        .from('jobs')
        .select('*', { count: 'exact', head: true });
      stats.jobs.total = totalJobs || 0;

      const { count: postedJobs } = await supabase
        .from('jobs')
        .select('*', { count: 'exact', head: true })
        .eq('job_status', 'posted');
      stats.jobs.posted = postedJobs || 0;

      const { count: completedJobs } = await supabase
        .from('jobs')
        .select('*', { count: 'exact', head: true })
        .eq('job_status', 'completed');
      stats.jobs.completed = completedJobs || 0;

      // Response stats
      const { count: totalResponses } = await supabase
        .from('job_responses')
        .select('*', { count: 'exact', head: true });
      stats.responses.total = totalResponses || 0;

      const { count: activeResponses } = await supabase
        .from('job_responses')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);
      stats.responses.active = activeResponses || 0;

      const { count: acceptedResponses } = await supabase
        .from('job_responses')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'accepted');
      stats.responses.accepted = acceptedResponses || 0;

      // Thread stats
      const { count: totalThreads } = await supabase
        .from('negotiation_threads')
        .select('*', { count: 'exact', head: true });
      stats.threads.total = totalThreads || 0;

      const { count: negotiatingThreads } = await supabase
        .from('negotiation_threads')
        .select('*', { count: 'exact', head: true })
        .eq('thread_status', 'negotiating');
      stats.threads.negotiating = negotiatingThreads || 0;

      const { count: acceptedThreads } = await supabase
        .from('negotiation_threads')
        .select('*', { count: 'exact', head: true })
        .eq('thread_status', 'accepted');
      stats.threads.accepted = acceptedThreads || 0;

      // Matter stats
      const { count: totalMatters } = await supabase
        .from('matters')
        .select('*', { count: 'exact', head: true });
      stats.matters.total = totalMatters || 0;

      const { count: activeMatters } = await supabase
        .from('matters')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active');
      stats.matters.active = activeMatters || 0;

      return stats;
    } catch (error) {
      console.error('Error getting system health:', error);
      return stats;
    }
  }

  /**
   * Fix common data inconsistencies
   */
  static async autoFix(dryRun: boolean = true) {
    const fixes: string[] = [];
    
    try {
      // Find jobs with accepted responses but wrong status
      const { data: inconsistentJobs } = await supabase
        .from('jobs')
        .select(`
          id, job_title, job_status,
          job_responses!inner(id, status)
        `)
        .eq('job_responses.status', 'accepted')
        .neq('job_status', 'completed');

      if (inconsistentJobs && inconsistentJobs.length > 0) {
        for (const job of inconsistentJobs) {
          fixes.push(`Fix job ${job.id} (${job.job_title}): status should be 'completed'`);
          
          if (!dryRun) {
            await supabase
              .from('jobs')
              .update({ job_status: 'completed' })
              .eq('id', job.id);
          }
        }
      }

      // Find responses marked as active but thread is accepted
      const { data: inconsistentResponses } = await supabase
        .from('job_responses')
        .select(`
          id, status, is_active,
          negotiation_threads!inner(thread_status)
        `)
        .eq('negotiation_threads.thread_status', 'accepted')
        .eq('is_active', true)
        .neq('status', 'accepted');

      if (inconsistentResponses && inconsistentResponses.length > 0) {
        for (const response of inconsistentResponses) {
          fixes.push(`Fix response ${response.id}: should be accepted or inactive`);
          
          if (!dryRun) {
            await supabase
              .from('job_responses')
              .update({ status: 'accepted', is_active: false })
              .eq('id', response.id);
          }
        }
      }

      return { fixes, applied: !dryRun };
    } catch (error) {
      console.error('Error during auto-fix:', error);
      return { fixes: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`], applied: false };
    }
  }
}