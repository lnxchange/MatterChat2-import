import { supabase } from "@/integrations/supabase/client";
import { Job } from "@/types/domains/job.types";

export interface JobInvitation {
  id: string;
  job_id: string;
  sent_at: string;
  viewed_at: string | null;
  responded_at: string | null;
  job: Job;
}

export interface ActiveNegotiation {
  id: string;
  job_id: string;
  lawyer_id: string;
  status: string;
  negotiation_round: number;
  updated_at: string;
  job: Job;
}

export interface CombinedActiveNegotiation extends ActiveNegotiation {
  actor: 'poster' | 'respondent';
}

export interface MyJobPosting extends Job {
  response_count: number;
  has_active_negotiations: boolean;
}

/**
 * Dashboard-specific job queries for different user contexts
 */
export class DashboardQueries {
  /**
   * Get job invitations sent to the current user
   */
  static async getJobInvitations(userId: string, limit: number = 10): Promise<JobInvitation[]> {
    // First get user's profile ID
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    const { data, error } = await supabase
      .from('job_distributions')
      .select(`
        id,
        job_id,
        sent_at,
        viewed_at,
        responded_at,
        jobs!job_distributions_job_id_fkey (
          id,
          job_title,
          job_description,
          practice_area_required,
          urgency_level,
          posted_date,
          timeline_deadline,
          payment_type,
          hourly_rate,
          fixed_budget,
          job_status
        )
      `)
      .eq('member_id', profile.id)
      .order('sent_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return (data || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      sent_at: item.sent_at,
      viewed_at: item.viewed_at,
      responded_at: item.responded_at,
      job: item.jobs as Job
    }));
  }

  /**
   * Get active negotiations for the current user
   */
  static async getActiveNegotiations(userId: string, limit: number = 10): Promise<ActiveNegotiation[]> {
    // First get user's profile ID
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    const { data, error } = await supabase
      .from('job_responses')
      .select(`
        id,
        job_id,
        lawyer_id,
        status,
        negotiation_round,
        updated_at,
        jobs!job_responses_job_id_fkey (
          id,
          posted_by,
          job_title,
          job_description,
          practice_area_required,
          urgency_level,
          posted_date,
          timeline_deadline,
          payment_type,
          hourly_rate,
          fixed_budget,
          job_status
        )
      `)
      .eq('lawyer_id', profile.id)
      .in('status', ['submitted', 'under_review'])
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return (data || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      lawyer_id: item.lawyer_id,
      status: item.status,
      negotiation_round: item.negotiation_round,
      updated_at: item.updated_at,
      job: item.jobs as Job
    }));
  }

  /**
   * Get active negotiations for the current user, including as poster and as respondent
   */
  static async getActiveNegotiationsCombined(userId: string, limit: number = 10) {
    // Get user's profile ID
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // As respondent (lawyer)
    const { data: asRespondentData, error: asRespondentError } = await supabase
      .from('job_responses')
      .select(`
        id,
        job_id,
        lawyer_id,
        status,
        negotiation_round,
        updated_at,
        jobs!job_responses_job_id_fkey (
          id,
          posted_by,
          job_title,
          job_description,
          practice_area_required,
          urgency_level,
          posted_date,
          timeline_deadline,
          payment_type,
          hourly_rate,
          fixed_budget,
          job_status
        )
      `)
      .eq('lawyer_id', profile.id)
      .in('status', ['submitted', 'under_review'])
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(limit);

    if (asRespondentError) throw asRespondentError;

    // Get jobs posted by the user
    const { data: myJobs, error: myJobsError } = await supabase
      .from('jobs')
      .select('id')
      .eq('posted_by', userId);

    if (myJobsError) throw myJobsError;

    const postedJobIds = (myJobs || []).map(j => j.id);

    let asPosterData: any[] = [];
    if (postedJobIds.length > 0) {
      const { data, error } = await supabase
        .from('job_responses')
        .select(`
          id,
          job_id,
          lawyer_id,
          status,
          negotiation_round,
          updated_at,
          jobs!job_responses_job_id_fkey (
            id,
            posted_by,
            job_title,
            job_description,
            practice_area_required,
            urgency_level,
            posted_date,
            timeline_deadline,
            payment_type,
            hourly_rate,
            fixed_budget,
            job_status
          )
        `)
        .in('job_id', postedJobIds)
        .in('status', ['submitted', 'under_review'])
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      asPosterData = data || [];
    }

    const asRespondentMapped = (asRespondentData || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      lawyer_id: item.lawyer_id,
      status: item.status,
      negotiation_round: item.negotiation_round,
      updated_at: item.updated_at,
      job: item.jobs as Job,
      actor: 'respondent' as const,
    }));

    const asPosterMapped = (asPosterData || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      lawyer_id: item.lawyer_id,
      status: item.status,
      negotiation_round: item.negotiation_round,
      updated_at: item.updated_at,
      job: item.jobs as Job,
      actor: 'poster' as const,
    }));

    // Merge, sort by updated_at desc, and limit
    const merged = [...asRespondentMapped, ...asPosterMapped]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, limit);

    return merged;
  }

  /**
   * Get jobs posted by the current user
   */
  static async getMyJobPostings(userId: string, limit: number = 10): Promise<MyJobPosting[]> {
    const { data: jobs, error: jobsError } = await supabase
      .from('jobs')
      .select('*')
      .eq('posted_by', userId)
      .order('posted_date', { ascending: false })
      .limit(limit);

    if (jobsError) throw jobsError;

    if (!jobs || jobs.length === 0) {
      return [];
    }

    // Get response counts for each job
    const jobIds = jobs.map(job => job.id);
    const { data: responseCounts, error: responseError } = await supabase
      .from('job_responses')
      .select('job_id')
      .in('job_id', jobIds);

    if (responseError) throw responseError;

    // Count responses per job
    const responseCountMap = (responseCounts || []).reduce((acc, response) => {
      acc[response.job_id] = (acc[response.job_id] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Check for active negotiations
    const { data: activeNegotiations, error: negotiationError } = await supabase
      .from('job_responses')
      .select('job_id')
      .in('job_id', jobIds)
      .in('status', ['submitted', 'under_review'])
      .eq('is_active', true);

    if (negotiationError) throw negotiationError;

    const hasActiveNegotiationsMap = (activeNegotiations || []).reduce((acc, negotiation) => {
      acc[negotiation.job_id] = true;
      return acc;
    }, {} as Record<string, boolean>);

    return jobs.map(job => ({
      ...job,
      response_count: responseCountMap[job.id] || 0,
      has_active_negotiations: hasActiveNegotiationsMap[job.id] || false
    }));
  }
}