// Core Job Types
export interface Job {
  id: string;
  job_title: string;
  job_description: string;
  practice_area_required: string;
  posted_by: string;
  posted_date: string | null;
  job_status: JobStatus;
  urgency_level: UrgencyLevel;
  matter_complexity: MatterComplexity;
  confidentiality_level: ConfidentialityLevel;
  
  // Scope
  job_scope: string | null;
  
  // Budget & Payment - Streamlined (legacy fields removed)
  hourly_rate: number | null;
  fixed_budget: number | null;
  payment_type: "hourly" | "fixed_price" | "open_to_offer" | null;
  payment_terms: string | null; // Legacy - use invoice_payment_terms and milestone_breakdown_strategy
  // New payment system fields
  invoice_payment_terms: string | null;
  milestone_breakdown_strategy: string | null;
  upfront_percentage: number | null;
  // Advanced billing flags
  client_payment_contingent?: boolean | null;
  fee_split_enabled?: boolean | null;
  
  // Timeline
  estimated_hours: number | null;
  preferred_start_date: string | null;
  timeline_deadline: string | null;
  timeout_date: string | null;
  auto_timeout_hours: number | null;
  
  // Requirements
  required_skills: string[] | null;
  location_requirements: string | null;
  special_requirements: string | null;
  document_requirements: string | null;
  communication_preferences: string | null;
  
  // Client Info
  client_name_coded: string | null;
  client_industry: string | null;
  
  // System
  distribution_method: string | null;
  matter_type: string | null;
  created_at: string | null;
  updated_at: string | null;
  
  // Relations
  milestones?: import('./milestone.types').DatabaseMilestone[];
}

// Job Status Enums
export type JobStatus = 'posted' | 'in_progress' | 'completed' | 'cancelled';
export type UrgencyLevel = 'low' | 'medium' | 'high' | 'urgent' | 'standard' | 'flexible';
export type MatterComplexity = 'simple' | 'moderate' | 'complex' | 'highly_complex';
export type ConfidentialityLevel = 'low' | 'medium' | 'high' | 'strict';

// Job Creation/Update DTOs
export interface CreateJobRequest {
  job_title: string;
  job_description: string;
  practice_area_required: string;
  job_scope?: string;
  matter_type?: string;
  urgency_level?: UrgencyLevel;
  matter_complexity?: MatterComplexity;
  confidentiality_level?: ConfidentialityLevel;
  // Legacy fields removed: budget_range_min/max, hourly_rate_min/max
  hourly_rate?: number;
  fixed_budget?: number;
  payment_type?: "hourly" | "fixed_price" | "open_to_offer";
  payment_terms?: string; // Legacy field for backwards compatibility
  // New payment system fields
  invoice_payment_terms?: string;
  milestone_breakdown_strategy?: string;
  upfront_percentage?: number;
  estimated_hours?: number;
  preferred_start_date?: string;
  timeline_deadline?: string;
  timeout_date?: string | null;
  auto_timeout_hours?: number | null;
  required_skills?: string[];
  location_requirements?: string;
  special_requirements?: string;
  document_requirements?: string;
  communication_preferences?: string;
  client_industry?: string;
  client_name_coded?: string;
  estimated_expenses?: number;
  expense_policy?: import('./milestone.types').ExpensePolicy;
  distribution_method?: string;
  // Advanced billing flags (job-level terms)
  client_payment_contingent?: boolean;
  fee_split_enabled?: boolean;
  // Contingent release configuration
  contingent_release_days?: number;
  release_grace_business_days?: number;
}

export interface UpdateJobRequest extends Partial<CreateJobRequest> {
  id: string;
}

// Job with Relations
export interface JobWithPoster extends Job {
  poster: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    email: string;
  };
}

import { JobResponse } from "./negotiation.types";

export interface JobWithResponses extends Job {
  responses: JobResponse[];
  responseCount: number;
}

// Job Filters & Search
export interface JobFilters {
  practice_area?: string;
  urgency_level?: UrgencyLevel[];
  matter_complexity?: MatterComplexity[];
  confidentiality_level?: ConfidentialityLevel[];
  budget_min?: number;
  budget_max?: number;
  location?: string;
  skills?: string[];
  posted_after?: string;
  posted_before?: string;
  status?: JobStatus[];
  exclude_posted_by?: string;
}

export interface JobSearchCriteria extends JobFilters {
  query?: string;
  sort_by?: 'posted_date' | 'deadline' | 'budget' | 'urgency';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}
