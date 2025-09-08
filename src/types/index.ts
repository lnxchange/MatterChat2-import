// Types index - clean types with proper domains structure
/**
 * Centralized type exports
 * Re-exports all types for easy importing across the application
 */

// Domain types
export * from './domains';

// Dashboard types
export * from './dashboard-search.types';

// Legacy types (for backward compatibility) - deprecated jobResponse.ts removed
export * from './guild/email';

// Result types (with explicit re-exports to avoid conflicts)
export type { Result, Success, Failure } from '../lib/types/result';

// Repository contracts (with explicit re-exports to avoid conflicts)
export type { 
  BaseRepository, 
  JobRepository, 
  UserRepository as RepoUserInterface, 
  MatterRepository,
  RepositoryFactory,
  DatabaseAdapter,
  AuthAdapter,
  StorageAdapter,
  RealtimeAdapter
} from '../lib/contracts/repositories';

// Configuration types
export type { FeatureConfig } from '../lib/config/features';

// Notification types
export type { NotificationOptions, ToastNotification } from '../lib/notifications';

// Error types (simplified to avoid conflicts)
export type { ValidationError as AppValidationError } from '../lib/errors';

// Common utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredOnly<T, K extends keyof T> = Pick<T, K>;
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

// Database operation types
export interface DatabaseOptions {
  useCache?: boolean;
  timeout?: number;
  retries?: number;
}

export interface QueryOptions extends DatabaseOptions {
  orderBy?: { field: string; direction: 'asc' | 'desc' }[];
  limit?: number;
  offset?: number;
}

// Form validation types
export interface FormValidationRule<T = unknown> {
  required?: boolean;
  pattern?: RegExp;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  custom?: (value: T) => boolean | string;
}

export interface FormField<T = unknown> {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select' | 'checkbox' | 'file' | 'date';
  defaultValue?: T;
  placeholder?: string;
  rules?: FormValidationRule<T>;
  options?: { value: string | number | boolean; label: string }[];
  disabled?: boolean;
  hidden?: boolean;
}

// UI Component types
export interface ComponentTheme {
  primary: string;
  secondary: string;
  accent: string;
  neutral: string;
  base: string;
  info: string;
  success: string;
  warning: string;
  error: string;
}

export interface ComponentSize {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
}

import { User } from './domains';
import { ToastNotification } from '../lib/notifications';

// Application state types
export interface AppState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  theme: 'light' | 'dark' | 'system';
  notifications: ToastNotification[];
}

// Navigation types
export interface NavItem {
  label: string;
  href: string;
  icon?: string;
  badge?: string | number;
  children?: NavItem[];
  requiresAuth?: boolean;
  adminOnly?: boolean;
}

// File upload types
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface FileUploadOptions {
  maxSize?: number;
  allowedTypes?: string[];
  multiple?: boolean;
  onProgress?: (progress: UploadProgress) => void;
  onComplete?: (files: string[]) => void;
  onError?: (error: Error) => void;
}

// Search and filter types
export interface SearchFilters {
  query?: string;
  category?: string;
  status?: string;
  dateRange?: {
    from: Date;
    to: Date;
  };
  tags?: string[];
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  filters: SearchFilters;
}

// Pagination types
export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

// Loading states
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncState<T> {
  data: T | null;
  loading: LoadingState;
  error: string | null;
  lastUpdated?: Date;
}

// Environment types
export type Environment = 'development' | 'staging' | 'production';

// Feature flag types
export interface FeatureFlag {
  name: string;
  enabled: boolean;
  description?: string;
  rolloutPercentage?: number;
  conditions?: Record<string, unknown>;
}