import { Job, JobSearchCriteria, PaginatedResponse } from '@/types/domains';
import { JobQueries, JobSearchQueries, DashboardQueries } from '@/lib/api/queries/job';

// Repository layer: thin wrappers around existing query modules.
// Purpose: single import surface + stable API for hooks/components.
export const jobsRepo = {
  getById: (jobId: string) => JobQueries.getJobById(jobId),

  list: (criteria?: JobSearchCriteria): Promise<PaginatedResponse<Job>> =>
    JobSearchQueries.getJobs(criteria),

  search: (term: string, limit?: number) => JobSearchQueries.searchJobs(term, limit),

  invitations: (userId: string, limit?: number) => DashboardQueries.getJobInvitations(userId, limit),

  activeNegotiations: (userId: string, limit?: number) => DashboardQueries.getActiveNegotiations(userId, limit),

  activeNegotiationsCombined: (userId: string, limit?: number) => DashboardQueries.getActiveNegotiationsCombined(userId, limit),

  myPostings: (userId: string, limit?: number) => DashboardQueries.getMyJobPostings(userId, limit),
};
