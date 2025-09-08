import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import MSGReader from "npm:msgreader@1";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Security configuration
const SECURITY_CONFIG = {
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_EXTENSIONS: ['.eml', '.msg'],
  PROCESSING_TIMEOUT_MS: 300000, // 5 minutes
  MAX_ATTACHMENT_SIZE: 25 * 1024 * 1024, // 25MB per attachment
  MAX_TOTAL_ATTACHMENTS_SIZE: 100 * 1024 * 1024, // 100MB total
  ALLOWED_ATTACHMENT_TYPES: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/rtf',
    'text/plain',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/tiff',
    'application/zip',
    'application/x-zip-compressed',
    'application/pkcs7-mime',
    'application/pkcs7-signature',
    'application/octet-stream',
    'message/rfc822'
  ]
} as const;

// Content scanning patterns for security
const MALICIOUS_PATTERNS = [
  /<script[\s\S]*?<\/script>/gi,
  /javascript:/gi,
  /data:text\/html/gi,
  /vbscript:/gi,
  /%3Cscript/gi,
];

interface ParseEmailRequest {
  documentId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  matterId: string;
  enhancements?: GuildEmailEnhancements;
}

interface GuildEmailEnhancements {
  matterLinkage?: {
    autoDetectMatterReference?: boolean,
    suggestMatterAssociation?: boolean,
    validateClientConfidentiality?: boolean
  },
  collaborationContext?: {
    identifyGuildMembers?: boolean,
    flagCrossPracticeEmails?: boolean,
    trackCollaborationMetrics?: boolean
  },
  professionalStandards?: {
    privilegeScanning?: boolean,
    conflictDetection?: boolean,
    complianceTracking?: boolean
  }
}

interface EmailMetadata {
  from: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  date: string;
  messageId?: string;
  attachmentCount: number;
  hasAttachments: boolean;
  attachments?: EmailAttachment[];
}

interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  content: string; // base64 encoded
  contentId?: string;
  disposition?: 'attachment' | 'inline';
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let clientIP = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const userAgent = req.headers.get('user-agent') || 'unknown';
  
  // Clean IP for IPv4-mapped IPv6 addresses
  if (clientIP.startsWith('::ffff:')) {
    clientIP = clientIP.substring(7);
  }

  // Track context for error handling
  let __docId: string | null = null;
  let __matterId: string | null = null;
  let __profileId: string | null = null;
  let __sb: SupabaseClient | null = null;

  try {
    console.log(`Email parsing request from ${clientIP}`);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      console.error('Missing Supabase configuration');
      return createSecureErrorResponse('Service configuration error', 500);
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    __sb = supabase;

    // Authenticate user
    const authToken = req.headers.get('authorization')?.split(' ')[1];
    if (!authToken) {
      await logSecurityEvent('email_parsing_unauthorized', {
        reason: 'missing_auth_token',
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 70);
      return createSecureErrorResponse('Authentication required', 401);
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(authToken);
    if (authError || !user) {
      await logSecurityEvent('email_parsing_auth_failed', {
        reason: 'invalid_token',
        error: authError?.message,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 80);
      return createSecureErrorResponse('Invalid authentication', 401);
    }

    const userId = user.id;
    console.log(`Authenticated user: ${userId}`);

    // Resolve profile id for this user (fallback to userId if missing)
    const { data: profileRow } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .single<{ id: string }>();
    const profileId = profileRow?.id || userId;
    __profileId = profileId;

    // Parse request body
    let requestBody: ParseEmailRequest;
    try {
      requestBody = await req.json();
    } catch (error) {
      await logSecurityEvent('email_parsing_invalid_request', {
        error: error.message,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 40);
      return createSecureErrorResponse('Invalid request format', 400);
    }

    const { documentId, fileUrl, fileName, fileSize, matterId } = requestBody;
    __docId = documentId;
    __matterId = matterId;

    // Log parsing attempt
    await logSecurityEvent('email_parsing_started', {
      documentId,
      matterId,
      fileName,
      fileSize,
      ip: clientIP,
      userAgent
    }, clientIP, userAgent, 10);

    // Advanced validation
    const validationErrors = await validateParsingRequest(requestBody, userId);
    if (validationErrors.length > 0) {
      await logSecurityEvent('email_parsing_validation_failed', {
        documentId,
        matterId,
        errors: validationErrors,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 60);
      return createSecureErrorResponse(`Validation failed: ${validationErrors.join(', ')}`, 400);
    }

    // Enhanced document access validation
    const documentAccess = await validateDocumentAccess(supabase, documentId, matterId, userId, profileId);
    if (!documentAccess.hasAccess) {
      await logSecurityEvent('email_parsing_access_denied', {
        documentId,
        matterId,
        userId,
        reason: documentAccess.reason,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 85);
      return createSecureErrorResponse('Document access denied', 403);
    }

    // Check parsing permissions
    const canParse = await validateParsingPermission(supabase, documentAccess.documentData, userId);
    if (!canParse) {
      await logSecurityEvent('email_parsing_permission_denied', {
        documentId,
        matterId,
        userId,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 70);
      return createSecureErrorResponse('Parsing not permitted for this document', 403);
    }

    // Update status to in_progress
    const { error: statusError } = await supabase
      .from('matter_documents')
      .update({
        parsing_status: 'in_progress',
        modified_by_profile_id: profileId
      })
      .eq('id', documentId);

    if (statusError) {
      console.error('Failed to update parsing status:', statusError);
      return createSecureErrorResponse('Failed to update document status', 500);
    }

    // Check processing timeout
    if (Date.now() - startTime > SECURITY_CONFIG.PROCESSING_TIMEOUT_MS) {
      throw new Error('Processing timeout exceeded');
    }

    // Download file securely
    const downloadResult = await downloadFileSecurely(fileUrl, fileName);
    if (!downloadResult.success || !downloadResult.content) {
      throw new Error(downloadResult.error || 'Failed to download file');
    }

    const content = downloadResult.content;

    // Scan file content for malicious patterns
    const scanResult = await scanFileContent(content, fileName);
    if (!scanResult.safe) {
      await logSecurityEvent('email_parsing_malicious_content', {
        documentId,
        matterId,
        fileName,
        threats: scanResult.threats,
        ip: clientIP,
        userAgent
      }, clientIP, userAgent, 95);
      // Mark document as failed with details and return 422 Unprocessable Entity
      try {
        await supabase
          .from('matter_documents')
          .update({
            parsing_status: 'failed',
            parsing_error_details: `Malicious content detected: ${scanResult.threats.join(', ')}`,
            modified_by_profile_id: __profileId || profileId
          })
          .eq('id', documentId);
      } catch (_) {
        // Ignore errors during cleanup
      }
      return createSecureErrorResponse(`Malicious content detected: ${scanResult.threats.join(', ')}`, 422);
    }

    // Parse and update metadata - handle both filename-based and content-based detection
    let metadata: EmailMetadata;
    if (fileName.toLowerCase().endsWith('.eml') || (!fileName.endsWith('.msg') && typeof content === 'string')) {
      metadata = parseEmlFile(content);
    } else if (fileName.toLowerCase().endsWith('.msg')) {
      metadata = parseMsgFile(content);
    } else {
      // Fallback: try to parse as EML first, then basic
      try {
        metadata = parseEmlFile(content);
        if (!metadata.subject || metadata.subject === fileName) {
          metadata = parseBasicEmailMetadata(fileName, content);
        }
      } catch {
        metadata = parseBasicEmailMetadata(fileName, content);
      }
    }

    // Delete existing attachments for this document to prevent duplicates
    try {
      console.log('Cleaning up existing attachments for document:', documentId);
      const { data: existingAttachments, error: fetchError } = await supabase
        .from('matter_documents')
        .select('id')
        .eq('parent_document_id', documentId);
      
      if (fetchError) {
        console.warn('Failed to fetch existing attachments:', fetchError);
      } else if (existingAttachments && existingAttachments.length > 0) {
        console.log('Found', existingAttachments.length, 'existing attachments to delete');
        const { error: deleteError } = await supabase
          .from('matter_documents')
          .delete()
          .eq('parent_document_id', documentId);
        
        if (deleteError) {
          console.warn('Failed to delete existing attachments:', deleteError);
        } else {
          console.log('Successfully deleted', existingAttachments.length, 'existing attachments');
        }
      }
    } catch (e) {
      console.warn('Error during attachment cleanup:', e);
    }

    // Process and store attachments if any
    const attachmentDocuments: string[] = [];
    if (metadata.attachments && metadata.attachments.length > 0) {
      // Filter out empty or invalid attachments
      const validAttachments = metadata.attachments.filter(att => 
        att.filename && 
        att.filename.trim() !== '' && 
        att.content && 
        att.content.length > 0 &&
        att.size > 0
      );
      
      console.log('Processing', validAttachments.length, 'valid attachments out of', metadata.attachments.length, 'total');
      
      if (validAttachments.length > 0) {
        const attachments = await processAttachments(
          validAttachments,
          matterId,
          documentId,
          profileId,
          supabase
        );
        attachmentDocuments.push(...attachments);
      }
    }

    // Generate a proper file name if missing
    let emailFileName = fileName;
    if (!fileName || fileName.trim() === '') {
      const subjectPart = metadata.subject ? metadata.subject.substring(0, 50).replace(/[^\w\s-]/g, '') : 'Email';
      const datePart = metadata.date ? new Date(metadata.date).toISOString().split('T')[0] : 'unknown';
      emailFileName = `${datePart}_${subjectPart}.eml`;
    }

    // Update document with parsed metadata
    const { error: updateError } = await supabase
      .from('matter_documents')
      .update({
        file_name: emailFileName,
        email_date: metadata.date,
        email_from: metadata.from,
        email_to: metadata.to,
        email_cc: metadata.cc || null,
        email_bcc: metadata.bcc || null,
        email_subject: metadata.subject,
        has_attachments: attachmentDocuments.length > 0,
        attachment_count: attachmentDocuments.length,
        original_message_id: metadata.messageId,
        parsing_status: 'completed',
        parsing_error_details: null,
        modified_by_profile_id: profileId
      })
      .eq('id', documentId);

    if (updateError) {
      console.error('Failed to update document metadata:', updateError);
      throw new Error('Failed to update document metadata');
    }

    // Log successful parsing
    await logSecurityEvent('email_parsing_completed', {
      documentId,
      matterId,
      fileName,
      metadata: {
        hasAttachments: metadata.hasAttachments,
        attachmentCount: metadata.attachmentCount,
        subject: metadata.subject,
        attachmentDocuments: attachmentDocuments.length
      }
    }, clientIP, userAgent, 10);

    // Record processing event (best-effort)
    try {
      const ext = fileName.toLowerCase().endsWith('.eml') ? 'eml' : (fileName.toLowerCase().endsWith('.msg') ? 'msg' : 'unknown');
      const toCount = (metadata.to || '').split(/,|;/).map(s => s.trim()).filter(Boolean).length;
      const ccCount = (metadata.cc || '').split(/,|;/).map(s => s.trim()).filter(Boolean).length;
      const bccCount = (metadata.bcc || '').split(/,|;/).map(s => s.trim()).filter(Boolean).length;
      const senderMatch = (metadata.from || '').match(/<([^>]+)>/);
      const senderEmail = senderMatch ? senderMatch[1] : (metadata.from || '').split(/\s+/).find(p => p.includes('@')) || null;
      await __sb
        ?.from('email_processing_events')
        .insert({
          document_id: documentId,
          matter_id: matterId,
          attachment_count_extracted: metadata.attachmentCount || 0,
          recipient_to_count: toCount,
          recipient_cc_count: ccCount,
          recipient_bcc_count: bccCount,
          parsing_success: true,
          processing_notes: JSON.stringify({ subject: metadata.subject, parsed_from: ext }),
          created_by_user_id: userId
        });
    } catch (e) {
      console.warn('Failed to log email_processing_events (success case):', e);
    }

    return new Response(JSON.stringify({
      success: true,
      metadata,
      documentId,
      attachmentDocuments
    }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Email parsing error:', error);
    const msg = error instanceof Error ? error.message : 'Unknown error';
    let status = 500;
    const lc = msg.toLowerCase();
    if (lc.includes('validation failed')) status = 400;
    else if (lc.includes('access denied') || lc.includes('not permitted')) status = 403;
    else if (lc.includes('malicious content')) status = 422;

    // Attempt to mark document as failed when we know the id
    try {
      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (supabaseUrl && supabaseKey && __docId) {
        const sb = createClient(supabaseUrl, supabaseKey);
        await sb
          .from('matter_documents')
          .update({
            parsing_status: 'failed',
            parsing_error_details: msg,
            modified_by_profile_id: __profileId || null
          })
          .eq('id', __docId);
      }
    } catch (e) {
      console.warn('Failed to mark document as failed:', e);
    }
    
    // Log security event for any error
    await logSecurityEvent('email_parsing_error', {
      error: msg,
      ip: clientIP,
      userAgent
    }, clientIP, userAgent, 50);

    // Record failure processing event (best-effort)
    try {
      await __sb
        ?.from('email_processing_events')
        .insert({
          document_id: __docId,
          matter_id: __matterId,
          attachment_count_extracted: 0,
          recipient_to_count: 0,
          recipient_cc_count: 0,
          recipient_bcc_count: 0,
          parsing_success: false,
          processing_notes: msg.substring(0, 500),
          created_by_user_id: null
        });
    } catch (e) {
      console.warn('Failed to log email_processing_events (error case):', e);
    }

    return createSecureErrorResponse(msg, status);
  }
});

// Security and validation functions
async function validateParsingRequest(request: ParseEmailRequest, userId: string): Promise<string[]> {
  const errors: string[] = [];
  
  if (!request.documentId || !request.fileUrl || !request.matterId) {
    errors.push('Missing required fields');
  }
  
  if (request.fileSize > SECURITY_CONFIG.MAX_FILE_SIZE) {
    errors.push(`File size exceeds maximum (${SECURITY_CONFIG.MAX_FILE_SIZE} bytes)`);
  }
  
  // Allow parsing for message/rfc822 MIME type even if fileName is empty
  if (request.fileName && request.fileName.trim() !== '') {
    const fileExtension = request.fileName.toLowerCase().split('.').pop();
    const extWithDot = fileExtension ? `.${fileExtension}` : '';
    if (!fileExtension || !SECURITY_CONFIG.ALLOWED_EXTENSIONS.includes(extWithDot)) {
      errors.push(`File type not allowed. Allowed: ${SECURITY_CONFIG.ALLOWED_EXTENSIONS.join(', ')}`);
    }
  }
  
  return errors;
}

interface MatterDocumentForAccess {
  id: string;
  file_name: string | null;
  file_mime_type: string | null;
  file_type: string | null;
}

async function validateDocumentAccess(
  supabase: SupabaseClient,
  documentId: string, 
  matterId: string, 
  userId: string,
  profileId: string
): Promise<{ hasAccess: boolean; reason?: string; documentData?: MatterDocumentForAccess; }> {
  try {
    // Check if document exists and belongs to the specified matter
    const { data: document, error: docError } = await supabase
      .from('matter_documents')
      .select('*')
      .eq('id', documentId)
      .single<MatterDocumentForAccess>();

    if (docError || !document) {
      return { hasAccess: false, reason: 'Document not found or access denied' };
    }

    // Load matter and job to evaluate access roles
    const { data: matter, error: matterErr } = await supabase
      .from('matters')
      .select('id, job_id, instructing_lawyer_id, responding_lawyer_id')
      .eq('id', matterId)
      .single();

    if (matterErr || !matter) {
      return { hasAccess: false, reason: 'Matter access denied' };
    }

    const { data: job } = await supabase
      .from('jobs')
      .select('posted_by')
      .eq('id', matter.job_id)
      .maybeSingle();

    const isPoster = !!job && job.posted_by === userId;
    const isInstructing = matter.instructing_lawyer_id === userId;
    const isResponding = matter.responding_lawyer_id === userId;

    let isParticipant = false;
    // Best-effort participant check (schema may vary)
    const { data: mpByLawyer } = await supabase
      .from('matter_participants')
      .select('id')
      .eq('matter_id', matterId)
      .eq('lawyer_profile_id', profileId)
      .maybeSingle();
    if (mpByLawyer) isParticipant = true;

    if (!isParticipant) {
      const { data: mpByProfile } = await supabase
        .from('matter_participants')
        .select('id')
        .eq('matter_id', matterId)
        .eq('profile_id', profileId)
        .maybeSingle();
      if (mpByProfile) isParticipant = true;
    }

    if (!(isPoster || isInstructing || isResponding || isParticipant)) {
      return { hasAccess: false, reason: 'User not related to matter' };
    }

    return { hasAccess: true, documentData: document };
  } catch (error) {
    console.error('Error validating document access:', error);
    return { hasAccess: false, reason: 'Access validation error' };
  }
}

async function validateParsingPermission(supabase: SupabaseClient, documentData: MatterDocumentForAccess, userId: string): Promise<boolean> {
  try {
    // Allow parsing for:
    // 1. Files with .eml or .msg extensions
    // 2. Files with message/rfc822 MIME type (even if filename is empty)
    const allowedExtensions = ['.eml', '.msg'];
    const fileExtension = (documentData.file_name || '').toLowerCase().split('.').pop();
    const isEmailExtension = !!fileExtension && allowedExtensions.includes(`.${fileExtension}`);
    const isEmailMimeType = documentData.file_mime_type === 'message/rfc822' || documentData.file_type === 'message/rfc822';
    
    return isEmailExtension || isEmailMimeType;
  } catch (error) {
    console.error('Error validating parsing permission:', error);
    return false;
  }
}

async function downloadFileSecurely(fileUrl: string, fileName: string): Promise<{ success: boolean; content?: string; error?: string; }> {
  try {
    // Basic URL validation
    if (!fileUrl.startsWith('http://') && !fileUrl.startsWith('https://')) {
      return { success: false, error: 'Invalid file URL protocol' };
    }

    const isMsg = fileName.toLowerCase().endsWith('.msg');
    const response = await fetch(fileUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Supabase-Function-EmailParser/1.0'
      }
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
    }

    if (isMsg) {
      const ab = await response.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(ab)));
      if (!base64 || base64.length === 0) {
        return { success: false, error: 'Empty file content' };
      }
      return { success: true, content: base64 };
    } else {
      const content = await response.text();
      if (content.length === 0) {
        return { success: false, error: 'Empty file content' };
      }
      return { success: true, content };
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: message };
  }
}

async function scanFileContent(content: string, fileName: string): Promise<{ safe: boolean; threats: string[]; }> {
  const threats: string[] = [];

  // Skip deep content scanning for .msg binary files (handled safely later)
  if (fileName.toLowerCase().endsWith('.msg')) {
    return { safe: true, threats };
  }
  
  // Check for malicious patterns
  for (const pattern of MALICIOUS_PATTERNS) {
    if (pattern.test(content)) {
      threats.push(`Suspicious pattern detected: ${pattern.source}`);
    }
  }
  
  // Check for executable signature near file start (avoid false positives in .eml/.msg)
  const lowerName = fileName.toLowerCase();
  if (!lowerName.endsWith('.eml') && !lowerName.endsWith('.msg')) {
    const head = content.slice(0, 256);
    if (head.includes('\x4D\x5A') || head.includes('MZ')) {
      threats.push('Executable content detected');
    }
  }
  
  // Check for unusual file format anomalies
  if (fileName.toLowerCase().endsWith('.eml') && !content.includes('Message-ID:') && !content.includes('From:')) {
    threats.push('Invalid EML format');
  }
  
  return {
    safe: threats.length === 0,
    threats
  };
}

function createSecureErrorResponse(message: string, status: number): Response {
  // Sanitize error message to prevent information leakage
  const sanitizedMessage = status >= 500 ? 'Internal server error' : message;
  
  return new Response(JSON.stringify({
    error: sanitizedMessage,
    timestamp: new Date().toISOString()
  }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

async function logSecurityEvent(eventType: string, details: Record<string, unknown>, ip?: string, userAgent?: string, riskScore: number = 0): Promise<void> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) return;
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    await supabase.rpc('log_security_event', {
      _user_id: details.userId || null,
      _event_type: eventType,
      _event_details: details,
      _ip_address: ip || null,
      _user_agent: userAgent || null,
      _risk_score: riskScore
    });
  } catch (error) {
    console.error('Failed to log security event:', error);
  }
}

// RFC 2047 header decoding
function decodeRFC2047(encodedText: string): string {
  if (!encodedText) return '';
  
  // Handle RFC 2047 encoded words: =?charset?encoding?text?=
  const rfc2047Pattern = /=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi;
  
  return encodedText.replace(rfc2047Pattern, (match, charset, encoding, encodedData) => {
    try {
      let decodedData = '';
      
      if (encoding.toUpperCase() === 'B') {
        // Base64 decoding
        decodedData = atob(encodedData);
      } else if (encoding.toUpperCase() === 'Q') {
        // Quoted-printable decoding
        decodedData = encodedData
          .replace(/_/g, ' ')
          .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
      }
      
      // Handle different charsets
      if (charset.toLowerCase().includes('windows-1252')) {
        // Convert Windows-1252 to UTF-8
        const bytes = new Uint8Array(decodedData.split('').map(c => c.charCodeAt(0)));
        return new TextDecoder('windows-1252').decode(bytes);
      }
      
      return decodedData;
    } catch (error) {
      console.error('Failed to decode RFC 2047:', error);
      return encodedText;
    }
  }).trim();
}

function cleanEmailHeader(value: string): string {
  if (!value) return '';
  
  // First decode RFC 2047
  const decoded = decodeRFC2047(value);
  
  // Clean up whitespace and normalize
  return decoded.replace(/\s+/g, ' ').trim();
}

// Email parsing utility functions
function parseEmlFile(content: string): EmailMetadata {
  const lines = content.split(/\r?\n/);
  
  let from = '';
  let to = '';
  let cc = '';
  let bcc = '';
  let subject = '';
  let date = '';
  let messageId = '';
  let currentHeader = '';
  let currentValue = '';
  let inHeaders = true;
  
  for (const line of lines) {
    if (inHeaders && line.trim() === '') {
      // Process last header if exists
      if (currentHeader && currentValue) {
        processEmailHeader(currentHeader, currentValue);
      }
      inHeaders = false;
      break;
    }
    
    if (inHeaders) {
      // Handle header continuation (lines starting with whitespace)
      if (line.match(/^\s/) && currentHeader) {
        currentValue += ' ' + line.trim();
      } else {
        // Process previous header
        if (currentHeader && currentValue) {
          processEmailHeader(currentHeader, currentValue);
        }
        
        // Start new header
        const colonIndex = line.indexOf(':');
        if (colonIndex > 0) {
          currentHeader = line.substring(0, colonIndex).toLowerCase().trim();
          currentValue = line.substring(colonIndex + 1).trim();
        }
      }
    }
  }

  // Process last header if we ended while still in headers
  if (inHeaders && currentHeader && currentValue) {
    processEmailHeader(currentHeader, currentValue);
  }

  function processEmailHeader(headerName: string, headerValue: string): void {
    switch (headerName) {
      case 'from':
        from = cleanEmailHeader(headerValue);
        break;
      case 'to':
        to = cleanEmailHeader(headerValue);
        break;
      case 'cc':
        cc = cleanEmailHeader(headerValue);
        break;
      case 'bcc':
        bcc = cleanEmailHeader(headerValue);
        break;
      case 'subject':
        subject = cleanEmailHeader(headerValue);
        break;
      case 'date':
        date = parseEmailDate(headerValue);
        break;
      case 'message-id':
        messageId = cleanEmailHeader(headerValue);
        break;
    }
  }
  
  // Extract attachments using improved MIME parsing
  const attachments = extractAttachmentsFromEml(content);
  
  return {
    from,
    to,
    cc,
    bcc,
    subject,
    date,
    messageId,
    attachmentCount: attachments.length,
    hasAttachments: attachments.length > 0,
    attachments
  };
}

function parseMsgFile(base64Content: string): EmailMetadata {
  try {
    const arrayBuffer = base64ToArrayBuffer(base64Content);
    const reader = new MSGReader(arrayBuffer as ArrayBuffer);
    const info = reader.getFileData();

    const subject = (info?.subject || info?.headersMap?.subject || info?.headersMap?.Subject || '').toString();
    const senderName = info?.senderName || info?.headersMap?.from?.name || '';
    const senderEmail = info?.senderEmail || info?.headersMap?.from?.email || '';
    const from = (senderName || senderEmail) ? `${senderName ? senderName : ''}${senderEmail ? ` <${senderEmail}>` : ''}`.trim() : 'Unknown sender';

    const recipients = (info?.recipients || info?.headersMap?.to || []);
    const to = recipients
      .map((r) => {
        const name = r?.name || r?.Name || '';
        const email = r?.email || r?.Email || '';
        return (name || email) ? `${name ? name : ''}${email ? ` <${email}>` : ''}`.trim() : '';
      })
      .filter(Boolean)
      .join(', ');

    const dateRaw = info?.messageDeliveryTime || info?.headersMap?.date || info?.headersMap?.Date;
    const date = dateRaw ? new Date(dateRaw).toISOString() : new Date().toISOString();

    const attachments: EmailAttachment[] = [];
    if (Array.isArray(info?.attachments)) {
      for (const a of info.attachments) {
        try {
          const fileName = a?.fileName || a?.name || 'attachment';
          const contentType = a?.mimeType || a?.contentType || 'application/octet-stream';
          const contentArray: Uint8Array = a?.content || a?.fileContent || new Uint8Array();
          const base64 = btoa(String.fromCharCode(...contentArray));
          const size = Math.round((base64.length * 3) / 4);
          attachments.push({
            filename: fileName,
            contentType,
            size,
            content: base64,
            disposition: 'attachment'
          });
        } catch (_) {
          // ignore individual attachment failures
        }
      }
    }

    return {
      from,
      to: to || 'Unknown recipient',
      subject: subject || 'Untitled message',
      date,
      attachmentCount: attachments.length,
      hasAttachments: attachments.length > 0,
      attachments,
      messageId: undefined,
      sizeBytes: content.length, // Add size calculation
    };
  } catch (error) {
    console.error('Failed to parse .msg file:', error);
    return parseBasicEmailMetadata('message.msg', '');
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary_string = atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes.buffer;
}

function parseBasicEmailMetadata(fileName: string, content: string): EmailMetadata {
  // Fallback parsing for .msg files or when .eml parsing fails
  return {
    from: 'Unknown sender',
    to: 'Unknown recipient',
    subject: fileName.replace(/\.[^/.]+$/, ""), // Remove file extension
    date: new Date().toISOString(),
    messageId: '',
    attachmentCount: 0,
    hasAttachments: false,
    attachments: []
  };
}


function parseEmailDate(dateStr: string): string {
  try {
    const cleanDateStr = dateStr.trim();
    const date = new Date(cleanDateStr);
    return date.toISOString();
  } catch (error) {
    console.warn('Failed to parse email date:', dateStr);
    return new Date().toISOString();
  }
}

// Attachment extraction and processing functions
function extractAttachmentsFromEml(content: string): EmailAttachment[] {
  const attachments: EmailAttachment[] = [];
  
  // Find the main Content-Type header to determine if this is multipart
  const mainContentTypeMatch = content.match(/^Content-Type:\s*multipart\/[^;]+;\s*boundary=["']?([^"'\r\n;]+)["']?/im);
  if (!mainContentTypeMatch) {
    console.log('Not a multipart message, no attachments expected');
    return attachments;
  }
  
  const mainBoundary = mainContentTypeMatch[1].replace(/["']/g, '');
  console.log('Extracting attachments with boundary:', mainBoundary);
  
  // Split content by boundary - handle both --boundary and --boundary--
  const boundaryPattern = new RegExp(`--${escapeRegExp(mainBoundary)}(?:--)?`, 'g');
  const parts = content.split(boundaryPattern);
  
  console.log(`Found ${parts.length} parts in email`);
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part || part === '--') continue;
    
    // Find where headers end (first blank line)
    const headerEndMatch = part.match(/\r?\n\r?\n/);
    if (!headerEndMatch) continue;
    
    const headerEndIndex = headerEndMatch.index! + headerEndMatch[0].length;
    const headers = part.substring(0, headerEndMatch.index!);
    const body = part.substring(headerEndIndex);
    
    // Check for nested multipart (multipart/alternative, multipart/related, etc.)
    const nestedMultipartMatch = headers.match(/Content-Type:\s*multipart\/[^;]+;\s*boundary=["']?([^"'\r\n;]+)["']?/i);
    if (nestedMultipartMatch) {
      const nestedBoundary = nestedMultipartMatch[1].replace(/["']/g, '');
      const nestedAttachments = extractAttachmentsFromNestedMultipart(part, nestedBoundary);
      attachments.push(...nestedAttachments);
      continue;
    }
    
    // Look for attachment indicators
    const isAttachment = 
      /Content-Disposition:\s*attachment/i.test(headers) ||
      (/Content-Disposition:\s*inline/i.test(headers) && /filename\s*=/i.test(headers)) ||
      (/Content-Type:/i.test(headers) && /name\s*=/i.test(headers) && !/text\/plain|text\/html/i.test(headers));
    
    if (isAttachment) {
      const attachment = parseAttachmentPart(part);
      if (attachment) {
        console.log(`Found attachment: ${attachment.filename} (${attachment.contentType})`);
        attachments.push(attachment);
      }
    }
  }
  
  console.log(`Extracted ${attachments.length} attachments total`);
  return attachments;
}

function extractAttachmentsFromNestedMultipart(content: string, boundary: string): EmailAttachment[] {
  const attachments: EmailAttachment[] = [];
  const boundaryPattern = new RegExp(`--${escapeRegExp(boundary)}(?:--)?`, 'g');
  const parts = content.split(boundaryPattern);
  
  for (const part of parts) {
    const trimmedPart = part.trim();
    if (!trimmedPart || trimmedPart === '--') continue;
    
    const headerEndMatch = trimmedPart.match(/\r?\n\r?\n/);
    if (!headerEndMatch) continue;
    
    const headers = trimmedPart.substring(0, headerEndMatch.index!);
    
    // Only process actual attachments, not inline content like HTML/text
    const isAttachment = /Content-Disposition:\s*attachment/i.test(headers);
    if (isAttachment) {
      const attachment = parseAttachmentPart(trimmedPart);
      if (attachment) {
        attachments.push(attachment);
      }
    }
  }
  
  return attachments;
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseAttachmentPart(part: string): EmailAttachment | null {
  try {
    const headerEndMatch = part.match(/\r?\n\r?\n/);
    if (!headerEndMatch) return null;
    
    const headers = part.substring(0, headerEndMatch.index!);
    const body = part.substring(headerEndMatch.index! + headerEndMatch[0].length);
    
    let filename = '';
    let contentType = 'application/octet-stream';
    let encoding = '';
    const disposition = 'attachment' as const;
    
    // Extract filename from various sources
    // Try Content-Disposition filename parameter
    const dispositionFilenameMatch = headers.match(/Content-Disposition:[^;]*;\s*filename\s*=\s*["']?([^"'\r\n;]+)["']?/i);
    if (dispositionFilenameMatch) {
      filename = dispositionFilenameMatch[1];
    } else {
      // Try Content-Type name parameter
      const typeNameMatch = headers.match(/Content-Type:[^;]*;\s*name\s*=\s*["']?([^"'\r\n;]+)["']?/i);
      if (typeNameMatch) {
        filename = typeNameMatch[1];
      }
    }
    
    // Extract MIME type
    const contentTypeMatch = headers.match(/Content-Type:\s*([^;\r\n]+)/i);
    if (contentTypeMatch) {
      contentType = contentTypeMatch[1].trim();
    }
    
    // Extract encoding
    const encodingMatch = headers.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i);
    if (encodingMatch) {
      encoding = encodingMatch[1].trim();
    }
    
    
    // Process content based on encoding
    let processedContent = body.trim();
    let estimatedSize = body.length;
    
    if (encoding.toLowerCase() === 'base64') {
      processedContent = body.replace(/\s/g, '');
      estimatedSize = Math.round((processedContent.length * 3) / 4);
    } else if (encoding.toLowerCase() === 'quoted-printable') {
      processedContent = decodeQuotedPrintable(body);
      const base64Content = btoa(processedContent);
      processedContent = base64Content;
      estimatedSize = processedContent.length;
    } else {
      // For non-encoded content, convert to base64
      const base64Content = btoa(body);
      processedContent = base64Content;
      estimatedSize = body.length;
    }
    
    return {
      filename,
      contentType: contentType,
      size: estimatedSize,
      content: processedContent,
      disposition
    };
  } catch (error) {
    console.error('Error parsing attachment part:', error);
    return null;
  }
}

function decodeQuotedPrintable(input: string): string {
  return input
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

async function processAttachments(
  attachments: EmailAttachment[],
  matterId: string,
  parentDocumentId: string,
  profileId: string,
  supabase: SupabaseClient
): Promise<string[]> {
  const attachmentDocuments: string[] = [];
  
  // First, clean up existing attachments for this parent document to prevent duplicates
  console.log(`Cleaning up existing attachments for parent document: ${parentDocumentId}`);
  const { data: existingAttachments } = await supabase
    .from('matter_documents')
    .select('id, folder_path')
    .eq('parent_document_id', parentDocumentId);
  
  if (existingAttachments && existingAttachments.length > 0) {
    // Delete storage files
    const filePaths = existingAttachments.map(att => att.folder_path).filter(Boolean);
    if (filePaths.length > 0) {
      await supabase.storage.from('matter-documents').remove(filePaths);
    }
    
    // Delete database records
    const { error: deleteError } = await supabase
      .from('matter_documents')
      .delete()
      .eq('parent_document_id', parentDocumentId);
    
    if (deleteError) {
      console.error('Failed to delete existing attachments:', deleteError);
    } else {
      console.log(`Deleted ${existingAttachments.length} existing attachments`);
    }
  }
  
  // Filter out invalid attachments
  const validAttachments = attachments.filter(attachment => {
    // Skip empty or malformed attachments
    if (!attachment.filename || !attachment.content || attachment.size === 0) {
      console.log('Skipping empty attachment:', attachment.filename);
      return false;
    }
    
    // Skip embedded email messages unless they're actually files
    if (attachment.contentType === 'message/rfc822' && !attachment.filename.includes('.')) {
      console.log('Skipping embedded email message:', attachment.filename);
      return false;
    }
    
    return true;
  });
  
  console.log(`Processing ${validAttachments.length} valid attachments out of ${attachments.length} total`);
  
  let totalSize = 0;
  
  // Validate total attachment size
  for (const attachment of validAttachments) {
    totalSize += attachment.size;
  }
  
  if (totalSize > SECURITY_CONFIG.MAX_TOTAL_ATTACHMENTS_SIZE) {
    throw new Error(`Total attachment size exceeds limit (${totalSize} bytes)`);
  }
  
  for (const attachment of validAttachments) {
    try {
      // Create unique filename
      const timestamp = Date.now();
      const sanitizedFilename = attachment.filename.replace(/[^a-zA-Z0-9.-]/g, '_');
      const storagePath = `${matterId}/attachments/${parentDocumentId}/${timestamp}_${sanitizedFilename}`;
      
      // Convert base64 to blob
      const binaryData = atob(attachment.content);
      const uint8Array = new Uint8Array(binaryData.length);
      for (let i = 0; i < binaryData.length; i++) {
        uint8Array[i] = binaryData.charCodeAt(i);
      }
      
      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('matter-documents')
        .upload(storagePath, uint8Array, {
          contentType: attachment.contentType,
          duplex: 'half'
        });
      
      if (uploadError) {
        console.error(`Failed to upload attachment ${attachment.filename}:`, uploadError);
        continue;
      }
      
      // Create document record
      const { data: documentData, error: documentError } = await supabase
        .from('matter_documents')
        .insert({
          matter_id: matterId,
          file_name: attachment.filename,
          folder_path: storagePath,
          file_url: storagePath, // For backward compatibility
          file_type: attachment.contentType,
          file_size: attachment.size,
          file_mime_type: attachment.contentType,
          document_category: 'correspondence',
          description: `Attachment from email (${attachment.disposition})`,
          parent_document_id: parentDocumentId,
          uploaded_by_profile_id: profileId,
          modified_by_profile_id: profileId,
          parsing_status: 'completed'
        })
        .select('id')
        .single();
      
      if (documentError) {
        console.error(`Failed to create document record for ${attachment.filename}:`, documentError);
        // Clean up uploaded file
        await supabase.storage.from('matter-documents').remove([storagePath]);
        continue;
      }
      
      attachmentDocuments.push(documentData.id);
      console.log(`Successfully processed attachment: ${attachment.filename}`);
      
    } catch (error) {
      console.error(`Error processing attachment ${attachment.filename}:`, error);
    }
  }
  
  return attachmentDocuments;
}