// Core Negotiation Types
export interface JobResponse {
  id: string;
  job_id: string;
  lawyer_id: string;
  response_type: ResponseType;
  status: ResponseStatus;
  negotiation_round: number;
  parent_response_id: string | null;
  is_active: boolean;
  was_accepted_as_is?: boolean;
  
  // Proposal Details
  proposed_rate: number | null;
  fixed_price_amount: number | null;
  payment_type: PaymentType;
  payment_terms: string | null;
  estimated_hours: number | null;
  proposed_start_date: string | null;
  estimated_delivery_date: string | null;
  
  // Terms & Requirements
  special_requirements: string | null;
  counter_terms: string | null;
  change_summary: string | null;
  
  // Timestamps
  created_at: string;
  updated_at: string;
}

// Negotiation Enums
export type ResponseType = 'initial' | 'counter_offer' | 'acceptance' | 'revision';
export type ResponseStatus = 'submitted' | 'under_review' | 'accepted' | 'rejected' | 'expired';
export type PaymentType = 'hourly' | 'fixed_price' | 'milestone_based' | 'retainer';

// Negotiation Thread
export interface NegotiationThread {
  id: string;
  job_id: string;
  lawyer_id: string;
  current_active_response_id: string | null;
  thread_status: ThreadStatus;
  whose_turn: string; // 'job_poster' | 'lawyer'
  created_at: string;
  updated_at: string;
}

export type ThreadStatus = 'negotiating' | 'accepted' | 'rejected' | 'expired' | 'withdrawn';

// Negotiation Changes Tracking
export interface NegotiationChange {
  id: string;
  from_response_id: string | null;
  to_response_id: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  change_type: ChangeType;
  created_at: string;
}

export type ChangeType = 'rate_change' | 'terms_change' | 'timeline_change' | 'scope_change';

// Response with Relations
export interface JobResponseWithLawyer extends JobResponse {
  lawyer: {
    id: string;
    user_id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    specialization_tags: string[] | null;
    rating_score: number | null;
    review_count: number | null;
    profile_picture: string | null;
  };
}

export interface JobResponseWithJob extends JobResponse {
  job: {
    id: string;
    job_title: string;
    practice_area_required: string;
    urgency_level: string;
    // Legacy budget range fields removed - use fixed_budget or hourly_rate instead
    payment_type: string | null;
    fixed_budget: number | null;
    hourly_rate: number | null;
  };
}

// Negotiation DTOs
export interface CreateResponseRequest {
  job_id: string;
  response_type?: ResponseType;
  proposed_rate?: number;
  fixed_price_amount?: number;
  payment_type: PaymentType;
  payment_terms?: string;
  estimated_hours?: number;
  proposed_start_date?: string;
  estimated_delivery_date?: string;
  special_requirements?: string;
  was_accepted_as_is?: boolean;
}

export interface CreateCounterOfferRequest {
  parent_response_id: string;
  proposed_rate?: number;
  fixed_price_amount?: number;
  payment_terms?: string;
  estimated_hours?: number;
  proposed_start_date?: string;
  estimated_delivery_date?: string;
  counter_terms?: string;
  change_summary?: string;
}

export interface AcceptResponseRequest {
  response_id: string;
  final_terms?: string;
  start_date?: string;
}

// Negotiation History
export interface NegotiationHistory {
  thread: NegotiationThread;
  responses: Array<JobResponseWithLawyer & {
    changes?: NegotiationChange[];
  }>;
  timeline: Array<{
    id: string;
    type: 'response' | 'counter_offer' | 'acceptance' | 'rejection';
    actor: 'job_poster' | 'lawyer';
    timestamp: string;
    data: unknown;
  }>;
}

// Negotiation Status
export interface NegotiationStatus {
  status: ThreadStatus;
  whose_turn: 'job_poster' | 'lawyer';
  current_round: number;
  total_rounds: number;
  last_activity: string;
  can_accept: boolean;
  can_counter: boolean;
  can_reject: boolean;
}