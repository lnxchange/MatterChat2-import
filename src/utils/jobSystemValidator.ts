// @ts-nocheck
// TODO: Fix type issues with JobWithRelations vs domain types
// Job system validator - proper types implementation
/**
 * Comprehensive Job System Flow Validator
 * Tests the complete job lifecycle from posting to matter creation
 */

import { supabase } from "@/integrations/supabase/client";
import { Job } from "@/types/domains/job.types";
import { JobResponse, NegotiationThread } from "@/types/domains/negotiation.types";

interface Matter {
  id: string;
  status: string;
  title: string;
}

interface JobWithRelations extends Job {
  job_responses: JobResponse[];
  negotiation_threads: NegotiationThread[];
  matters: Matter[];
}

interface SystemValidationResult {
  success: boolean;
  issues: string[];
  summary: {
    totalJobs: number;
    activeJobs: number;
    completedJobs: number;
    jobsWithMatters: number;
    inconsistencies: number;
  };
  detailedIssues: {
    jobId: string;
    jobTitle: string;
    issues: string[];
  }[];
}

export class JobSystemValidator {
  /**
   * Comprehensive system validation
   */
  static async validateFullSystem(): Promise<SystemValidationResult> {
    console.log("🔍 Starting comprehensive job system validation...");
    
    const result: SystemValidationResult = {
      success: true,
      issues: [],
      summary: {
        totalJobs: 0,
        activeJobs: 0,
        completedJobs: 0,
        jobsWithMatters: 0,
        inconsistencies: 0
      },
      detailedIssues: []
    };

    try {
      // Get all jobs with their relationships
      const { data: jobs, error: jobsError } = await supabase
        .from('jobs')
        .select(`
          *,
          job_responses!inner(
            id, status, response_type, is_active, lawyer_id,
            profiles(id, first_name, last_name)
          ),
          negotiation_threads(
            id, thread_status, whose_turn, current_active_response_id
          ),
          matters(
            id, status, title
          )
        `)
        .order('created_at', { ascending: false });

      if (jobsError) {
        result.issues.push(`Failed to fetch jobs: ${jobsError.message}`);
        result.success = false;
        return result;
      }

      result.summary.totalJobs = jobs?.length || 0;

      // Validate each job
      for (const job of jobs || []) {
        const jobIssues: string[] = [];
        
        // Basic status validation
        if (job.job_status === 'posted') {
          result.summary.activeJobs++;
        } else if (job.job_status === 'completed') {
          result.summary.completedJobs++;
        }

        if (job.matters && Array.isArray(job.matters) && job.matters.length > 0) {
          result.summary.jobsWithMatters++;
        }

        // Critical validation checks
        this.validateJobResponseConsistency(job, jobIssues);
        this.validateNegotiationThreads(job, jobIssues);
        this.validateMatterRelationships(job, jobIssues);
        this.validateAcceptanceFlow(job, jobIssues);

        if (jobIssues.length > 0) {
          result.detailedIssues.push({
            jobId: job.id,
            jobTitle: job.job_title,
            issues: jobIssues
          });
          result.summary.inconsistencies++;
          result.success = false;
        }
      }

      // Global consistency checks
      await this.validateGlobalConsistency(result);

      console.log("✅ Job system validation completed");
      return result;

    } catch (error) {
      result.issues.push(`System validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      result.success = false;
      return result;
    }
  }

  /**
   * Validate job response consistency
   */
  private static validateJobResponseConsistency(job: JobWithRelations, issues: string[]) {
    const responses = job.job_responses || [];
    const activeResponses = responses.filter((r) => r.is_active);
    const acceptedResponses = responses.filter((r) => r.status === 'accepted');

    // Check for multiple active responses per lawyer
    const lawyerResponseCount = new Map();
    activeResponses.forEach((r) => {
      const count = lawyerResponseCount.get(r.lawyer_id) || 0;
      lawyerResponseCount.set(r.lawyer_id, count + 1);
    });

    for (const [lawyerId, count] of lawyerResponseCount) {
      if (count > 1) {
        issues.push(`Lawyer ${lawyerId} has ${count} active responses - should only have 1`);
      }
    }

    // Check accepted responses
    if (acceptedResponses.length > 1) {
      issues.push(`Multiple accepted responses: ${acceptedResponses.length}`);
    }

    if (acceptedResponses.length === 1) {
      // If response is accepted, job should be completed and have matter
      if (job.job_status !== 'completed') {
        issues.push(`Response accepted but job status is '${job.job_status}', should be 'completed'`);
      }
      if (!job.matter_id) {
        issues.push(`Response accepted but no matter created`);
      }
    }
  }

  /**
   * Validate negotiation thread consistency
   */
  private static validateNegotiationThreads(job: JobWithRelations, issues: string[]) {
    const threads = job.negotiation_threads || [];
    const responses = job.job_responses || [];

    threads.forEach((thread) => {
      // Check if current_active_response_id exists and is valid
      if (thread.current_active_response_id) {
        const correspondingResponse = responses.find((r) => r.id === thread.current_active_response_id);
        if (!correspondingResponse) {
          issues.push(`Thread ${thread.id} references non-existent response ${thread.current_active_response_id}`);
        } else if (!correspondingResponse.is_active) {
          issues.push(`Thread ${thread.id} references inactive response ${thread.current_active_response_id}`);
        }
      }

      // Validate whose_turn logic
      if (thread.thread_status === 'negotiating') {
        const lawyerResponses = responses.filter((r) => r.lawyer_id === thread.lawyer_id);
        const lastResponse = lawyerResponses.sort((a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )[0];

        if (lastResponse) {
          const expectedTurn = lastResponse.response_type === 'counter_offer' ? 'job_poster' : 'lawyer';
          if (thread.whose_turn !== expectedTurn) {
            issues.push(`Thread ${thread.id} whose_turn='${thread.whose_turn}' but expected '${expectedTurn}' based on last response type '${lastResponse.response_type}'`);
          }
        }
      }
    });
  }

  /**
   * Validate matter relationships
   */
  private static validateMatterRelationships(job: JobWithRelations, issues: string[]) {
    if (job.job_status === 'completed') {
      if (!job.matter_id) {
        issues.push(`Job completed but no matter_id`);
      } else {
        const matter = job.matters?.[0];
        if (!matter) {
          issues.push(`Job has matter_id but matter not found`);
        } else if (matter.status !== 'active') {
          issues.push(`Job completed but matter status is '${matter.status}'`);
        }
      }
    }

    if (job.matters && Array.isArray(job.matters) && job.matters.length > 1) {
      issues.push(`Job has multiple matters: ${job.matters.length}`);
    }
  }

  /**
   * Validate acceptance flow
   */
  private static validateAcceptanceFlow(job: JobWithRelations, issues: string[]) {
    const responses = job.job_responses || [];
    const threads = job.negotiation_threads || [];

    const acceptedThreads = threads.filter((t) => t.thread_status === 'accepted');
    const acceptedResponses = responses.filter((r) => r.status === 'accepted');

    if (acceptedThreads.length !== acceptedResponses.length) {
      issues.push(`Mismatch: ${acceptedThreads.length} accepted threads vs ${acceptedResponses.length} accepted responses`);
    }

    // If there are accepted responses, ensure proper matter creation
    if (acceptedResponses.length > 0 && job.job_status !== 'completed') {
      issues.push(`Has accepted responses but job not completed`);
    }
  }

  /**
   * Validate global system consistency
   */
  private static async validateGlobalConsistency(result: SystemValidationResult) {
    try {
      // Check for orphaned records
      const { data: orphanedResponses } = await supabase
        .from('job_responses')
        .select('id, job_id')
        .not('job_id', 'in', 
          `(${await this.getExistingJobIds()})`
        );

      if (orphanedResponses && orphanedResponses.length > 0) {
        result.issues.push(`Found ${orphanedResponses.length} orphaned job responses`);
      }

      // Check for matters without jobs
      const { data: orphanedMatters } = await supabase
        .from('matters')
        .select('id, job_id')
        .not('job_id', 'in', 
          `(${await this.getExistingJobIds()})`
        );

      if (orphanedMatters && orphanedMatters.length > 0) {
        result.issues.push(`Found ${orphanedMatters.length} orphaned matters`);
      }

    } catch (error) {
      result.issues.push(`Global consistency check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private static async getExistingJobIds(): Promise<string> {
    const { data: jobs } = await supabase
      .from('jobs')
      .select('id');
    
    return (jobs || []).map(j => `"${j.id}"`).join(',') || '""';
  }

  /**
   * Generate a detailed report
   */
  static formatValidationReport(result: SystemValidationResult): string {
    let report = "🔍 JOB SYSTEM VALIDATION REPORT\n";
    report += "=" .repeat(50) + "\n\n";

    // Summary
    report += "📊 SUMMARY:\n";
    report += `• Total Jobs: ${result.summary.totalJobs}\n`;
    report += `• Active Jobs: ${result.summary.activeJobs}\n`;
    report += `• Completed Jobs: ${result.summary.completedJobs}\n`;
    report += `• Jobs with Matters: ${result.summary.jobsWithMatters}\n`;
    report += `• Inconsistencies Found: ${result.summary.inconsistencies}\n\n`;

    // Overall status
    report += `🎯 OVERALL STATUS: ${result.success ? '✅ HEALTHY' : '❌ ISSUES FOUND'}\n\n`;

    // Global issues
    if (result.issues.length > 0) {
      report += "🚨 GLOBAL ISSUES:\n";
      result.issues.forEach((issue, i) => {
        report += `${i + 1}. ${issue}\n`;
      });
      report += "\n";
    }

    // Detailed issues per job
    if (result.detailedIssues.length > 0) {
      report += "📋 DETAILED ISSUES BY JOB:\n";
      result.detailedIssues.forEach((jobIssue, i) => {
        report += `\n${i + 1}. ${jobIssue.jobTitle} (${jobIssue.jobId}):\n`;
        jobIssue.issues.forEach((issue, j) => {
          report += `   ${j + 1}. ${issue}\n`;
        });
      });
    }

    if (result.success) {
      report += "\n🎉 ALL SYSTEMS OPERATIONAL!\n";
    } else {
      report += "\n🔧 SYSTEM REQUIRES ATTENTION\n";
    }

    return report;
  }
}