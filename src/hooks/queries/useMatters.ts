import { useQuery } from '@tanstack/react-query';
import { mattersRepo } from '@/lib/repos/mattersRepo';
import { queryKeys } from '@/lib/queryKeys';

export function useMatterById(matterId: string | undefined) {
  return useQuery({
    queryKey: matterId ? queryKeys.matters.detail(matterId) : ['matters', 'detail', 'missing'],
    queryFn: () => mattersRepo.getById(matterId!),
    enabled: !!matterId,
    staleTime: 60_000,
  });
}

export function useUserMatters(userId: string | undefined) {
  return useQuery({
    queryKey: userId ? queryKeys.matters.listForUser(userId) : ['matters', 'for-user', 'missing'],
    queryFn: () => mattersRepo.listForUser(userId!),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

export function useMatterDocuments(matterId: string | undefined, category?: 'correspondence' | 'drafts') {
  return useQuery({
    queryKey: matterId ? queryKeys.matters.documents(matterId, category) : ['matters', 'documents', 'missing', category ?? 'all'],
    queryFn: () => mattersRepo.documents(matterId!, category),
    enabled: !!matterId,
    staleTime: 30_000,
  });
}
