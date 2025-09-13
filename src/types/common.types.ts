// Common utility types used across the application
export type NonNullable<T> = T extends null | undefined ? never : T;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredField<T, K extends keyof T> = T & Required<Pick<T, K>>;

// API response wrapper
export interface ApiResponse<T = any> {
  data: T;
  error?: string;
  success: boolean;
}

// Standard loading state
export interface LoadingState {
  loading: boolean;
  error?: string;
}

// Generic form state
export interface FormState<T = any> {
  data: T;
  errors: Record<string, string>;
  isSubmitting: boolean;
  isDirty: boolean;
}

// Pagination
export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

// Date range filter
export interface DateRange {
  startDate: Date | null;
  endDate: Date | null;
}

// Sort configuration
export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

// Filter state
export interface FilterState {
  search?: string;
  dateRange?: DateRange;
  sort?: SortConfig;
  [key: string]: any;
}