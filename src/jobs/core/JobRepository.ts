import { supabase } from "@/integrations/supabase/client";
import { CreateJobRequest, Job, JobWithPoster } from "@/types/domains";
import { Milestone, JobExpense } from "@/types/domains/milestone.types";
import { Profile } from "@/types/domains/user.types";

interface Distribution {
    job_id: string;
    member_id: string;
}

export class JobRepository {
  static async getJobWithPoster(id: string): Promise<JobWithPoster | null> {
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
          percentage
        )
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    if (data.posted_by) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .eq('user_id', data.posted_by)
        .maybeSingle<Profile>();

      (data as JobWithPoster).poster = profile;
    }

    return data as JobWithPoster;
  }

  static async getJobResponseCount(jobId: string): Promise<number> {
    const { count } = await supabase
      .from('job_responses')
      .select('*', { count: 'exact', head: true })
      .eq('job_id', jobId);
    return count || 0;
  }

  static async hasUserResponded(jobId: string, userId: string): Promise<boolean> {
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (!userProfile) return false;

    const { data: userResponse } = await supabase
      .from('job_responses')
      .select('id')
      .eq('job_id', jobId)
      .eq('lawyer_id', userProfile.id)
      .maybeSingle();

    return !!userResponse;
  }

  static async cancelJob(jobId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('jobs')
      .update({ job_status: 'cancelled' })
      .eq('id', jobId)
      .eq('posted_by', userId);

    if (error) throw error;
  }

  static async getJobMatterId(jobId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select('matter_id, job_status')
      .eq('id', jobId)
      .single<{matter_id: string, job_status: string}>();

    if (error) throw error;

    if (data.matter_id || data.job_status === 'completed') {
      return data.matter_id;
    }

    return null;
  }

  static async createJob(jobData: CreateJobRequest, postedBy: string): Promise<Job> {
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .insert({
        ...jobData,
        posted_by: postedBy,
        posted_date: new Date().toISOString(),
        job_status: 'posted',
      })
      .select()
      .single<Job>();

    if (jobError) throw jobError;
    return job;
  }

  static async createMilestones(jobId: string, milestones: Milestone[]): Promise<Milestone[]> {
    const { data, error } = await supabase
      .from('milestones')
      .insert(milestones)
      .select();

    if (error) throw error;
    return data as Milestone[];
  }

  static async updateMilestoneReleaseTriggers(jobId: string): Promise<void> {
    const { error } = await supabase
      .from('milestones')
      .update({ release_trigger: 'on_client_payment' })
      .eq('job_id', jobId);
    if (error) {
        console.error('Failed to set milestone release triggers:', error);
        throw error;
    }
  }

  static async createExpenses(jobId: string, expenses: JobExpense[]): Promise<JobExpense[]> {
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

  static async createDistributions(distributions: Distribution[]): Promise<Distribution[]> {
    const { data, error } = await supabase
      .from('job_distributions')
      .insert(distributions)
      .select();

    if (error) throw error;
    return data as Distribution[];
  }
}
