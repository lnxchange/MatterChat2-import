import { supabase } from "@/integrations/supabase/client";
import { 
  CreateJobRequest, 
  UpdateJobRequest, 
  Job 
} from "@/types/domains";
import { Milestone, JobExpense, ExpensePolicy } from "@/types/domains/milestone.types";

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
  static async createJobMilestones(jobId: string, milestones: Milestone[]) {
    const milestonesData = milestones.map(milestone => ({
      job_id: jobId,
      title: milestone.title,
      description: milestone.description,
      amount: milestone.amount,
      percentage: milestone.percentage,
      due_date: milestone.due_date,
      order_index: milestone.order_index,
      milestone_type: milestone.milestone_type
    }));

    const { data, error } = await supabase
      .from('milestones')
      .insert(milestonesData)
      .select();

    if (error) throw error;
    return data;
  }

  /**
   * Create job expenses
   */
  static async createJobExpenses(jobId: string, expenses: JobExpense[]) {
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

  /**
   * Create a complete job with milestones and expenses
   */
  static async createJobWithMilestonesAndExpenses(
    jobData: CreateJobRequest & {
      milestones?: Milestone[];
      expenses?: JobExpense[];
      expense_policy?: ExpensePolicy;
      estimated_expenses?: number;
    },
    postedBy: string
  ): Promise<{ job: Job; milestones?: any[]; expenses?: any[] }> {
    // Create the job first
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

    // Create milestones based on milestone_breakdown_strategy for fixed price jobs
    if (job.payment_type === "fixed_price" && job.fixed_budget && job.milestone_breakdown_strategy) {
      // For custom milestones, use the provided ones
      if (job.milestone_breakdown_strategy === "custom_milestones" && milestones && milestones.length > 0) {
        try {
          result.milestones = await this.createJobMilestones(job.id, milestones);
        } catch (error) {
          console.error('Failed to create custom milestones:', error);
        }
      }
      // For other strategies, milestones will be auto-generated when job is accepted
    }

    // Create expenses if provided
    if (expenses && expenses.length > 0) {
      try {
        result.expenses = await this.createJobExpenses(job.id, expenses);
      } catch (error) {
        console.error('Failed to create expenses:', error);
        // Job was created successfully, but expenses failed
        // Could implement rollback here if needed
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
}
