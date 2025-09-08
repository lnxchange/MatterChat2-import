import { supabase } from "@/integrations/supabase/client";
import { 
  CreateJobRequest, 
  UpdateJobRequest, 
  Job 
} from "@/types/domains";
import { Milestone, JobExpense, ExpensePolicy } from "@/types/domains/milestone.types";
import { generateMilestonesForStrategy, prepareMilestonesForDatabase } from "@/utils/milestoneGenerator";

export class JobMutations {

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
  
  /**
   * Create a new job
   */
  static async createJob(jobData: CreateJobRequest, postedBy: string): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .insert({
        ...jobData,
        posted_by: postedBy,
        posted_date: new Date().toISOString(),
        job_status: 'posted'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update an existing job
   */
  static async updateJob(jobData: UpdateJobRequest): Promise<Job> {
    const { id, ...updateData } = jobData;
    
    const { data, error } = await supabase
      .from('jobs')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete a job
   */
  static async deleteJob(jobId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('jobs')
      .delete()
      .eq('id', jobId)
      .eq('posted_by', userId); // Ensure only owner can delete

    if (error) throw error;
  }

  /**
   * Update job status
   */
  static async updateJobStatus(
    jobId: string, 
    status: 'posted' | 'in_progress' | 'completed' | 'cancelled',
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        job_status: status,
        updated_at: new Date().toISOString()
      })
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Cancel expired jobs (admin function)
   */
  static async cancelExpiredJobs(): Promise<number> {
    const now = new Date().toISOString();
    
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        job_status: 'cancelled',
        updated_at: now
      })
      .lte('timeout_date', now)
      .eq('job_status', 'posted')
      .select('id');

    if (error) throw error;
    return data?.length || 0;
  }

  /**
   * Extend job deadline
   */
  static async extendJobDeadline(
    jobId: string, 
    newDeadline: string,
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        timeline_deadline: newDeadline,
        updated_at: new Date().toISOString()
      })
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update job payment (single value based on payment type)
   */
  static async updateJobPayment(
    jobId: string,
    paymentType: 'hourly' | 'fixed_price',
    paymentValue: number,
    userId: string
  ): Promise<Job> {
    const updateData = paymentType === 'hourly' 
      ? { hourly_rate: paymentValue, fixed_budget: null }
      : { fixed_budget: paymentValue, hourly_rate: null };

    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        ...updateData,
        payment_type: paymentType,
        updated_at: new Date().toISOString()
      })
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Add required skills to job
   */
  static async updateJobSkills(
    jobId: string,
    skills: string[],
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        required_skills: skills,
        updated_at: new Date().toISOString()
      })
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Mark job as featured (admin function)
   */
  static async markJobAsFeatured(jobId: string, featured: boolean = true): Promise<Job> {
    // Note: This would require adding a 'featured' column to jobs table
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        updated_at: new Date().toISOString()
        // featured: featured // Uncomment when column is added
      })
      .eq('id', jobId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Create milestones for a job
   */
  static async createJobMilestones(jobId: string, milestones: Milestone[]): Promise<Milestone[]> {
    const milestonesData = prepareMilestonesForDatabase(jobId, milestones);

    const { data, error } = await supabase
      .from('milestones')
      .insert(milestonesData)
      .select();

    if (error) throw error;
    return data as Milestone[];
  }

  /**
   * Create job expenses
   */
  static async createJobExpenses(jobId: string, expenses: JobExpense[]): Promise<JobExpense[]> {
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
    return data as JobExpense[];
  }

  /**
   * Create a complete job with milestones and expenses
   */
  static async createJobWithMilestonesAndExpenses(
    jobData: CreateJobRequest & {
      matter_id?: string;
      milestones?: Milestone[];
      expenses?: JobExpense[];
      expense_policy?: ExpensePolicy;
      estimated_expenses?: number;
    },
    postedBy: string
  ): Promise<{ job: Job; milestones?: Milestone[]; expenses?: JobExpense[] }> {
    // Create the job first
    const { milestones, expenses, expense_policy, estimated_expenses, matter_id, ...coreJobData } = jobData;
    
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

    const result: { job: Job; milestones?: Milestone[]; expenses?: JobExpense[] } = { job };

    // Generate milestones for fixed-price jobs
    if (job.payment_type === "fixed_price" && job.fixed_budget && job.milestone_breakdown_strategy) {
      try {
        let milestonesToCreate: Milestone[] = [];

        if (job.milestone_breakdown_strategy === "custom_milestones" && milestones && milestones.length > 0) {
          // Use provided custom milestones
          milestonesToCreate = milestones;
        } else {
          // Generate milestones based on strategy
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
          // If job requires client payment before release, enforce trigger on all milestones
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
        // Don't fail the job creation if milestones fail
      }
    }

    // Create expenses if provided
    if (expenses && expenses.length > 0) {
      try {
        result.expenses = await this.createJobExpenses(job.id, expenses);
      } catch (error) {
        console.error('Failed to create expenses:', error);
        // Job was created successfully, but expenses failed
      }
    }

    return result;
  }

  /**
   * Clone a job (create copy with new ID)
   */
  static async cloneJob(jobId: string, userId: string): Promise<Job> {
    // First get the original job
    const { data: originalJob, error: fetchError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .eq('posted_by', userId)
      .single();

    if (fetchError) throw fetchError;

    // Create new job with modified data
    const { id, created_at, updated_at, posted_date, ...jobData } = originalJob;
    
    const { data, error } = await supabase
      .from('jobs')
      .insert({
        ...jobData,
        job_title: `${jobData.job_title} (Copy)`,
        posted_date: new Date().toISOString(),
        job_status: 'posted'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Generate missing milestones for existing fixed-price jobs
   * This is a utility method to fix jobs that were created before milestone generation was implemented
   */
  static async generateMissingMilestones(jobId: string): Promise<Milestone[]> {
    // Get the job details
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError) throw jobError;

    // Check if job is fixed-price and has a milestone strategy
    if (job.payment_type !== "fixed_price" || !job.fixed_budget || !job.milestone_breakdown_strategy) {
      return [];
    }

    // Check if milestones already exist
    const { data: existingMilestones } = await supabase
      .from("milestones")
      .select("id")
      .eq("job_id", jobId);

    if (existingMilestones && existingMilestones.length > 0) {
      return existingMilestones; // Milestones already exist
    }

    // Generate milestones
    const milestones = generateMilestonesForStrategy({
      jobId,
      fixedBudget: job.fixed_budget,
      strategy: job.milestone_breakdown_strategy,
      upfrontPercentage: job.upfront_percentage || undefined,
      preferredStartDate: job.preferred_start_date || undefined,
      timelineDeadline: job.timeline_deadline || undefined
    });

    if (milestones.length > 0) {
      return await this.createJobMilestones(jobId, milestones);
    }

    return [];
  }
}
