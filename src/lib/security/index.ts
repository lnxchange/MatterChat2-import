// Security utility functions - clean implementation
// Security utility functions

export const CSP_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.google.com https://www.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "media-src 'self' blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
};

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  ...CSP_HEADERS
};

// File validation utilities
export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif'
];

export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export interface FileValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedFileName: string;
}

export const validateFile = (file: File): FileValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Validate file type
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    errors.push(`File type ${file.type} is not allowed`);
  }
  
  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    errors.push(`File size ${Math.round(file.size / (1024 * 1024))}MB exceeds maximum limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
  }
  
  // Validate file name
  const sanitizedFileName = sanitizeFileName(file.name);
  if (sanitizedFileName !== file.name) {
    warnings.push('File name has been sanitized for security');
  }
  
  // Check for suspicious file extensions
  const suspiciousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.vbs', '.js', '.php', '.asp', '.jsp'];
  const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
  
  if (suspiciousExtensions.includes(fileExtension)) {
    errors.push('File extension is not allowed for security reasons');
  }
  
  // Check for double extensions
  if ((file.name.match(/\./g) || []).length > 1) {
    warnings.push('File has multiple extensions, please verify this is intentional');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    sanitizedFileName
  };
};

export const sanitizeFileName = (fileName: string): string => {
  return fileName
    // Remove path traversal attempts
    .replace(/\.\./g, '')
    .replace(/[/\\]/g, '')
    // Remove potentially dangerous characters
    .replace(/[<>:"|?*]/g, '')
    // Replace spaces with underscores
    .replace(/\s+/g, '_')
    // Remove non-printable characters
    .replace(/[\u0001-\u001F\u007F]/g, '')
    .replace(/\u0000/g, '')
    // Limit length
    .substring(0, 255);
};

// Input sanitization for general use
export const sanitizeInput = (input: string, options: {
  maxLength?: number;
  allowHtml?: boolean;
  allowSpecialChars?: boolean;
} = {}): string => {
  if (!input || typeof input !== 'string') return '';
  
  const { 
    maxLength = 1000, 
    allowHtml = false, 
    allowSpecialChars = true 
  } = options;
  
  let sanitized = input.trim();
  
  // Check length
  if (sanitized.length > maxLength) {
    throw new Error(`Input exceeds maximum length of ${maxLength} characters`);
  }
  
  // Remove HTML if not allowed
  if (!allowHtml) {
    sanitized = sanitized
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/javascript:/gi, '')
      .replace(/vbscript:/gi, '')
      .replace(/on\w+\s*=/gi, '');
  }
  
  // Remove special characters if not allowed
  if (!allowSpecialChars) {
    sanitized = sanitized.replace(/[^\w\s\-_.]/g, '');
  }
  
  return sanitized;
};

// Rate limiting helper
export const createRateLimiter = (limit: number, windowMs: number) => {
  const requests = new Map<string, number[]>();
  
  return (identifier: string): boolean => {
    const now = Date.now();
    const windowStart = now - windowMs;
    
    // Get existing requests for this identifier
    const userRequests = requests.get(identifier) || [];
    
    // Remove old requests outside the window
    const validRequests = userRequests.filter(time => time > windowStart);
    
    // Check if limit exceeded
    if (validRequests.length >= limit) {
      return false;
    }
    
    // Add current request
    validRequests.push(now);
    requests.set(identifier, validRequests);
    
    return true;
  };
};

// Security event logging helper
export const logSecurityEvent = async (
  eventType: string,
  details: unknown,
  riskScore: number = 0
) => {
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    
    await supabase.rpc('log_security_event', {
      _event_type: eventType,
      _event_details: details as any, // Type assertion for JSON compatibility
      _risk_score: riskScore
    });
  } catch (error) {
    console.warn('Failed to log security event:', error);
  }
};