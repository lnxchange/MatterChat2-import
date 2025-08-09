import { MatterQueries } from '@/lib/api/queries/matterQueries';

// Repository layer for matters domain, delegating to existing query module
export const mattersRepo = {
  getById: (matterId: string) => MatterQueries.getMatterDetails(matterId),
  listForUser: (userId: string) => MatterQueries.getUserMatters(userId),
  documents: (matterId: string, category?: 'correspondence' | 'drafts') =>
    MatterQueries.getMatterDocuments(matterId, category),
  changeRequests: (matterId: string) => MatterQueries.getMatterChangeRequests(matterId),
};
