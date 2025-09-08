/**
 * Job mutations API
 * Handles job creation, updates, and status changes
 */

import { supabase } from '@/integrations/supabase/client';
import { JobInsert, JobUpdate, castToJson } from '@/lib/supabase/type-helpers';
import type { Job, CreateJobRequest, UpdateJobRequest, UrgencyLevel, JobStatus } from '@/types/domains/job.types';
import type { Milestone } from '@/types/domains/milestone.types';

export class JobMutations {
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
        job_status: 'posted',
        expense_policy: castToJson(jobData.expense_policy)
      })
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update an existing job
   */
  static async updateJob(jobId: string, updates: UpdateJobRequest, userId: string): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
        expense_policy: updates.expense_policy ? castToJson(updates.expense_policy) : undefined
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job status
   */
  static async updateJobStatus(
    jobId: string, 
    status: JobStatus, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        job_status: status,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job urgency
   */
  static async updateJobUrgency(
    jobId: string, 
    urgency: UrgencyLevel, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        urgency_level: urgency,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job timeline
   */
  static async updateJobTimeline(
    jobId: string, 
    newDeadline: string, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        timeline_deadline: newDeadline,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job payment (single value based on payment type)
   */
  static async updateJobPayment(
    jobId: string, 
    paymentData: {
      payment_type: 'hourly' | 'fixed_price' | 'open_to_offer';
      hourly_rate?: number;
      fixed_budget?: number;
    }, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        ...paymentData,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job requirements
   */
  static async updateJobRequirements(
    jobId: string, 
    requirements: {
      required_skills?: string[];
      special_requirements?: string;
      document_requirements?: string;
    }, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        ...requirements,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Cancel a job
   */
  static async cancelJob(jobId: string, userId: string): Promise<Job> {
    return JobMutations.updateJobStatus(jobId, 'cancelled', userId);
  }

  /**
   * Add milestones to a job
   */
  static async addJobMilestones(
    jobId: string, 
    milestones: Omit<Milestone, 'id' | 'job_id'>[],
    userId: string
  ): Promise<Job> {
    // First verify the user owns the job
    const { data: job } = await supabase
      .from('jobs')
      .select('id')
      .eq('id', jobId)
      .eq('posted_by', userId)
      .single();

    if (!job) {
      throw new Error('Job not found or access denied');
    }

    // Insert milestones
    const { data: insertedMilestones, error: milestoneError } = await supabase
      .from('milestones')
      .insert(
        milestones.map((milestone, index) => ({
          ...milestone,
          job_id: jobId,
          order_index: index + 1
        })) as any
      )
      .select();

    if (milestoneError) throw milestoneError;

    // Return updated job with milestones
    const { data: updatedJob, error: jobError } = await supabase
      .from('jobs')
      .select(`
        *,
        milestones:milestones(*)
      `)
      .eq('id', jobId)
      .single();

    if (jobError) throw jobError;
    return { ...updatedJob, milestones: insertedMilestones } as Job;
  }

  /**
   * Update job milestone breakdown strategy
   */
  static async updateMilestoneStrategy(
    jobId: string, 
    strategy: string, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        milestone_breakdown_strategy: strategy,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update job distribution method
   */
  static async updateDistributionMethod(
    jobId: string, 
    method: string, 
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        distribution_method: method,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Create job with comprehensive data including milestones
   */
  static async createJobWithMilestones(
    jobData: CreateJobRequest & { milestones?: Omit<Milestone, 'id' | 'job_id'>[] },
    postedBy: string
  ): Promise<Job> {
    const { milestones, ...coreJobData } = jobData;

    // Create the job first
    const { data: createdJob, error: jobError } = await supabase
      .from('jobs')
      .insert({
        ...coreJobData,
        posted_by: postedBy,
        posted_date: new Date().toISOString(),
        job_status: 'posted'
      } as any)
      .select()
      .single();

    if (jobError) throw jobError;

    // Add milestones if provided
    if (milestones && milestones.length > 0) {
      const { data: insertedMilestones, error: milestoneError } = await supabase
        .from('milestones')
        .insert(
          milestones.map((milestone, index) => ({
            ...milestone,
            job_id: createdJob.id,
            order_index: index + 1
          })) as any
        )
        .select();

      if (milestoneError) throw milestoneError;

      return { ...createdJob, milestones: insertedMilestones } as Job;
    }

    return createdJob as Job;
  }

  /**
   * Update job with timeout settings
   */
  static async updateJobTimeout(
    jobId: string, 
    timeoutHours: number, 
    userId: string
  ): Promise<Job> {
    const timeoutDate = new Date();
    timeoutDate.setHours(timeoutDate.getHours() + timeoutHours);

    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        auto_timeout_hours: timeoutHours,
        timeout_date: timeoutDate.toISOString(),
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Remove job timeout
   */
  static async removeJobTimeout(jobId: string, userId: string): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ 
        auto_timeout_hours: null,
        timeout_date: null,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }

  /**
   * Update expense policy for a job
   */
  static async updateExpensePolicy(
    jobId: string,
    expensePolicy: any,
    userId: string
  ): Promise<Job> {
    const { data, error } = await supabase
      .from('jobs')
      .update({
        expense_policy: expensePolicy,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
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
      } as any)
      .eq('id', jobId)
      .eq('posted_by', userId)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  }
}