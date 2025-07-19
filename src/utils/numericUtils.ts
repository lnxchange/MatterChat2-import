
/**
 * Safely converts a string or number to a number, handling edge cases
 */
export function safeParseNumber(value: string | number | null | undefined, defaultValue: number = 0): number {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }
  
  if (typeof value === 'number') {
    return isNaN(value) ? defaultValue : value;
  }
  
  const parsed = parseFloat(value.toString().trim());
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Safely converts a string or number to a number, returning null for invalid inputs
 */
export function safeParseNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  
  if (typeof value === 'number') {
    return isNaN(value) ? null : value;
  }
  
  const parsed = parseFloat(value.toString().trim());
  return isNaN(parsed) ? null : parsed;
}

/**
 * Validates that a numeric string is valid before conversion
 */
export function isValidNumber(value: string): boolean {
  if (!value || value.trim() === '') return false;
  const parsed = parseFloat(value.trim());
  return !isNaN(parsed) && isFinite(parsed);
}
