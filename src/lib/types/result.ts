/**
 * Result type for handling success/error states in a type-safe way
 * Inspired by Rust's Result type and functional programming patterns
 */

export type Result<T, E = Error> = Success<T> | Failure<E>;

export interface Success<T> {
  success: true;
  data: T;
  error?: never;
}

export interface Failure<E> {
  success: false;
  data?: never;
  error: E;
}

/**
 * Creates a successful result
 */
export function success<T>(data: T): Success<T> {
  return { success: true, data };
}

/**
 * Creates a failed result
 */
export function failure<E>(error: E): Failure<E> {
  return { success: false, error };
}

/**
 * Type guard to check if result is successful
 */
export function isSuccess<T, E>(result: Result<T, E>): result is Success<T> {
  return result.success;
}

/**
 * Type guard to check if result is a failure
 */
export function isFailure<T, E>(result: Result<T, E>): result is Failure<E> {
  return !result.success;
}

/**
 * Maps a successful result to a new value
 */
export function mapResult<T, U, E>(
  result: Result<T, E>,
  mapper: (data: T) => U
): Result<U, E> {
  if (isSuccess(result)) {
    return success(mapper(result.data));
  }
  return result;
}

/**
 * Maps a failed result to a new error
 */
export function mapError<T, E, F>(
  result: Result<T, E>,
  mapper: (error: E) => F
): Result<T, F> {
  if (isFailure(result)) {
    return failure(mapper(result.error));
  }
  return result;
}

/**
 * Unwraps a result, throwing if it's a failure
 */
export function unwrap<T, E>(result: Result<T, E>): T {
  if (isSuccess(result)) {
    return result.data;
  }
  throw result.error;
}

/**
 * Unwraps a result with a default value if it's a failure
 */
export function unwrapOr<T, E>(result: Result<T, E>, defaultValue: T): T {
  if (isSuccess(result)) {
    return result.data;
  }
  return defaultValue;
}

/**
 * Safely executes a function and wraps the result
 */
export function safeExecute<T>(fn: () => T): Result<T, Error>;
export function safeExecute<T>(fn: () => Promise<T>): Promise<Result<T, Error>>;
export function safeExecute<T>(fn: () => T | Promise<T>): Result<T, Error> | Promise<Result<T, Error>> {
  try {
    const result = fn();
    if (result instanceof Promise) {
      return result
        .then(data => success(data))
        .catch(error => failure(error instanceof Error ? error : new Error(String(error))));
    }
    return success(result);
  } catch (error) {
    return failure(error instanceof Error ? error : new Error(String(error)));
  }
}