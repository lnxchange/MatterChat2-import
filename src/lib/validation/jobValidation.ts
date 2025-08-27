import { z } from "zod";

// Enhanced HTML sanitization to prevent XSS
const sanitizeHtml = (input: string): string => {
  if (!input || typeof input !== 'string') return '';
  
  return input
    // Remove all script tags and content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove all style tags and content
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Remove all HTML tags
    .replace(/<[^>]*>?/gm, '')
    // Remove javascript: and data: URLs
    .replace(/javascript:/gi, '')
    .replace(/data:/gi, '')
    // Remove potential script injection attempts
    .replace(/on\w+\s*=/gi, '')
    // Decode HTML entities and re-encode dangerous ones
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .trim();
};

// Enhanced input validation for security
const validateSecureInput = (input: string, fieldName: string, maxLength: number = 5000): string => {
  if (!input || typeof input !== 'string') {
    return '';
  }
  
  // Check for suspiciously long inputs
  if (input.length > maxLength) {
    throw new Error(`${fieldName} exceeds maximum length of ${maxLength} characters`);
  }
  
  // Check for potential injection patterns
  const suspiciousPatterns = [
    /(\bselect\b|\binsert\b|\bupdate\b|\bdelete\b|\bdrop\b|\bunion\b)/i,
    /<script[^>]*>.*?<\/script>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /onload\s*=/gi,
    /onerror\s*=/gi,
    /eval\s*\(/gi,
    /document\.cookie/gi
  ];
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(input)) {
      throw new Error(`${fieldName} contains potentially malicious content`);
    }
  }
  
  return sanitizeHtml(input);
};

// Enhanced validation schema with XSS prevention
export const createJobSchema = z.object({
  job_title: z.string()
    .min(5, "Job title must be at least 5 characters")
    .max(200, "Job title must be less than 200 characters")
    .transform((val) => validateSecureInput(val, "Job title", 200)),
  job_description: z.string()
    .min(50, "Job description must be at least 50 characters")
    .max(5000, "Job description must be less than 5000 characters")
    .transform((val) => validateSecureInput(val, "Job description", 5000)),
  practice_area_required: z.string().min(1, "Practice area is required"),
  matter_type: z.string().optional(),
  your_reference: z.string().optional(),
  scope: z.string().min(1, "Scope is required"),
  budget_type: z.enum(["hourly", "fixed_price", "open_to_offer"]),
  hourly_min: z.string().optional(),
  hourly_max: z.string().optional(),
  fixed_min: z.string().optional(),
  fixed_max: z.string().optional(),
  timeline_deadline: z.string().optional(),
  urgency_level: z.enum(["urgent", "standard", "flexible"]),
  required_skills: z.string().optional(),
  location_requirements: z.string().optional(),
  preferred_start_date: z.string().optional(),
  special_requirements: z.string().optional(),
  client_industry: z.string().optional(),
  matter_complexity: z.enum(["simple", "moderate", "complex", "highly_complex", "unknown"]),
  document_requirements: z.string().optional(),
  payment_terms: z.string(),
  distribution_method: z.enum(["selected_members", "jobs_board", "both"]),
  selected_members: z.array(z.string()).optional(),
  post_to_jobs_board: z.boolean().optional(),
  documents: z.array(z.any()).optional(),
  job_expiry: z.enum(["no_expiry", "7_days", "14_days", "30_days", "60_days"])
}).refine((data) => {
  // Validate hourly rates if budget type is hourly
  if (data.budget_type === "hourly") {
    const min = parseFloat(data.hourly_min || "0");
    const max = parseFloat(data.hourly_max || "0");
    if (data.hourly_min && data.hourly_max && min > max) {
      return false;
    }
  }
  return true;
}, {
  message: "Minimum hourly rate cannot be greater than maximum rate",
  path: ["hourly_max"]
}).refine((data) => {
  // Validate fixed price if budget type is fixed
  if (data.budget_type === "fixed_price") {
    const min = parseFloat(data.fixed_min || "0");
    const max = parseFloat(data.fixed_max || "0");
    if (data.fixed_min && data.fixed_max && min > max) {
      return false;
    }
  }
  return true;
}, {
  message: "Minimum budget cannot be greater than maximum budget",
  path: ["fixed_max"]
}).refine((data) => {
  // Validate selected members if distribution method requires it
  if (data.distribution_method === "selected_members" && (!data.selected_members || data.selected_members.length === 0)) {
    return false;
  }
  return true;
}, {
  message: "Please select at least one member when using selected members distribution",
  path: ["selected_members"]
});

export type CreateJobFormData = z.infer<typeof createJobSchema>;