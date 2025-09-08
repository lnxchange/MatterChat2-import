/**
 * Repository contracts and interfaces
 * Defines the standard interfaces that all repository implementations must follow
 */

import type { Result } from '@/lib/types/result';
import type { 
  Job, 
  JobSearchCriteria, 
  PaginatedResponse, 
  BaseFilters,
  MatterChangeRequest
} from '@/types/domains';

// Local interface for documents until types are unified
export interface MatterDocument {
  id: string;
  matter_id: string;
  category?: string;
  file_name: string;
  file_url: string;
  uploaded_at: string;
}

export interface User {
  id: string;
  email?: string;
  user_id: string;
  first_name?: string;
  last_name?: string;
  practice_name?: string;
  phone?: string;
  specialization_tags?: string[];
  work_specialties?: string;
  about_me?: string;
  linkedin?: string;
  website?: string;
  address?: string;
  preferred_communication?: string;
  practice_description?: string;
  abn?: string;
  display_name?: string;
  profile_picture?: string;
  practice_areas?: string[];
  rating_score?: number;
  review_count?: number;
}

interface Matter {
  id: string;
  title: string;
  description: string;
  status: string;
}

/**
 * Base repository interface with common CRUD operations
 */
export interface BaseRepository<T, TId = string> {
  getById(id: TId): Promise<Result<T | null, Error>>;
  list(filters?: BaseFilters): Promise<Result<PaginatedResponse<T>, Error>>;
  create(data: Partial<T>): Promise<Result<T, Error>>;
  update(id: TId, data: Partial<T>): Promise<Result<T, Error>>;
  delete(id: TId): Promise<Result<boolean, Error>>;
}

/**
 * Job repository contract
 */
export interface JobRepository extends BaseRepository<Job> {
  search(criteria: JobSearchCriteria): Promise<Result<PaginatedResponse<Job>, Error>>;
  searchByText(term: string, limit?: number): Promise<Result<Job[], Error>>;
  getByPoster(userId: string, limit?: number): Promise<Result<Job[], Error>>;
  getRecent(hours?: number, limit?: number): Promise<Result<Job[], Error>>;
  getByPracticeArea(area: string, limit?: number): Promise<Result<Job[], Error>>;
  getApproachingDeadline(days?: number): Promise<Result<Job[], Error>>;
  getInvitations(userId: string, limit?: number): Promise<Result<Job[], Error>>;
  getActiveNegotiations(userId: string, limit?: number): Promise<Result<Job[], Error>>;
}

/**
 * User repository contract
 */
export interface UserRepository extends BaseRepository<User> {
  getByEmail(email: string): Promise<Result<User | null, Error>>;
  getCurrentUser(): Promise<Result<User | null, Error>>;
  updateProfile(data: Partial<User>): Promise<Result<User, Error>>;
  searchByName(name: string, limit?: number): Promise<Result<User[], Error>>;
}

/**
 * Matter repository contract
 */
export interface MatterRepository {
  getById(matterId: string): Promise<Result<Matter, Error>>;
  listForUser(userId: string): Promise<Result<Matter[], Error>>;
  getDocuments(matterId: string, category?: string): Promise<Result<MatterDocument[], Error>>;
  getChangeRequests(matterId: string): Promise<Result<MatterChangeRequest[], Error>>;
}

/**
 * Repository factory interface
 */
export interface RepositoryFactory {
  jobs(): JobRepository;
  users(): UserRepository;
  matters(): MatterRepository;
}

/**
 * Database adapter interface
 */
export interface DatabaseAdapter {
  query<T>(table: string, query: DatabaseQuery): Promise<Result<T[], Error>>;
  queryOne<T>(table: string, query: DatabaseQuery): Promise<Result<T | null, Error>>;
  insert<T>(table: string, data: Partial<T>): Promise<Result<T, Error>>;
  update<T>(table: string, id: string, data: Partial<T>): Promise<Result<T, Error>>;
  delete(table: string, id: string): Promise<Result<boolean, Error>>;
  rpc<T>(functionName: string, params?: Record<string, unknown>): Promise<Result<T, Error>>;
}

export interface DatabaseQuery {
  select?: string[];
  where?: Record<string, unknown>;
  orderBy?: { column: string; direction: 'asc' | 'desc' }[];
  limit?: number;
  offset?: number;
  joins?: {
    table: string;
    on: string;
    type?: 'inner' | 'left' | 'right';
  }[];
}

/**
 * Authentication adapter interface
 */
export interface AuthAdapter {
  getCurrentUser(): Promise<Result<User | null, Error>>;
  signIn(email: string, password: string): Promise<Result<User, Error>>;
  signUp(email: string, password: string, userData?: Record<string, unknown>): Promise<Result<User, Error>>;
  signOut(): Promise<Result<void, Error>>;
  resetPassword(email: string): Promise<Result<void, Error>>;
  updatePassword(newPassword: string): Promise<Result<void, Error>>;
}

/**
 * Storage adapter interface
 */
export interface StorageAdapter {
  upload(bucket: string, path: string, file: File): Promise<Result<string, Error>>;
  download(bucket: string, path: string): Promise<Result<Blob, Error>>;
  delete(bucket: string, path: string): Promise<Result<void, Error>>;
  getPublicUrl(bucket: string, path: string): string;
  createSignedUrl(bucket: string, path: string, expiresIn?: number): Promise<Result<string, Error>>;
}

/**
 * Realtime adapter interface
 */
export interface RealtimeAdapter {
  subscribe<T>(
    table: string, 
    callback: (payload: RealtimePayload<T>) => void,
    options?: RealtimeSubscriptionOptions
  ): RealtimeSubscription;
  unsubscribe(subscription: RealtimeSubscription): void;
}

export interface RealtimePayload<T> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new?: T;
  old?: T;
  schema: string;
  table: string;
}

export interface RealtimeSubscriptionOptions {
  event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
  filter?: string;
  schema?: string;
}

export interface RealtimeSubscription {
  id: string;
  unsubscribe(): void;
}