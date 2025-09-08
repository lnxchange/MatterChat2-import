import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MatterQueries } from "@/lib/api/queries/matterQueries";
import { toast } from "@/hooks/use-toast";
import type { 
  CreateChangeRequestInput, 
  ApproveChangeRequestInput,
  ChangeRequestWithApprovals 
} from "@/types/domains/matter-change.types";

// Query Keys
export const matterChangeRequestKeys = {
  all: ['matter-change-requests'] as const,
  matter: (matterId: string) => [...matterChangeRequestKeys.all, 'matter', matterId] as const,
  detail: (requestId: string) => [...matterChangeRequestKeys.all, 'detail', requestId] as const,
  pendingForUser: () => [...matterChangeRequestKeys.all, 'pending', 'user'] as const,
};

// Get change requests for a matter
export function useMatterChangeRequests(matterId: string) {
  return useQuery({
    queryKey: matterChangeRequestKeys.matter(matterId),
    queryFn: () => MatterQueries.getMatterChangeRequests(matterId),
    enabled: !!matterId,
  });
}

// Get single change request details
export function useChangeRequestDetails(requestId: string) {
  return useQuery({
    queryKey: matterChangeRequestKeys.detail(requestId),
    queryFn: () => MatterQueries.getChangeRequestById(requestId),
    enabled: !!requestId,
  });
}

// Get pending change requests for current user
export function useUserPendingChangeRequests() {
  return useQuery({
    queryKey: matterChangeRequestKeys.pendingForUser(),
    queryFn: () => MatterQueries.getUserPendingChangeRequests(),
  });
}

// Create change request mutation
export function useCreateChangeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateChangeRequestInput) => 
      MatterQueries.createChangeRequest(input),
    onSuccess: (data, variables) => {
      toast({
        title: "Change Request Created",
        description: "Your change request has been submitted for review.",
      });
      
      // Invalidate matter change requests
      queryClient.invalidateQueries({
        queryKey: matterChangeRequestKeys.matter(variables.matter_id)
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error Creating Change Request",
        description: error.message || "Failed to create change request. Please try again.",
        variant: "destructive",
      });
    },
  });
}

// Approve change request mutation
export function useApproveChangeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ApproveChangeRequestInput) => 
      MatterQueries.approveChangeRequest(input),
    onSuccess: (data, variables) => {
      toast({
        title: "Approval Submitted",
        description: "Your approval has been recorded.",
      });
      
      // Invalidate related queries
      queryClient.invalidateQueries({
        queryKey: matterChangeRequestKeys.detail(variables.request_id)
      });
      
      // Also invalidate the matter list to update counts
      queryClient.invalidateQueries({
        queryKey: matterChangeRequestKeys.pendingForUser()
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error Submitting Approval",
        description: error.message || "Failed to submit approval. Please try again.",
        variant: "destructive",
      });
    },
  });
}

// Implement change request mutation
export function useImplementChangeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (requestId: string) => 
      MatterQueries.implementChangeRequest(requestId),
    onSuccess: (data, requestId) => {
      toast({
        title: "Change Request Implemented",
        description: "The change request has been successfully implemented.",
      });
      
      // Invalidate change request details
      queryClient.invalidateQueries({
        queryKey: matterChangeRequestKeys.detail(requestId)
      });
      
      // Invalidate all matter-related queries to refresh data
      queryClient.invalidateQueries({
        queryKey: ['matters']
      });
      
      queryClient.invalidateQueries({
        queryKey: matterChangeRequestKeys.pendingForUser()
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error Implementing Change",
        description: error.message || "Failed to implement change request. Please try again.",
        variant: "destructive",
      });
    },
  });
}

// Utility hook for bulk operations
export function useMatterChangeRequestActions(matterId: string) {
  const createMutation = useCreateChangeRequest();
  const approveMutation = useApproveChangeRequest();
  const implementMutation = useImplementChangeRequest();

  return {
    createChangeRequest: createMutation.mutate,
    approveChangeRequest: approveMutation.mutate,
    implementChangeRequest: implementMutation.mutate,
    isCreating: createMutation.isPending,
    isApproving: approveMutation.isPending,
    isImplementing: implementMutation.isPending,
    isLoading: createMutation.isPending || approveMutation.isPending || implementMutation.isPending,
  };
}