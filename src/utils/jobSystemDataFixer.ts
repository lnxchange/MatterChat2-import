/**
 * Job System Data Consistency Fixer
 * Repairs data inconsistencies in the job system
 */

import { supabase } from "@/integrations/supabase/client";

interface FixResult {
  success: boolean;
  issuesFixed: number;
  errors: string[];
  details: string[];
}

export class JobSystemDataFixer {
  /**
   * Run comprehensive data fixes
   */
  static async runComprehensiveFixes(): Promise<FixResult> {
    console.log("🔧 Starting comprehensive job system data fixes...");
    
    const result: FixResult = {
      success: true,
      issuesFixed: 0,
      errors: [],
      details: []
    };

    try {
      // Fix 1: Thread/Response ID mismatches
      await this.fixThreadResponseIdMismatches(result);
      
      // Fix 2: "Whose turn" logic inconsistencies
      await this.fixWhoseTurnInconsistencies(result);
      
      // Fix 3: Job status inconsistencies
      await this.fixJobStatusInconsistencies(result);
      
      // Fix 4: Orphaned data cleanup
      await this.cleanupOrphanedData(result);

      console.log(`✅ Data fixes completed. Fixed ${result.issuesFixed} issues.`);
      return result;

    } catch (error) {
      result.success = false;
      result.errors.push(`Critical error during fixes: ${error instanceof Error ? error.message : 'Unknown error'}`);
      console.error("❌ Data fixes failed:", error);
      return result;
    }
  }

  /**
   * Fix thread/response ID mismatches
   */
  private static async fixThreadResponseIdMismatches(result: FixResult) {
    try {
      // Find threads with incorrect current_active_response_id
      const { data: threadsWithIssues, error: threadsError } = await supabase
        .from('negotiation_threads')
        .select(`
          id,
          job_id,
          lawyer_id,
          current_active_response_id,
          whose_turn,
          thread_status
        `)
        .eq('thread_status', 'negotiating');

      if (threadsError) throw threadsError;

      for (const thread of threadsWithIssues || []) {
        // Get the actual latest active response for this lawyer/job
        const { data: latestResponse, error: responseError } = await supabase
          .from('job_responses')
          .select('id, response_type, status, is_active, created_at')
          .eq('job_id', thread.job_id)
          .eq('lawyer_id', thread.lawyer_id)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (responseError && responseError.code !== 'PGRST116') continue;

        if (latestResponse && latestResponse.id !== thread.current_active_response_id) {
          // Update the thread with correct response ID
          const { error: updateError } = await supabase
            .from('negotiation_threads')
            .update({ 
              current_active_response_id: latestResponse.id,
              updated_at: new Date().toISOString()
            })
            .eq('id', thread.id);

          if (!updateError) {
            result.issuesFixed++;
            result.details.push(`Fixed thread ${thread.id}: Updated current_active_response_id to ${latestResponse.id}`);
          } else {
            result.errors.push(`Failed to fix thread ${thread.id}: ${updateError.message}`);
          }
        }
      }

    } catch (error) {
      result.errors.push(`Thread/Response ID fix failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Fix "whose turn" logic inconsistencies
   */
  private static async fixWhoseTurnInconsistencies(result: FixResult) {
    try {
      const { data: threads, error: threadsError } = await supabase
        .from('negotiation_threads')
        .select(`
          id,
          job_id,
          lawyer_id,
          whose_turn,
          thread_status,
          current_active_response_id
        `)
        .eq('thread_status', 'negotiating');

      if (threadsError) throw threadsError;

      for (const thread of threads || []) {
        // Get the latest response for this thread
        const { data: latestResponse, error: responseError } = await supabase
          .from('job_responses')
          .select('id, response_type, status, created_at, negotiation_round')
          .eq('job_id', thread.job_id)
          .eq('lawyer_id', thread.lawyer_id)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (responseError && responseError.code !== 'PGRST116') continue;

        if (latestResponse) {
          // Determine correct turn based on latest response type
          let correctTurn: string;
          
          if (latestResponse.response_type === 'initial') {
            correctTurn = 'job_poster'; // Lawyer submitted initial response, job poster's turn
          } else if (latestResponse.response_type === 'counter_offer') {
            // Need to determine who submitted the counter offer
            // If negotiation_round is even, job poster countered, lawyer's turn
            // If negotiation_round is odd, lawyer countered, job poster's turn
            correctTurn = (latestResponse.negotiation_round % 2 === 0) ? 'lawyer' : 'job_poster';
          } else {
            correctTurn = thread.whose_turn; // Keep current if unsure
          }

          if (correctTurn !== thread.whose_turn) {
            const { error: updateError } = await supabase
              .from('negotiation_threads')
              .update({ 
                whose_turn: correctTurn,
                updated_at: new Date().toISOString()
              })
              .eq('id', thread.id);

            if (!updateError) {
              result.issuesFixed++;
              result.details.push(`Fixed thread ${thread.id}: Updated whose_turn from '${thread.whose_turn}' to '${correctTurn}'`);
            } else {
              result.errors.push(`Failed to fix whose_turn for thread ${thread.id}: ${updateError.message}`);
            }
          }
        }
      }

    } catch (error) {
      result.errors.push(`Whose turn fix failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Fix job status inconsistencies
   */
  private static async fixJobStatusInconsistencies(result: FixResult) {
    try {
      // Find jobs with accepted responses but wrong status
      const { data: jobsWithAcceptedResponses, error: jobsError } = await supabase
        .from('jobs')
        .select(`
          id,
          job_status,
          matter_id,
          job_responses!inner (
            id,
            status,
            response_type
          )
        `)
        .eq('job_responses.status', 'accepted');

      if (jobsError) throw jobsError;

      for (const job of jobsWithAcceptedResponses || []) {
        // If job has accepted response but isn't completed
        if (job.job_status !== 'completed') {
          const { error: updateError } = await supabase
            .from('jobs')
            .update({ 
              job_status: 'completed',
              updated_at: new Date().toISOString()
            })
            .eq('id', job.id);

          if (!updateError) {
            result.issuesFixed++;
            result.details.push(`Fixed job ${job.id}: Updated status from '${job.job_status}' to 'completed'`);
          } else {
            result.errors.push(`Failed to fix job status for ${job.id}: ${updateError.message}`);
          }
        }

        // If job is completed but has no matter_id, that's a critical issue
        if (!job.matter_id) {
          result.errors.push(`CRITICAL: Job ${job.id} has accepted response but no matter created`);
        }
      }

    } catch (error) {
      result.errors.push(`Job status fix failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Clean up orphaned data
   */
  private static async cleanupOrphanedData(result: FixResult) {
    try {
      // Find and mark inactive old responses that should not be active
      const { data: duplicateActiveResponses, error: dupError } = await supabase
        .from('job_responses')
        .select('id, job_id, lawyer_id, created_at, is_active')
        .eq('is_active', true);

      if (dupError) throw dupError;

      // Group by job_id + lawyer_id to find duplicates
      interface ResponseSummary {
        id: string;
        job_id: string;
        lawyer_id: string;
        created_at: string;
        is_active: boolean;
      }
      const responsesByLawyer = new Map<string, ResponseSummary[]>();
      
      for (const response of duplicateActiveResponses as ResponseSummary[] || []) {
        const key = `${response.job_id}_${response.lawyer_id}`;
        if (!responsesByLawyer.has(key)) {
          responsesByLawyer.set(key, []);
        }
        responsesByLawyer.get(key)!.push(response);
      }

      // For each lawyer/job combo, keep only the latest response active
      for (const [key, responses] of responsesByLawyer) {
        if (responses.length > 1) {
          // Sort by created_at desc, keep the first (latest) as active
          responses.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          
          const responsesToDeactivate = responses.slice(1); // All except the first (latest)
          
          for (const response of responsesToDeactivate) {
            const { error: deactivateError } = await supabase
              .from('job_responses')
              .update({ 
                is_active: false,
                updated_at: new Date().toISOString()
              })
              .eq('id', response.id);

            if (!deactivateError) {
              result.issuesFixed++;
              result.details.push(`Deactivated duplicate response ${response.id} for lawyer/job ${key}`);
            } else {
              result.errors.push(`Failed to deactivate response ${response.id}: ${deactivateError.message}`);
            }
          }
        }
      }

    } catch (error) {
      result.errors.push(`Orphaned data cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Format fix results for display
   */
  static formatFixResults(result: FixResult): string {
    let report = "🔧 JOB SYSTEM DATA FIX RESULTS\n";
    report += "=".repeat(50) + "\n\n";

    report += `🎯 OVERALL STATUS: ${result.success ? '✅ COMPLETED' : '❌ FAILED'}\n`;
    report += `📊 ISSUES FIXED: ${result.issuesFixed}\n`;
    report += `⚠️ ERRORS: ${result.errors.length}\n\n`;

    if (result.details.length > 0) {
      report += "✅ FIXES APPLIED:\n";
      result.details.forEach((detail, i) => {
        report += `${i + 1}. ${detail}\n`;
      });
      report += "\n";
    }

    if (result.errors.length > 0) {
      report += "❌ ERRORS ENCOUNTERED:\n";
      result.errors.forEach((error, i) => {
        report += `${i + 1}. ${error}\n`;
      });
      report += "\n";
    }

    if (result.success && result.issuesFixed === 0) {
      report += "🎉 NO ISSUES FOUND - SYSTEM IS HEALTHY!\n";
    } else if (result.success) {
      report += "🎉 ALL FIXABLE ISSUES RESOLVED!\n";
    } else {
      report += "🔧 MANUAL INTERVENTION MAY BE REQUIRED\n";
    }

    return report;
  }
}
