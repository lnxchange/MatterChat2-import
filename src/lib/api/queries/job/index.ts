// Import all classes first
import { BaseJobQueries } from './baseJobQueries';
import { JobSearchQueries } from './jobSearchQueries';
import { JobFilterQueries } from './jobFilterQueries';
import { JobStatsQueries } from './jobStatsQueries';
import { DashboardQueries } from './dashboardQueries';

// Re-export all job query functionality for easy imports
export { BaseJobQueries } from './baseJobQueries';
export { JobSearchQueries } from './jobSearchQueries';
export { JobFilterQueries } from './jobFilterQueries';
export { JobStatsQueries } from './jobStatsQueries';
export { DashboardQueries } from './dashboardQueries';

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