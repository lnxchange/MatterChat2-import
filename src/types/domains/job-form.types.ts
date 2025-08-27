import { Milestone, JobExpense, ExpensePolicy } from './milestone.types';

// Enum types for payment system
export type InvoicePaymentTerms = 'due_on_receipt' | 'net_7' | 'net_15' | 'net_30' | 'net_60' | 'net_90';
export type MilestoneBreakdownStrategy = 'single_payment_at_completion' | '100%_upfront' | 'upfront_and_completion_split' | 'custom_milestones';

export interface JobFormData {
  job_title: string;
  job_description: string;
  practice_area_required: string;
  matter_type: string;
  your_reference: string;
  scope: string;
  budget_type: "hourly" | "fixed_price" | "open_to_offer";
  hourly_rate: string;
  fixed_budget: string;
  timeline_deadline: string;
  urgency_level: "urgent" | "standard" | "flexible";
  required_skills: string;
  location_requirements: string;
  preferred_start_date: string;
  special_requirements: string;
  client_industry: string;
  matter_complexity: "simple" | "moderate" | "complex" | "highly_complex" | "unknown";
  document_requirements: string;
  // Legacy field for backwards compatibility - will be removed eventually
  payment_terms: string;
  // New payment system fields
  invoice_payment_terms: InvoicePaymentTerms;
  milestone_breakdown_strategy: MilestoneBreakdownStrategy;
  upfront_percentage?: number;
  // Advanced billing flags
  client_payment_contingent: boolean;
  fee_split_enabled: boolean;
  // Contingent release configuration
  contingent_release_days?: number; // default 60
  release_grace_business_days?: number; // default 5
  distribution_method: "selected_members" | "jobs_board" | "both";
  selected_members: string[];
  post_to_jobs_board: boolean;
  documents: File[];
  job_expiry: "no_expiry" | "7_days" | "14_days" | "30_days" | "60_days";
  milestones: Milestone[];
  expenses: JobExpense[];
  expense_policy: ExpensePolicy;
  estimated_expenses: number;
}

export interface BudgetConfiguration {
  budget_type: "hourly" | "fixed_price" | "open_to_offer";
  hourly_rate?: string;
  fixed_budget?: string;
  // Legacy field for backwards compatibility
  payment_terms: string;
  // New payment system fields
  invoice_payment_terms: InvoicePaymentTerms;
  milestone_breakdown_strategy: MilestoneBreakdownStrategy;
  upfront_percentage?: number;
  preferred_start_date: string;
  timeline_deadline: string;
  urgency_level: "urgent" | "standard" | "flexible";
  milestones: Milestone[];
  expenses: JobExpense[];
  expense_policy: ExpensePolicy;
  estimated_expenses: number;
  // Advanced billing flags
  client_payment_contingent: boolean;
  fee_split_enabled: boolean;
  // Contingent release configuration
  contingent_release_days?: number; // default 60
  release_grace_business_days?: number; // default 5
}

export interface BasicJobInformation {
  job_title: string;
  job_description: string;
  practice_area_required: string;
  matter_type: string;
  your_reference: string;
  scope: string;
}

export interface RequirementsAndDocuments {
  required_skills: string;
  location_requirements: string;
  special_requirements: string;
  client_industry: string;
  matter_complexity: "simple" | "moderate" | "complex" | "highly_complex" | "unknown";
  document_requirements: string;
  documents: File[];
}

export interface DistributionConfiguration {
  distribution_method: "selected_members" | "jobs_board" | "both";
  selected_members: string[];
  post_to_jobs_board: boolean;
  job_expiry: "no_expiry" | "7_days" | "14_days" | "30_days" | "60_days";
}