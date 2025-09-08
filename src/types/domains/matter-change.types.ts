// Matter Change Request Types
export interface MatterChangeRequest {
  id: string;
  matter_id: string;
  requested_by_user_id: string;
  status: ChangeRequestStatus;
  change_payload: ChangePayload;
  review_notes?: string;
  implemented_by?: string;
  implemented_at?: string;
  created_at: string;
  updated_at: string;
}

export type ChangeRequestStatus = 'proposed' | 'under_review' | 'approved' | 'rejected' | 'implemented';

export interface ChangeRequestApproval {
  id: string;
  request_id: string;
  approver_user_id: string;
  approver_role: ApproverRole;
  decision: ApprovalDecision;
  comments?: string;
  decided_at: string;
}

export type ApproverRole = 'instructing_lawyer' | 'responding_lawyer' | 'admin' | 'moderator';
export type ApprovalDecision = 'approved' | 'rejected';

// Change Payload Types
export interface ChangePayload {
  type: MatterChangeType;
  changes: Record<string, unknown>;
  reason: string;
  impact_description?: string;
}

export type MatterChangeType = 'matter_details' | 'payment_milestones' | 'billing_terms' | 'participants';

// Specific Change Types
export interface MatterDetailsChange {
  title?: string;
  description?: string;
  billing_type?: string;
  payment_terms?: string;
  hourly_rate?: number;
  estimated_completion_date?: string;
}

export interface PaymentMilestoneChange {
  operation: 'insert' | 'update' | 'delete';
  milestone_id?: string;
  milestone_data?: {
    title: string;
    description?: string;
    amount: number;
    percentage?: number;
    due_date?: string;
    order_index: number;
    milestone_type?: string;
    status?: string;
  };
}

export interface ParticipantChange {
  operation: 'add' | 'remove' | 'update_role';
  lawyer_profile_id: string;
  role?: string;
  status?: string;
}

// UI/UX Helper Types
export interface ChangeRequestWithApprovals extends MatterChangeRequest {
  approvals: ChangeRequestApproval[];
  requested_by: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
  };
  approvals_needed: number;
  approvals_received: number;
  can_approve: boolean;
  can_implement: boolean;
}

export interface CreateChangeRequestInput {
  matter_id: string;
  change_payload: ChangePayload;
}

export interface ApproveChangeRequestInput {
  request_id: string;
  decision: ApprovalDecision;
  comments?: string;
}

// Visual Diff Types
export interface ChangeDiff {
  field: string;
  old_value: unknown;
  new_value: unknown;
  change_type: 'added' | 'removed' | 'modified';
  display_name: string;
}

export interface MilestoneChangeDiff {
  operation: 'insert' | 'update' | 'delete';
  milestone_id?: string;
  title: string;
  old_data?: unknown;
  new_data?: unknown;
  changes?: ChangeDiff[];
}