/**
 * Supabase type helpers and utilities
 * Provides type-safe wrappers and utilities for database operations
 */
import { Database } from '@/integrations/supabase/types';

// Extract table types for easier use
export type Tables = Database['public']['Tables'];
export type Enums = Database['public']['Enums'];
export type Functions = Database['public']['Functions'];

// Row types for each table
export type JobRow = Tables['jobs']['Row'];
export type JobInsert = Tables['jobs']['Insert'];
export type JobUpdate = Tables['jobs']['Update'];

export type ProfileRow = Tables['profiles']['Row'];
export type ProfileInsert = Tables['profiles']['Insert'];
export type ProfileUpdate = Tables['profiles']['Update'];

export type JobResponseRow = Tables['job_responses']['Row'];
export type JobResponseInsert = Tables['job_responses']['Insert'];
export type JobResponseUpdate = Tables['job_responses']['Update'];

export type MatterRow = Tables['matters']['Row'];
export type MatterInsert = Tables['matters']['Insert'];
export type MatterUpdate = Tables['matters']['Update'];

export type MilestoneRow = Tables['milestones']['Row'];
export type MilestoneInsert = Tables['milestones']['Insert'];
export type MilestoneUpdate = Tables['milestones']['Update'];

export type JobExpenseRow = Tables['job_expenses']['Row'];
export type JobExpenseInsert = Tables['job_expenses']['Insert'];
export type JobExpenseUpdate = Tables['job_expenses']['Update'];

// JSON column type helpers
export type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

// Type-safe JSON casting
export function castToJson<T = JsonValue>(value: unknown): T {
  return value as T;
}

// Type-safe array casting
export function castToArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }
  return [];
}

// Helper for safe property access
export function safeGet<T>(obj: unknown, key: string, fallback: T): T {
  if (obj && typeof obj === 'object' && key in obj) {
    const value = (obj as any)[key];
    return value !== null && value !== undefined ? value : fallback;
  }
  return fallback;
}

// Profile attachment helper type
export interface WithProfile<T> {
  profiles?: ProfileRow | null;
}

// Type guard for checking if object has profile
export function hasProfile<T>(obj: T & WithProfile<T>): obj is T & { profiles: ProfileRow } {
  return obj.profiles !== null && obj.profiles !== undefined;
}