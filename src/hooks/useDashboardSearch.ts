import { useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardSearchResult, SearchMetadata } from '@/types/dashboard-search.types';
import { supabase } from '@/integrations/supabase/client';

export const useDashboardSearch = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<DashboardSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchMetadata, setSearchMetadata] = useState<SearchMetadata | null>(null);

  const performSearch = useCallback(async (query: string) => {
    if (!user || !query.trim()) {
      setResults([]);
      setSearchMetadata(null);
      return;
    }

    setIsLoading(true);
    const startTime = Date.now();

    try {
      // Search across all entity types in parallel
      const [invitations, negotiations, postings, matters] = await Promise.all([
        searchInvitations(query, user.id),
        searchNegotiations(query, user.id),
        searchPostings(query, user.id),
        searchMatters(query, user.id),
      ]);

      // Combine and rank results
      const allResults = [
        ...invitations,
        ...negotiations,
        ...postings,
        ...matters,
      ];

      // Sort by relevance score (highest first)
      allResults.sort((a, b) => b.relevanceScore - a.relevanceScore);

      // Take top 10 results
      const topResults = allResults.slice(0, 10);

      const searchTime = Date.now() - startTime;

      setResults(topResults);
      setSearchMetadata({
        totalResults: allResults.length,
        searchTime,
        tablesSearched: ['job_distributions', 'job_responses', 'jobs', 'matters'],
        resultCounts: {
          invitations: invitations.length,
          negotiations: negotiations.length,
          postings: postings.length,
          matters: matters.length,
        },
        searchQuery: query,
      });
    } catch (error) {
      console.error('Dashboard search error:', error);
      setResults([]);
      setSearchMetadata(null);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  return {
    results,
    isLoading,
    searchMetadata,
    performSearch,
  };
};

// Search functions for each entity type
async function searchInvitations(query: string, userId: string): Promise<DashboardSearchResult[]> {
  try {
    // Get user profile ID first
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (!profile) return [];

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
          client_name_coded,
          matter_type,
          client_industry,
          posted_by
        ),
        job_poster:jobs!job_distributions_job_id_fkey(posted_by)
      `)
      .eq('member_id', profile.id)
      .order('sent_at', { ascending: false })
      .limit(20);

    if (error) throw error;

    // Filter and score results
    const results: DashboardSearchResult[] = [];
    
    interface InvitationItem {
      id: string;
      job_id: string;
      sent_at: string;
      viewed_at: string | null;
      responded_at: string | null;
      jobs: {
        id: string;
        job_title: string;
        job_description: string;
        practice_area_required: string;
        urgency_level: string;
        client_name_coded: string;
        matter_type: string;
        client_industry: string;
        posted_by: string;
      } | null;
    }

    for (const item of (data as InvitationItem[]) || []) {
      const job = item.jobs;
      if (!job) continue;

      const searchText = [
        job.job_title,
        job.job_description,
        job.practice_area_required,
        job.client_name_coded,
        job.matter_type,
        job.client_industry,
      ].filter(Boolean).join(' ').toLowerCase();

      if (searchText.includes(query.toLowerCase())) {
        const score = calculateRelevanceScore(query, searchText, 'invitation', {
          isUnresponded: !item.responded_at,
          urgency: job.urgency_level,
          recency: item.sent_at,
        });

        results.push({
          id: item.id,
          type: 'invitation',
          title: job.job_title,
          description: job.job_description,
          context: `${job.practice_area_required} • ${job.urgency_level} urgency`,
          navigateTo: '/dashboard?tab=invitations',
          metadata: { jobId: job.id, sentAt: item.sent_at },
          relevanceScore: score,
          urgency: !item.responded_at ? job.urgency_level : undefined,
          matchedFields: getMatchedFields(query, {
            title: job.job_title,
            description: job.job_description,
            practiceArea: job.practice_area_required,
            clientName: job.client_name_coded,
          }),
          lastActivity: item.sent_at,
        });
      }
    }

    return results;
  } catch (error) {
    console.error('Error searching invitations:', error);
    return [];
  }
}

async function searchNegotiations(query: string, userId: string): Promise<DashboardSearchResult[]> {
  try {
    // Get user profile ID first
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (!profile) return [];

    const { data, error } = await supabase
      .from('job_responses')
      .select(`
        id,
        job_id,
        status,
        negotiation_round,
        updated_at,
        counter_terms,
        change_summary,
        jobs!job_responses_job_id_fkey (
          id,
          job_title,
          job_description,
          practice_area_required,
          urgency_level,
          client_name_coded,
          matter_type
        )
      `)
      .eq('lawyer_id', profile.id)
      .in('status', ['submitted', 'under_review'])
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(20);

    if (error) throw error;

    const results: DashboardSearchResult[] = [];
    
    interface NegotiationItem {
      id: string;
      job_id: string;
      status: string;
      negotiation_round: number;
      updated_at: string;
      counter_terms: string | null;
      change_summary: string | null;
      jobs: {
        id: string;
        job_title: string;
        job_description: string;
        practice_area_required: string;
        urgency_level: string;
        client_name_coded: string;
        matter_type: string;
      } | null;
    }

    for (const item of (data as NegotiationItem[]) || []) {
      const job = item.jobs;
      if (!job) continue;

      const searchText = [
        job.job_title,
        job.job_description,
        job.practice_area_required,
        job.client_name_coded,
        item.counter_terms,
        item.change_summary,
      ].filter(Boolean).join(' ').toLowerCase();

      if (searchText.includes(query.toLowerCase())) {
        const score = calculateRelevanceScore(query, searchText, 'negotiation', {
          isActive: item.status === 'under_review',
          negotiationRound: item.negotiation_round,
          recency: item.updated_at,
        });

        results.push({
          id: item.id,
          type: 'negotiation',
          title: job.job_title,
          description: job.job_description,
          context: `Round ${item.negotiation_round} • ${item.status}`,
          navigateTo: '/dashboard?tab=negotiations',
          metadata: { jobId: job.id, round: item.negotiation_round },
          relevanceScore: score,
          urgency: item.status === 'under_review' ? 'pending_response' : undefined,
          matchedFields: getMatchedFields(query, {
            title: job.job_title,
            description: job.job_description,
            counterTerms: item.counter_terms,
            changeSummary: item.change_summary,
          }),
          lastActivity: item.updated_at,
        });
      }
    }

    return results;
  } catch (error) {
    console.error('Error searching negotiations:', error);
    return [];
  }
}

async function searchPostings(query: string, userId: string): Promise<DashboardSearchResult[]> {
  try {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        id,
        job_title,
        job_description,
        practice_area_required,
        client_name_coded,
        matter_type,
        client_industry,
        job_status,
        posted_date,
        urgency_level
      `)
      .eq('posted_by', userId)
      .order('posted_date', { ascending: false })
      .limit(20);

    if (error) throw error;

    const results: DashboardSearchResult[] = [];
    
    for (const job of data || []) {
      const searchText = [
        job.job_title,
        job.job_description,
        job.practice_area_required,
        job.client_name_coded,
        job.matter_type,
        job.client_industry,
      ].filter(Boolean).join(' ').toLowerCase();

      if (searchText.includes(query.toLowerCase())) {
        const score = calculateRelevanceScore(query, searchText, 'posting', {
          isActive: job.job_status === 'posted',
          recency: job.posted_date,
        });

        results.push({
          id: job.id,
          type: 'posting',
          title: job.job_title,
          description: job.job_description,
          context: `${job.practice_area_required} • ${job.job_status}`,
          navigateTo: `/job-responses/${job.id}`,
          metadata: { status: job.job_status, postedDate: job.posted_date },
          relevanceScore: score,
          matchedFields: getMatchedFields(query, {
            title: job.job_title,
            description: job.job_description,
            practiceArea: job.practice_area_required,
            clientName: job.client_name_coded,
          }),
          lastActivity: job.posted_date,
        });
      }
    }

    return results;
  } catch (error) {
    console.error('Error searching postings:', error);
    return [];
  }
}

async function searchMatters(query: string, userId: string): Promise<DashboardSearchResult[]> {
  try {
    const { data, error } = await supabase
      .from('matters')
      .select(`
        id,
        title,
        description,
        status,
        last_activity_at,
        job_id,
        jobs (
          job_title,
          job_description,
          practice_area_required,
          client_name_coded
        )
      `)
      .or(`instructing_lawyer_id.eq.${userId},responding_lawyer_id.eq.${userId}`)
      .order('last_activity_at', { ascending: false })
      .limit(20);

    if (error) throw error;

    const results: DashboardSearchResult[] = [];
    
    interface MatterItem {
      id: string;
      title: string;
      description: string | null;
      status: string;
      last_activity_at: string;
      job_id: string;
      jobs: {
        job_title: string;
        job_description: string;
        practice_area_required: string;
        client_name_coded: string;
      } | null;
    }

    for (const matter of (data as MatterItem[]) || []) {
      const job = matter.jobs;
      const searchText = [
        matter.title,
        matter.description,
        job?.job_title,
        job?.job_description,
        job?.practice_area_required,
        job?.client_name_coded,
      ].filter(Boolean).join(' ').toLowerCase();

      if (searchText.includes(query.toLowerCase())) {
        const score = calculateRelevanceScore(query, searchText, 'matter', {
          isActive: matter.status === 'active',
          recency: matter.last_activity_at,
        });

        results.push({
          id: matter.id,
          type: 'matter',
          title: matter.title || job?.job_title || 'Untitled Matter',
          description: matter.description,
          context: `${matter.status} • ${job?.practice_area_required || 'Legal Matter'}`,
          navigateTo: `/matters/${matter.id}`,
          metadata: { status: matter.status, jobId: matter.job_id },
          relevanceScore: score,
          matchedFields: getMatchedFields(query, {
            title: matter.title,
            description: matter.description,
            jobTitle: job?.job_title,
            clientName: job?.client_name_coded,
          }),
          lastActivity: matter.last_activity_at,
        });
      }
    }

    return results;
  } catch (error) {
    console.error('Error searching matters:', error);
    return [];
  }
}

// Helper function to calculate relevance score
function calculateRelevanceScore(
  query: string,
  content: string,
  entityType: 'invitation' | 'negotiation' | 'posting' | 'matter',
  context: {
    isUnresponded?: boolean;
    isActive?: boolean;
    negotiationRound?: number;
    urgency?: string;
    recency: string;
  }
): number {
  let score = 0;

  // Base relevance score based on text matching
  const queryTerms = query.toLowerCase().split(' ');
  const contentLower = content.toLowerCase();
  
  queryTerms.forEach(term => {
    if (contentLower.includes(term)) {
      score += 10;
      // Bonus for exact matches
      if (contentLower.includes(query.toLowerCase())) {
        score += 5;
      }
    }
  });

  // Entity type priority (invitations are most urgent)
  const typePriority = {
    invitation: 40,
    negotiation: 30,
    posting: 20,
    matter: 10,
  };
  score += typePriority[entityType];

  // Context-specific bonuses
  if (context.isUnresponded || context.isActive) {
    score += 20;
  }

  if (context.urgency === 'urgent' || context.urgency === 'high') {
    score += 15;
  }

  // Recency bonus
  if (context.recency) {
    const daysSince = (Date.now() - new Date(context.recency).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSince < 7) {
      score += 10 - daysSince;
    }
  }

  return Math.round(score);
}

// Helper function to identify which fields matched the search
function getMatchedFields(query: string, fields: Record<string, string | null | undefined>): string[] {
  const matched: string[] = [];
  const queryLower = query.toLowerCase();

  Object.entries(fields).forEach(([fieldName, value]) => {
    if (value && value.toLowerCase().includes(queryLower)) {
      matched.push(fieldName);
    }
  });

  return matched;
}