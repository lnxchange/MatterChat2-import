/**
 * Input validation layer for repository operations
 * Provides runtime validation with detailed error reporting
 */

import { z } from 'zod';
import { failure, success, type Result } from '@/lib/types/result';
import { isFeatureEnabled } from '@/lib/config/features';
import { ValidationError } from '@/lib/errors';

/**
 * Common validation schemas
 */
export const CommonSchemas = {
  id: z.string().uuid('Invalid ID format'),
  email: z.string().email('Invalid email format'),
  positiveNumber: z.number().positive('Must be a positive number'),
  nonEmptyString: z.string().min(1, 'Cannot be empty'),
  dateRange: z.object({
    from: z.date(),
    to: z.date()
  }).refine(data => data.to >= data.from, 'End date must be after start date'),
  
  jobSearchCriteria: z.object({
    query: z.string().optional(),
    practiceArea: z.string().optional(),
    location: z.string().optional(),
    budget: z.object({
      min: z.number().positive().optional(),
      max: z.number().positive().optional()
    }).optional(),
    page: z.number().int().positive().default(1),
    limit: z.number().int().positive().max(100).default(20)
  }).optional(),

  userProfile: z.object({
    displayName: z.string().min(2, 'Display name must be at least 2 characters'),
    email: z.string().email('Invalid email format'),
    practiceAreas: z.array(z.string()).optional(),
    location: z.string().optional()
  })
};

/**
 * Validates input using Zod schema
 */
export function validateInput<T>(
  data: unknown,
  schema: z.ZodSchema<T>
): Result<T, ValidationError> {
  // Skip validation if feature is disabled
  if (!isFeatureEnabled('enableInputValidation')) {
    return success(data as T);
  }

  try {
    const result = schema.parse(data);
    return success(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0];
      return failure(new ValidationError(
        firstError.message,
        firstError.path.join('.'),
        { code: firstError.code }
      ));
    }
    return failure(new ValidationError('Validation failed', 'unknown', { code: 'parse' }));
  }
}

/**
 * Validation decorator for repository methods
 */
export function withValidation<T extends unknown[], R>(
  schema: z.ZodSchema<T[0]>,
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    if (isFeatureEnabled('enableInputValidation') && args.length > 0) {
      const validation = validateInput(args[0], schema);
      if (!validation.success) {
        throw validation.error;
      }
    }
    return fn(...args);
  };
}

/**
 * Batch validation helper
 */
export function validateBatch<T>(
  items: unknown[],
  schema: z.ZodSchema<T>
): Result<T[], ValidationError> {
  if (!isFeatureEnabled('enableInputValidation')) {
    return success(items as T[]);
  }

  const results: T[] = [];
  for (let i = 0; i < items.length; i++) {
    const validation = validateInput(items[i], schema);
    if (!validation.success) {
      return failure(new ValidationError(
        validation.error.message,
        `item[${i}]`,
        { code: 'batch' }
      ));
    }
    results.push(validation.data);
  }
  return success(results);
}