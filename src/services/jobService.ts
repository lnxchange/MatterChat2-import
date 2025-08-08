import { supabase } from "@/integrations/supabase/client";
import { CreateJobRequest, Job } from "@/types/domains";
import { Milestone, JobExpense } from "@/types/domains/milestone.types";
import { generateMilestonesForStrategy, prepareMilestonesForDatabase } from "@/utils/milestoneGenerator";

export class JobService {
  /**
   * Get job with full details including milestones
   */
  static async getJobById(jobId: string) {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
        milestones(
          id,
          title,
          description,
          amount,
          due_date,
          status,
          milestone_type,
          order_index,
          release_trigger,
          released_at
        )
      `)
      .eq('id', jobId)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get job response counts and user response status
   */
  static async getJobResponseData(jobId: string, userId: string) {
    // Get response count
    const { count } = await supabase
      .from('job_responses')
      .select('*', { count: 'exact', head: true })
      .eq('job_id', jobId);

    // Check if current user has responded
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    let userHasResponded = false;
    if (userProfile) {
      const { data: userResponse } = await supabase
        .from('job_responses')
        .select('id')
        .eq('job_id', jobId)
        .eq('lawyer_id', userProfile.id)
        .maybeSingle();

      userHasResponded = !!userResponse;
    }

    return {
      responseCount: count || 0,
      userHasResponded
    };
  }

  /**
   * Cancel a job
   */
  static async cancelJob(jobId: string, userId: string) {
    const { error } = await supabase
      .from('jobs')
      .update({ job_status: 'cancelled' })
      .eq('id', jobId)
      .eq('posted_by', userId);

    if (error) throw error;
  }

  /**
   * Check if job should redirect to matter
   */
  static async checkMatterRedirect(jobId: string) {
    const { data: jobWithMatter, error } = await supabase
      .from('jobs')
      .select('matter_id, job_status')
      .eq('id', jobId)
      .single();

    if (error) throw error;
    
    if ((jobWithMatter.job_status as string) === 'converted_to_matter' && jobWithMatter.matter_id) {
      return jobWithMatter.matter_id;
    }
    
    return null;
  }

  /**
   * Create job with comprehensive setup
   */
  static async createJobWithSetup(
    jobData: CreateJobRequest & {
      milestones?: Milestone[];
      expenses?: JobExpense[];
      expense_policy?: any;
      estimated_expenses?: number;
    },
    postedBy: string
  ) {
    const { milestones, expenses, expense_policy, estimated_expenses, ...coreJobData } = jobData;
    
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .insert({
        ...coreJobData,
        posted_by: postedBy,
        posted_date: new Date().toISOString(),
        job_status: 'posted',
        expense_policy: expense_policy || { approval_required: true, auto_approval_limit: 0, categories: [] },
        estimated_expenses: estimated_expenses || 0
      })
      .select()
      .single();

    if (jobError) throw jobError;

    const result: { job: Job; milestones?: any[]; expenses?: any[] } = { job };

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
          result.milestones = await this.createJobMilestones(job.id, milestonesToCreate);
          // If client-payment contingency is enabled, enforce release on client payment for all milestones
          if (job.client_payment_contingent) {
            try {
              await supabase
                .from('milestones')
                .update({ release_trigger: 'on_client_payment' })
                .eq('job_id', job.id);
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
        result.expenses = await this.createJobExpenses(job.id, expenses);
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
    const { data, error } = await supabase
      .from('job_distributions')
      .insert(distributions)
      .select();

    if (error) throw error;
    return data;
  }

  private static async createJobMilestones(jobId: string, milestones: Milestone[]) {
    const milestonesData = prepareMilestonesForDatabase(jobId, milestones);

    const { data, error } = await supabase
      .from('milestones')
      .insert(milestonesData)
      .select();

    if (error) throw error;
    return data;
  }

  private static async createJobExpenses(jobId: string, expenses: JobExpense[]) {
    const expensesData = expenses.map(expense => ({
      job_id: jobId,
      expense_type: expense.expense_type,
      description: expense.description,
      estimated_amount: expense.estimated_amount,
      is_required: expense.is_required,
      category: expense.category
    }));

    const { data, error } = await supabase
      .from('job_expenses')
      .insert(expensesData)
      .select();

    if (error) throw error;
    return data;
  }
}