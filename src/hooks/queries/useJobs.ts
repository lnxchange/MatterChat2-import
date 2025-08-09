import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { jobsRepo } from '@/lib/repos/jobsRepo';
import { queryKeys } from '@/lib/queryKeys';
import type { JobSearchCriteria } from '@/types/domains';

export function useJobById(jobId: string | undefined) {
  return useQuery({
    queryKey: jobId ? queryKeys.jobs.detail(jobId) : ['jobs', 'detail', 'missing'],
    queryFn: () => jobsRepo.getById(jobId!),
    enabled: !!jobId,
    staleTime: 60_000,
  });
}

export function useJobsList(criteria?: JobSearchCriteria) {
  return useQuery({
    queryKey: queryKeys.jobs.list(criteria ?? {}),
    queryFn: () => jobsRepo.list(criteria),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}

export function useJobInvitations(userId: string | undefined, limit = 10) {
  return useQuery({
    queryKey: userId ? queryKeys.jobs.invitations(userId) : ['jobs', 'invitations', 'missing'],
    queryFn: () => jobsRepo.invitations(userId!, limit),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

export function useActiveNegotiations(userId: string | undefined, limit = 10) {
  return useQuery({
    queryKey: userId ? queryKeys.jobs.negotiations(userId) : ['jobs', 'negotiations', 'missing'],
    queryFn: () => jobsRepo.activeNegotiationsCombined(userId!, limit),
    enabled: !!userId,
    staleTime: 15_000,
  });
}
