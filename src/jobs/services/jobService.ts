import { CreateJobRequest, Job } from "@/types/domains";
import { Milestone, JobExpense } from "@/types/domains/milestone.types";
import { generateMilestonesForStrategy, prepareMilestonesForDatabase } from "@/utils/milestoneGenerator";
import { JobRepository } from "../core/JobRepository";

interface ExpensePolicy {
    approval_required: boolean;
    auto_approval_limit: number;
    categories: string[];
}

export class JobService {
  /**
   * Get job with full details including milestones and poster profile
   */
  static async getJobById(jobId: string) {
    return await JobRepository.getJobWithPoster(jobId);
  }

  /**
   * Get job response counts and user response status
   */
  static async getJobResponseData(jobId: string, userId: string) {
    const responseCount = await JobRepository.getJobResponseCount(jobId);
    const userHasResponded = await JobRepository.hasUserResponded(jobId, userId);

    return {
      responseCount,
      userHasResponded
    };
  }

  /**
   * Cancel a job
   */
  static async cancelJob(jobId: string, userId: string) {
    await JobRepository.cancelJob(jobId, userId);
  }

  /**
   * Check if job should redirect to matter
   */
  static async checkMatterRedirect(jobId: string) {
    return await JobRepository.getJobMatterId(jobId);
  }

  /**
   * Create job with comprehensive setup
   */
  static async createJobWithSetup(
    jobData: CreateJobRequest & {
      milestones?: Milestone[];
      expenses?: JobExpense[];
      expense_policy?: ExpensePolicy;
      estimated_expenses?: number;
    },
    postedBy: string
  ): Promise<{ job: Job; milestones?: Milestone[]; expenses?: JobExpense[] }> {
    const { milestones, expenses, expense_policy, estimated_expenses, ...coreJobData } = jobData;

    const job = await JobRepository.createJob({
        ...coreJobData,
        expense_policy: expense_policy || { approval_required: true, auto_approval_limit: 0, categories: [] },
        estimated_expenses: estimated_expenses || 0
    }, postedBy);

    const result: { job: Job; milestones?: Milestone[]; expenses?: JobExpense[] } = { job };

    // Generate milestones for fixed-price jobs
    if (job.payment_type === "fixed_price" && job.fixed_budget && job.milestone_breakdown_strategy) {
      try {
        let milestonesToCreate: Milestone[] = [];

        if (job.milestone_breakdown_strategy === "custom_milestones" && milestones && milestones.length > 0) {
          milestonesToCreate = milestones;
        } else {
          milestonesToCreate = generateMilestonesForStrategy({
            jobId: job.id,
            fixedBudget: job.fixed_budget,
            strategy: job.milestone_breakdown_strategy,
            upfrontPercentage: job.upfront_percentage || undefined,
            preferredStartDate: job.preferred_start_date || undefined,
            timelineDeadline: job.timeline_deadline || undefined
          });
        }

        if (milestonesToCreate.length > 0) {
          const milestonesData = prepareMilestonesForDatabase(job.id, milestonesToCreate);
          result.milestones = await JobRepository.createMilestones(job.id, milestonesData);
          // If client-payment contingency is enabled, enforce release on client payment for all milestones
          if (job.client_payment_contingent) {
            try {
                await JobRepository.updateMilestoneReleaseTriggers(job.id);
            } catch (e) {
              console.error('Failed to set milestone release triggers:', e);
            }
          }
        }
      } catch (error) {
        console.error('Failed to create milestones:', error);
      }
    }

    // Create expenses if provided
    if (expenses && expenses.length > 0) {
      try {
        result.expenses = await JobRepository.createExpenses(job.id, expenses);
      } catch (error) {
        console.error('Failed to create expenses:', error);
      }
    }

    return result;
  }

  /**
   * Create job distributions
   */
  static async createJobDistributions(distributions: Array<{ job_id: string; member_id: string }>) {
    return await JobRepository.createDistributions(distributions);
  }
}