export interface Milestone {
  id?: string;
  title: string;
  description?: string;
  amount: number;
  percentage?: number;
  due_date?: string;
  order_index: number;
  milestone_type: 'deliverable' | 'time_based' | 'payment_only';
  status?: string; // For database queries
}

export interface DatabaseMilestone {
  id: string;
  title: string;
  description: string | null;
  amount: number;
  percentage: number | null;
  due_date: string | null;
  order_index: number;
  milestone_type: string;
  status: string;
}

export interface JobExpense {
  id?: string;
  expense_type: string;
  description: string;
  estimated_amount: number;
  is_required: boolean;
  category?: string;
}

export interface ExpensePolicy {
  approval_required: boolean;
  auto_approval_limit: number;
  categories: string[];
  [key: string]: unknown; // Index signature for Supabase JSON compatibility
}

export interface ExpenseRequest {
  id?: string;
  matter_id?: string;
  job_id?: string;
  requested_by?: string;
  expense_type: string;
  description: string;
  amount: number;
  category?: string;
  receipt_url?: string;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  justification?: string;
  request_date?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ExpenseApproval {
  id?: string;
  expense_request_id: string;
  approved_by?: string;
  approval_date?: string;
  status: 'approved' | 'rejected';
  notes?: string;
  approved_amount?: number;
}

export const EXPENSE_CATEGORIES = [
  'Court Filing Fees',
  'Travel & Accommodation',
  'Expert Witness Fees',
  'Document Production',
  'Research & Investigation',
  'Translation Services',
  'Courier & Postage',
  'Technology & Software',
  'Other Professional Services',
  'Other'
] as const;

export type ExpenseCategory = typeof EXPENSE_CATEGORIES[number];