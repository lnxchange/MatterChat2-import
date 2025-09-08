import { supabase } from "@/integrations/supabase/client";
import { Job } from "@/types/domains/job.types";
import { JobResponse } from "@/types/domains/negotiation.types";
import { ProfileRow } from "@/lib/supabase/type-helpers";

export interface DisplayProfile {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  practice_name: string | null;
  profile_picture: string | null;
}

export interface JobInvitation {
  id: string;
  job_id: string;
  sent_at: string;
  viewed_at: string | null;
  responded_at: string | null;
  job: Job;
  poster_profile?: DisplayProfile;
}

export interface ActiveNegotiation {
  id: string;
  job_id: string;
  lawyer_id: string;
  status: string;
  negotiation_round: number;
  updated_at: string;
  job: Job;
  counterparty_profile?: DisplayProfile;
}

export interface CombinedActiveNegotiation extends ActiveNegotiation {
  actor: 'poster' | 'respondent';
}

export interface MyJobPosting extends Job {
  response_count: number;
  has_active_negotiations: boolean;
  latest_responder_profile?: DisplayProfile;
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
      .eq('member_id', profile.id)
      .order('sent_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    // Get unique poster user IDs for batch profile fetch
    const posterUserIds = [...new Set(data?.map(item => item.jobs?.posted_by).filter(Boolean))];
    
    // Fetch poster profiles
    let posterProfiles: DisplayProfile[] = [];
    if (posterUserIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .in('user_id', posterUserIds);
      
      if (!profilesError && profiles) {
        posterProfiles = profiles;
      }
    }

    return (data || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      sent_at: item.sent_at,
      viewed_at: item.viewed_at,
      responded_at: item.responded_at,
      job: item.jobs as Job,
      poster_profile: posterProfiles.find(p => p.user_id === item.jobs?.posted_by)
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

    // Get unique poster user IDs for batch profile fetch
    const posterUserIds = [...new Set(data?.map(item => item.jobs?.posted_by).filter(Boolean))];
    
    // Fetch poster profiles (counterparty for lawyers)
    let posterProfiles: DisplayProfile[] = [];
    if (posterUserIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .in('user_id', posterUserIds);
      
      if (!profilesError && profiles) {
        posterProfiles = profiles;
      }
    }

    return (data || []).map(item => ({
      id: item.id,
      job_id: item.job_id,
      lawyer_id: item.lawyer_id,
      status: item.status,
      negotiation_round: item.negotiation_round,
      updated_at: item.updated_at,
      job: item.jobs as Job,
      counterparty_profile: posterProfiles.find(p => p.user_id === item.jobs?.posted_by)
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

    let asPosterData: (JobResponse & { jobs: Job })[] = [];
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
      asPosterData = (data || []) as any;
    }

    // Get all unique poster user IDs and lawyer profile IDs for batch profile fetch
    const posterUserIds = [...new Set([
      ...(asRespondentData || []).map(item => item.jobs?.posted_by),
      ...(asPosterData || []).map(item => item.jobs?.posted_by)
    ].filter(Boolean))];
    
    const lawyerProfileIds = [...new Set([
      ...(asRespondentData || []).map(item => item.lawyer_id),
      ...(asPosterData || []).map(item => item.lawyer_id)
    ].filter(Boolean))];

    // Fetch poster profiles
    let posterProfiles: DisplayProfile[] = [];
    if (posterUserIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .in('user_id', posterUserIds);
      
      if (!profilesError && profiles) {
        posterProfiles = profiles;
      }
    }

    // Fetch lawyer profiles
    let lawyerProfiles: (DisplayProfile & { id: string })[] = [];
    if (lawyerProfileIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id, first_name, last_name, practice_name, profile_picture')
        .in('id', lawyerProfileIds);
      
      if (!profilesError && profiles) {
        lawyerProfiles = profiles;
      }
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
      counterparty_profile: posterProfiles.find(p => p.user_id === item.jobs?.posted_by)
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
      counterparty_profile: lawyerProfiles.find(p => p.id === item.lawyer_id)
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

    // Get latest responder for each job with active negotiations
    const jobsWithActiveNegotiations = jobs.filter(job => hasActiveNegotiationsMap[job.id]);
    const latestResponders: Record<string, DisplayProfile> = {};
    
    if (jobsWithActiveNegotiations.length > 0) {
      const { data: latestResponses, error: latestError } = await supabase
        .from('job_responses')
        .select(`
          job_id,
          lawyer_id,
          updated_at,
          lawyer_id
        `)
        .in('job_id', jobsWithActiveNegotiations.map(j => j.id))
        .in('status', ['submitted', 'under_review'])
        .eq('is_active', true)
        .order('updated_at', { ascending: false });

      if (!latestError && latestResponses) {
        // Get unique lawyer profile IDs and fetch their profiles
        const lawyerIds = [...new Set(latestResponses.map(r => r.lawyer_id))];
        
        const { data: lawyerProfiles, error: lawyerProfilesError } = await supabase
          .from('profiles')
          .select('id, user_id, first_name, last_name, practice_name, profile_picture')
          .in('id', lawyerIds);

        if (!lawyerProfilesError && lawyerProfiles) {
          // Group by job_id and take the latest responder for each job
          latestResponses.forEach(response => {
            if (!latestResponders[response.job_id]) {
              const profile = lawyerProfiles.find(p => p.id === response.lawyer_id);
              if (profile) {
                latestResponders[response.job_id] = {
                  user_id: profile.user_id,
                  first_name: profile.first_name,
                  last_name: profile.last_name,
                  practice_name: profile.practice_name,
                  profile_picture: profile.profile_picture
                };
              }
            }
          });
        }
      }
    }

    return jobs.map(job => ({
      ...job,
      response_count: responseCountMap[job.id] || 0,
      has_active_negotiations: hasActiveNegotiationsMap[job.id] || false,
      latest_responder_profile: latestResponders[job.id]
    })) as MyJobPosting[];
  }
}