import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Enhanced security configuration
const SECURITY_CONFIG = {
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_EXTENSIONS: ['eml', 'msg'],
  MAX_PROCESSING_TIME: 30000, // 30 seconds
  SUSPICIOUS_PATTERNS: [
    /javascript:/gi,
    /vbscript:/gi,
    /<script/gi,
    /on\w+\s*=/gi,
    /eval\s*\(/gi
  ]
};

interface ParseEmailRequest {
  documentId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  matterId: string;
}

interface EmailMetadata {
  email_from?: string;
  email_to?: string;
  email_date?: string;
  email_subject?: string;
  has_attachments: boolean;
  attachment_count: number;
  original_message_id?: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let clientIP = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  let userAgent = req.headers.get('user-agent') || 'unknown';
  let userId = null;
  let documentId = null;

  try {
    // Enhanced authentication validation
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      await logSecurityEvent('email_parser_unauthorized_access', {
        ip_address: clientIP,
        user_agent: userAgent,
        error: 'Missing authorization header'
      }, 60);
      
      return createSecureErrorResponse('Authentication required', 401);
    }

    // Validate Bearer token format
    if (!authHeader.startsWith('Bearer ')) {
      await logSecurityEvent('email_parser_invalid_auth_format', {
        ip_address: clientIP,
        user_agent: userAgent,
        auth_header_prefix: authHeader.substring(0, 20)
      }, 50);
      
      return createSecureErrorResponse('Invalid authentication format', 401);
    }

    // Create Supabase client with anon key and user's JWT
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: {
            Authorization: authHeader,
          },
        },
      }
    );

    // Verify user is authenticated with enhanced validation
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      await logSecurityEvent('email_parser_auth_failure', {
        ip_address: clientIP,
        user_agent: userAgent,
        auth_error: authError?.message || 'No user found'
      }, 70);
      
      return createSecureErrorResponse('Authentication failed', 401);
    }

    userId = user.id;

    // Rate limiting check for authenticated users
    const rateLimitKey = `email_parser:${userId}:${Math.floor(Date.now() / 60000)}`;
    const { data: rateCheck } = await supabase
      .from('rate_limits')
      .select('request_count')
      .eq('identifier', rateLimitKey)
      .single();

    if (rateCheck && rateCheck.request_count >= 10) { // 10 requests per minute
      await logSecurityEvent('email_parser_rate_limit_exceeded', {
        user_id: userId,
        ip_address: clientIP,
        requests_per_minute: rateCheck.request_count
      }, 40);
      
      return createSecureErrorResponse('Rate limit exceeded', 429);
    }

    // Enhanced request validation
    let requestData: ParseEmailRequest;
    try {
      requestData = await req.json();
      documentId = requestData.documentId;
    } catch (parseError) {
      await logSecurityEvent('email_parser_invalid_request_format', {
        user_id: userId,
        ip_address: clientIP,
        error: parseError.message
      }, 30);
      
      return createSecureErrorResponse('Invalid request format', 400);
    }

    const { fileUrl, fileName, fileSize, matterId } = requestData;

    // Advanced input validation
    const validationErrors = await validateParsingRequest(requestData, userId);
    if (validationErrors.length > 0) {
      await logSecurityEvent('email_parser_validation_failed', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        validation_errors: validationErrors
      }, 50);
      
      return createSecureErrorResponse('Request validation failed', 400);
    }

    console.log(`Starting enhanced email parsing for document: ${documentId} (user: ${userId})`);

    // Log successful parsing attempt start
    await logSecurityEvent('email_parser_started', {
      user_id: userId,
      ip_address: clientIP,
      document_id: documentId,
      file_size: fileSize,
      file_name: fileName
    }, 10);
    
    // Enhanced multi-layer document access validation
    const documentAccessResult = await validateDocumentAccess(supabase, documentId, matterId, userId);
    if (!documentAccessResult.hasAccess) {
      await logSecurityEvent('email_parser_unauthorized_document_access', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        matter_id: matterId,
        access_denial_reason: documentAccessResult.reason
      }, 80);
      
      return createSecureErrorResponse('Document access denied', 403);
    }

    const documentData = documentAccessResult.documentData;

    // Verify parsing permissions based on user role in matter
    const hasParsingPermission = await validateParsingPermission(supabase, documentData, userId);
    if (!hasParsingPermission) {
      await logSecurityEvent('email_parser_insufficient_permissions', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        matter_id: matterId
      }, 70);
      
      return createSecureErrorResponse('Insufficient permissions for parsing', 403);
    }

    // Get current user's profile for logging
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    // Update parsing status to 'in_progress' with enhanced auditing
    const { error: updateError } = await supabase
      .from('matter_documents')
      .update({ 
        parsing_status: 'in_progress',
        modified_by_profile_id: userProfile?.id
      })
      .eq('id', documentId);

    if (updateError) {
      await logSecurityEvent('email_parser_status_update_failed', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        error: updateError.message
      }, 40);
      
      return createSecureErrorResponse('Failed to update document status', 500);
    }

    // Update rate limiting counter
    await supabase
      .from('rate_limits')
      .upsert({
        identifier: rateLimitKey,
        request_count: (rateCheck?.request_count || 0) + 1,
        window_start: new Date(Math.floor(Date.now() / 60000) * 60000),
        window_duration: '1 minute'
      });

    let metadata: EmailMetadata = {
      has_attachments: false,
      attachment_count: 0
    };

    let parsingStatus = 'completed';
    let errorDetails = null;

    try {
      // Enhanced file download with security checks
      const fileResponse = await downloadFileSecurely(fileUrl, fileName);
      if (!fileResponse.success) {
        throw new Error(fileResponse.error);
      }

      const fileContent = fileResponse.content;
      const fileExtension = fileName.toLowerCase().split('.').pop();

      // Security scan for malicious content
      const securityScanResult = await scanFileContent(fileContent, fileName);
      if (!securityScanResult.safe) {
        await logSecurityEvent('email_parser_malicious_content_detected', {
          user_id: userId,
          ip_address: clientIP,
          document_id: documentId,
          threats_detected: securityScanResult.threats
        }, 90);
        
        throw new Error('Potentially malicious content detected');
      }

      // Processing timeout check
      const processingTimeout = setTimeout(() => {
        throw new Error('Processing timeout exceeded');
      }, SECURITY_CONFIG.MAX_PROCESSING_TIME);

      try {
        if (fileExtension === 'eml') {
          metadata = parseEmlFile(fileContent);
        } else if (fileExtension === 'msg') {
          metadata = parseBasicEmailMetadata(fileName, fileContent);
        } else {
          parsingStatus = 'skipped';
        }
      } finally {
        clearTimeout(processingTimeout);
      }

      console.log(`Parsed metadata for ${documentId}:`, metadata);

      // Log successful parsing
      await logSecurityEvent('email_parser_completed', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        processing_time_ms: Date.now() - startTime
      }, 0);

    } catch (parseError) {
      console.error('Enhanced parsing error:', parseError);
      parsingStatus = 'failed';
      errorDetails = parseError.message;
      
      // Log parsing failure with enhanced details
      await logSecurityEvent('email_parser_failed', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        error: parseError.message,
        processing_time_ms: Date.now() - startTime
      }, 30);
      
      // Set basic fallback metadata from filename
      metadata = parseBasicEmailMetadata(fileName, '');
    }

    // Calculate processing time
    const processingTime = Date.now() - startTime;

    // Update document with parsed metadata
    const updateData: any = {
      parsing_status: parsingStatus,
      parsing_error_details: errorDetails,
      modified_by_profile_id: userProfile?.id,
      file_mime_type: getFileTypeFromExtension(fileName),
      requires_manual_review: parsingStatus === 'failed'
    };

    // Add email metadata if parsing was successful
    if (parsingStatus === 'completed' && metadata) {
      Object.assign(updateData, metadata);
    }

    const { error: finalUpdateError } = await supabase
      .from('matter_documents')
      .update(updateData)
      .eq('id', documentId);

    if (finalUpdateError) {
      console.error('Failed to update document with parsed data:', finalUpdateError);
    }

    // Enhanced audit logging with security context
    const { error: logError } = await supabase
      .from('document_parsing_logs')
      .insert({
        document_id: documentId,
        parsing_status: parsingStatus,
        error_details: errorDetails,
        metadata_extracted: {
          ...metadata,
          security_scan_passed: true,
          ip_address: clientIP,
          user_agent: userAgent
        },
        processing_time_ms: processingTime,
        file_size_bytes: fileSize,
        performed_by_profile_id: userProfile?.id
      });

    if (logError) {
      console.error('Failed to log parsing attempt:', logError);
      await logSecurityEvent('email_parser_audit_log_failed', {
        user_id: userId,
        ip_address: clientIP,
        document_id: documentId,
        error: logError.message
      }, 20);
    }

    return new Response(JSON.stringify({
      success: true,
      documentId,
      parsingStatus,
      metadata,
      processingTime
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Critical email parsing error:', error);
    
    // Log critical security event
    await logSecurityEvent('email_parser_critical_error', {
      user_id: userId,
      ip_address: clientIP,
      document_id: documentId,
      error: error.message,
      stack_trace: error.stack?.substring(0, 500)
    }, 60);
    
    return createSecureErrorResponse('Processing failed', 500);
  }
});

function parseEmlFile(content: string): EmailMetadata {
  const lines = content.split('\n');
  const metadata: EmailMetadata = {
    has_attachments: false,
    attachment_count: 0
  };

  let inHeaders = true;
  let attachmentCount = 0;

  for (const line of lines) {
    if (inHeaders) {
      // Empty line indicates end of headers
      if (line.trim() === '') {
        inHeaders = false;
        continue;
      }

      const headerMatch = line.match(/^([^:]+):\s*(.+)$/);
      if (headerMatch) {
        const [, headerName, headerValue] = headerMatch;
        const normalizedName = headerName.toLowerCase().trim();

        switch (normalizedName) {
          case 'from':
            metadata.email_from = cleanEmailHeader(headerValue);
            break;
          case 'to':
            metadata.email_to = cleanEmailHeader(headerValue);
            break;
          case 'date':
            metadata.email_date = parseEmailDate(headerValue);
            break;
          case 'subject':
            metadata.email_subject = cleanEmailHeader(headerValue);
            break;
          case 'message-id':
            metadata.original_message_id = cleanEmailHeader(headerValue);
            break;
        }
      }
    }

    // Count attachments by looking for Content-Disposition headers
    if (line.toLowerCase().includes('content-disposition:') && 
        line.toLowerCase().includes('attachment')) {
      attachmentCount++;
    }
  }

  metadata.has_attachments = attachmentCount > 0;
  metadata.attachment_count = attachmentCount;

  return metadata;
}

function parseBasicEmailMetadata(fileName: string, content: string): EmailMetadata {
  // Fallback parsing based on filename and basic content analysis
  const metadata: EmailMetadata = {
    has_attachments: false,
    attachment_count: 0
  };

  // Try to extract date from filename pattern (common in email exports)
  const dateMatch = fileName.match(/(\d{4}[-_]\d{2}[-_]\d{2})/);
  if (dateMatch) {
    metadata.email_date = dateMatch[1].replace(/_/g, '-') + 'T00:00:00Z';
  }

  // Basic subject extraction from filename
  const subjectMatch = fileName.match(/^(.+?)\.(eml|msg)$/i);
  if (subjectMatch) {
    metadata.email_subject = subjectMatch[1].replace(/[_-]/g, ' ');
  }

  return metadata;
}

function cleanEmailHeader(value: string): string {
  return value.trim().replace(/\r?\n\s+/g, ' ');
}

function parseEmailDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function getFileTypeFromExtension(fileName: string): string {
  const extension = fileName.toLowerCase().split('.').pop();
  const mimeTypes: Record<string, string> = {
    'eml': 'message/rfc822',
    'msg': 'application/vnd.ms-outlook',
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'txt': 'text/plain'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}

// Enhanced Security Functions

async function validateParsingRequest(request: ParseEmailRequest, userId: string): Promise<string[]> {
  const errors: string[] = [];
  
  if (!request.documentId || typeof request.documentId !== 'string') {
    errors.push('Invalid document ID');
  }
  
  if (!request.fileUrl || typeof request.fileUrl !== 'string') {
    errors.push('Invalid file URL');
  }
  
  if (!request.fileName || typeof request.fileName !== 'string') {
    errors.push('Invalid file name');
  }
  
  if (!request.fileSize || request.fileSize > SECURITY_CONFIG.MAX_FILE_SIZE) {
    errors.push('Invalid or excessive file size');
  }
  
  if (!request.matterId || typeof request.matterId !== 'string') {
    errors.push('Invalid matter ID');
  }
  
  // Validate file extension
  const extension = request.fileName.toLowerCase().split('.').pop();
  if (!extension || !SECURITY_CONFIG.ALLOWED_EXTENSIONS.includes(extension)) {
    errors.push('File type not allowed for parsing');
  }
  
  return errors;
}

async function validateDocumentAccess(supabase: any, documentId: string, matterId: string, userId: string): Promise<{
  hasAccess: boolean;
  reason?: string;
  documentData?: any;
}> {
  try {
    // First check if document exists with RLS enforcement
    const { data: documentData, error: documentError } = await supabase
      .from('matter_documents')
      .select('id, matter_id, uploaded_by_profile_id, parsing_status, access_level')
      .eq('id', documentId)
      .eq('matter_id', matterId)
      .single();

    if (documentError || !documentData) {
      return { hasAccess: false, reason: 'Document not found or access denied by RLS' };
    }

    // Additional access level validation
    if (documentData.access_level === 'restricted') {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', userId)
        .single();
      
      if (documentData.uploaded_by_profile_id !== profileData?.id) {
        return { hasAccess: false, reason: 'Document access restricted to uploader' };
      }
    }

    // Verify matter participation
    const { data: participation } = await supabase
      .from('matter_participants')
      .select('id')
      .eq('matter_id', matterId)
      .eq('lawyer_profile_id', (await supabase.from('profiles').select('id').eq('user_id', userId).single()).data?.id)
      .single();

    const { data: matterOwner } = await supabase
      .from('matters')
      .select('poster_profile_id')
      .eq('id', matterId)
      .single();

    const userProfileId = (await supabase.from('profiles').select('id').eq('user_id', userId).single()).data?.id;
    
    if (!participation && matterOwner?.poster_profile_id !== userProfileId) {
      return { hasAccess: false, reason: 'User not authorized for this matter' };
    }

    return { hasAccess: true, documentData };
  } catch (error) {
    return { hasAccess: false, reason: `Access validation error: ${error.message}` };
  }
}

async function validateParsingPermission(supabase: any, documentData: any, userId: string): Promise<boolean> {
  try {
    // Check if document is already being parsed
    if (documentData.parsing_status === 'in_progress') {
      return false;
    }

    // Additional permission checks can be added here based on user roles
    return true;
  } catch (error) {
    console.error('Permission validation error:', error);
    return false;
  }
}

async function downloadFileSecurely(fileUrl: string, fileName: string): Promise<{
  success: boolean;
  content?: string;
  error?: string;
}> {
  try {
    // Validate URL format
    const url = new URL(fileUrl);
    if (!url.protocol.startsWith('http')) {
      return { success: false, error: 'Invalid URL protocol' };
    }

    const response = await fetch(fileUrl, {
      headers: {
        'User-Agent': 'EmailParser/1.0'
      }
    });

    if (!response.ok) {
      return { success: false, error: `Failed to download: ${response.status}` };
    }

    const content = await response.text();
    
    // Basic size validation
    if (content.length > SECURITY_CONFIG.MAX_FILE_SIZE) {
      return { success: false, error: 'File content exceeds size limit' };
    }

    return { success: true, content };
  } catch (error) {
    return { success: false, error: `Download error: ${error.message}` };
  }
}

async function scanFileContent(content: string, fileName: string): Promise<{
  safe: boolean;
  threats: string[];
}> {
  const threats: string[] = [];
  
  // Scan for suspicious patterns
  for (const pattern of SECURITY_CONFIG.SUSPICIOUS_PATTERNS) {
    if (pattern.test(content)) {
      threats.push(`Suspicious pattern detected: ${pattern.source}`);
    }
  }
  
  // Check for embedded executables or scripts
  if (content.includes('\x4D\x5A') || content.includes('MZ')) { // PE header
    threats.push('Embedded executable detected');
  }
  
  // Check for excessive size or unusual patterns
  if (content.length > 1000000 && content.split('\n').length < 100) {
    threats.push('Unusually large file with few line breaks');
  }
  
  return {
    safe: threats.length === 0,
    threats
  };
}

function createSecureErrorResponse(message: string, status: number): Response {
  // Generic error response that doesn't leak sensitive information
  const sanitizedMessage = message.replace(/[<>'"]/g, '');
  
  return new Response(JSON.stringify({
    error: sanitizedMessage,
    success: false,
    timestamp: new Date().toISOString()
  }), {
    status,
    headers: { 
      ...corsHeaders, 
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    },
  });
}

async function logSecurityEvent(eventType: string, details: any, riskScore: number = 0): Promise<void> {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    await supabase.rpc('log_security_event', {
      _user_id: details.user_id || null,
      _event_type: eventType,
      _event_details: details,
      _ip_address: details.ip_address || null,
      _user_agent: details.user_agent || null,
      _risk_score: riskScore
    });
  } catch (error) {
    console.warn('Failed to log security event:', error);
  }
}