import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

  try {
    // Extract JWT from Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ 
        error: 'Authorization header required',
        success: false 
      }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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

    // Verify user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ 
        error: 'Invalid authentication',
        success: false 
      }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { documentId, fileUrl, fileName, fileSize, matterId }: ParseEmailRequest = await req.json();

    console.log(`Starting email parsing for document: ${documentId} (user: ${user.id})`);

    // Start parsing log
    const startTime = Date.now();
    
    // Verify document exists and user has access (RLS will enforce this)
    const { data: documentData, error: documentError } = await supabase
      .from('matter_documents')
      .select('id, matter_id, uploaded_by_profile_id')
      .eq('id', documentId)
      .eq('matter_id', matterId)
      .single();

    if (documentError || !documentData) {
      console.error('Document access denied or not found:', documentError);
      return new Response(JSON.stringify({ 
        error: 'Document not found or access denied',
        success: false 
      }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get current user's profile for logging
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    // Update parsing status to 'in_progress'
    const { error: updateError } = await supabase
      .from('matter_documents')
      .update({ 
        parsing_status: 'in_progress',
        modified_by_profile_id: userProfile?.id
      })
      .eq('id', documentId);

    if (updateError) {
      console.error('Failed to update document status:', updateError);
      return new Response(JSON.stringify({ 
        error: 'Failed to update document status',
        success: false 
      }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let metadata: EmailMetadata = {
      has_attachments: false,
      attachment_count: 0
    };

    let parsingStatus = 'completed';
    let errorDetails = null;

    try {
      // Download the file for parsing
      const fileResponse = await fetch(fileUrl);
      if (!fileResponse.ok) {
        throw new Error('Failed to download file for parsing');
      }

      const fileContent = await fileResponse.text();
      const fileExtension = fileName.toLowerCase().split('.').pop();

      if (fileExtension === 'eml') {
        metadata = parseEmlFile(fileContent);
      } else if (fileExtension === 'msg') {
        // For .msg files, we'll implement basic fallback parsing
        // In a production environment, you'd want a more robust .msg parser
        metadata = parseBasicEmailMetadata(fileName, fileContent);
      } else {
        // Not an email file, set status to 'skipped'
        parsingStatus = 'skipped';
      }

      console.log(`Parsed metadata:`, metadata);

    } catch (parseError) {
      console.error('Parsing error:', parseError);
      parsingStatus = 'failed';
      errorDetails = parseError.message;
      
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

    // Log the parsing attempt
    const { error: logError } = await supabase
      .from('document_parsing_logs')
      .insert({
        document_id: documentId,
        parsing_status: parsingStatus,
        error_details: errorDetails,
        metadata_extracted: metadata,
        processing_time_ms: processingTime,
        file_size_bytes: fileSize,
        performed_by_profile_id: userProfile?.id
      });

    if (logError) {
      console.error('Failed to log parsing attempt:', logError);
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
    console.error('Email parsing error:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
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