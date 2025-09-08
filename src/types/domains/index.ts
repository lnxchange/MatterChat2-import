// Re-export all domain types for easy importing
export * from './job.types';
export * from './user.types';
export * from './message.types';
export * from './negotiation.types';
export * from './matter-change.types';

// Common Types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface SearchResult<T> {
  results: T[];
  total_count: number;
  query: string;
  filters_applied: Record<string, unknown>;
  execution_time_ms: number;
}

// Common Enums
export type SortOrder = 'asc' | 'desc';

export interface BaseFilters {
  limit?: number;
  offset?: number;
  sort_by?: string;
  sort_order?: SortOrder;
}

// Error Types
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ApiError {
  message: string;
  code: string;
  details?: ValidationError[];
  timestamp: string;
}

// Event Types (for real-time updates)
export type EventType = 
  | 'job_created'
  | 'job_updated' 
  | 'response_submitted'
  | 'counter_offer_made'
  | 'response_accepted'
  | 'response_rejected'
  | 'message_sent'
  | 'notification_created';

export interface DomainEvent {
  id: string;
  type: EventType;
  entity_type: 'job' | 'response' | 'message' | 'user';
  entity_id: string;
  user_id: string;
  data: Record<string, unknown>;
  timestamp: string;
}