// @deprecated Use JobResponse from negotiation.types.ts instead for consistency
export interface JobResponse {
  id: string;
  job_id: string;
  payment_type: string;
  proposed_rate: number;
  fixed_price_amount: number;
  estimated_hours: number;
  proposed_start_date: string;
  estimated_delivery_date: string;
  payment_terms: string;
  counter_terms: string;
  special_requirements: string;
  status: string;
  created_at: string;
  lawyer_id: string;
  response_type?: string;
  parent_response_id?: string;
  negotiation_round?: number;
  is_active?: boolean;
  change_summary?: string;
  negotiationStatus?: string;
  threadCount?: number;
  negotiationThread?: JobResponse[];
  whose_turn?: string;
  showViewNegotiation?: boolean;
  was_accepted_as_is?: boolean;
  profiles: {
    id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    practice_areas: string[];
    rating_score: number;
    review_count: number;
    practice_description: string;
    profile_picture?: string;
    display_name?: string;
    practice_name?: string;
    email?: string;
  };
}

import { Job } from './domains';

export interface JobResponseCardProps {
  response: JobResponse;
  job?: Job; // Job data for payment comparison
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (response: JobResponse) => void;
  processingResponse: string | null;
  onFinalizeJob?: (responseId: string, lawyerId: string) => void;
}