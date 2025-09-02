// Import all classes first
import { BaseJobQueries } from './baseJobQueries.ts';
import { JobSearchQueries } from './jobSearchQueries.ts';
import { JobFilterQueries } from './jobFilterQueries.ts';
import { JobStatsQueries } from './jobStatsQueries.ts';
import { DashboardQueries } from './dashboardQueries.ts';

// Re-export all job query functionality for easy imports
export { BaseJobQueries } from './baseJobQueries.ts';
export { JobSearchQueries } from './jobSearchQueries.ts';
export { JobFilterQueries } from './jobFilterQueries.ts';
export { JobStatsQueries } from './jobStatsQueries.ts';
export { DashboardQueries } from './dashboardQueries.ts';

// Combined class for backward compatibility
export class JobQueries {
  // Base operations
  static getJobById = BaseJobQueries.getJobById;
  static getJobWithPoster = BaseJobQueries.getJobWithPoster;

  // Search operations
  static getJobs = JobSearchQueries.getJobs;
  static searchJobs = JobSearchQueries.searchJobs;

  // Filter operations
  static getJobsByPoster = JobFilterQueries.getJobsByPoster;
  static getRecentJobs = JobFilterQueries.getRecentJobs;
  static getJobsByPracticeArea = JobFilterQueries.getJobsByPracticeArea;
  static getJobsApproachingDeadline = JobFilterQueries.getJobsApproachingDeadline;

  // Stats operations
  static getJobStats = JobStatsQueries.getJobStats;

  // Dashboard operations
  static getJobInvitations = DashboardQueries.getJobInvitations;
  static getActiveNegotiations = DashboardQueries.getActiveNegotiations;
  static getMyJobPostings = DashboardQueries.getMyJobPostings;
}