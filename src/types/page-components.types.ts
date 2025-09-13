// Page component types to resolve conflicts between domain and database types
import { Database } from '@/integrations/supabase/types';

// Helper type to convert database types to domain types
type DatabaseJob = Database['public']['Tables']['jobs']['Row'];
type DatabaseJobResponse = Database['public']['Tables']['job_responses']['Row'];
type DatabaseProfile = Database['public']['Tables']['profiles']['Row'];

// Extended types for page components with proper type safety
export interface PageJob extends Omit<DatabaseJob, 'job_status'> {
  job_status: 'posted' | 'completed' | 'cancelled';
  poster?: DatabaseProfile;
  responses_count?: number;
  user_response_status?: string;
  is_cancellable?: boolean;
}

export interface PageJobResponse extends Omit<DatabaseJobResponse, 'response_type' | 'status'> {
  response_type: 'initial' | 'counter_offer' | 'acceptance';
  status: 'submitted' | 'under_review' | 'accepted' | 'rejected';
  profiles?: DatabaseProfile;
  lawyer?: DatabaseProfile;
  negotiationStatus?: string;
  threadCount?: number;
  whose_turn?: 'job_poster' | 'lawyer';
  showViewNegotiation?: boolean;
}

export interface PageJobWithPoster extends PageJob {
  poster: DatabaseProfile;
}

export interface PageJobResponseWithLawyer extends PageJobResponse {
  lawyer: DatabaseProfile;
}

// Type for processed responses from queries
export interface ProcessedResponse extends PageJobResponse {
  profiles: DatabaseProfile;
  negotiationStatus: string;
  threadCount: number;
  whose_turn: 'job_poster' | 'lawyer';
  showViewNegotiation?: boolean;
}

// Loading states
export interface ComponentLoadingState {
  loading: boolean;
  error?: string;
  data?: any;
}

// Common component props
export interface BaseComponentProps {
  loading?: boolean;
  error?: string;
  className?: string;
}