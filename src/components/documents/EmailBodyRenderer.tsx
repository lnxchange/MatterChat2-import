import React, { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";

interface EmailBodyRendererProps {
  signedUrl: string;
  fileName: string;
  onReparse?: () => void;
}

export const EmailBodyRenderer: React.FC<EmailBodyRendererProps> = ({ signedUrl, fileName, onReparse }) => {
  const [bodyHtml, setBodyHtml] = useState<string | null>(null);
  const [bodyText, setBodyText] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [rawContent, setRawContent] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState<boolean>(false);

  useEffect(() => {
    async function fetchEmlBody() {
      if (!signedUrl) {
        setError("No signed URL provided");
        return;
      }
      
      // Check if this is an email file by either filename extension or if fileName is empty (indicating email content)
      const isEmailFile = fileName.toLowerCase().endsWith('.eml') || 
                          fileName.toLowerCase().endsWith('.msg') || 
                          fileName === '' || 
                          fileName.includes('message/rfc822');
      
      if (!isEmailFile) {
        console.log('Not an email file, skipping parsing');
        return;
      }
      
      try {
        setLoading(true);
        setError(null);
        
        console.log('📧 Fetching email content from URL:', signedUrl.substring(0, 100) + '...');
        
        const response = await fetch(signedUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`);
        }
        
        const content = await response.text();
        setRawContent(content);
        
        console.log('📧 Email content fetched successfully:', {
          fileSize: content.length,
          fileName,
          firstLine: content.split('\n')[0]?.substring(0, 100),
          hasHeaders: content.includes('Content-Type:'),
          hasBoundary: content.includes('boundary=')
        });
        
        // Parse multipart email content with enhanced error handling
        const parseResult = parseEmailBody(content);
        
        console.log('📧 Email parsing completed:', { 
          hasHtml: !!parseResult.htmlBody, 
          hasText: !!parseResult.textBody,
          htmlLength: parseResult.htmlBody?.length || 0,
          textLength: parseResult.textBody?.length || 0,
          error: parseResult.error
        });
        
        if (parseResult.error) {
          setError(parseResult.error);
        }
        
        if (parseResult.htmlBody) {
          setBodyHtml(DOMPurify.sanitize(parseResult.htmlBody));
          setBodyText(null);
        } else if (parseResult.textBody) {
          setBodyHtml(null);
          setBodyText(parseResult.textBody);
        } else {
          setBodyHtml(null);
          setBodyText(null);
          if (!parseResult.error) {
            setError("No readable content found in email");
          }
        }
      } catch (error) {
        console.error('📧 Failed to fetch/parse email body:', error);
        setError(error instanceof Error ? error.message : 'Unknown error occurred');
        setBodyHtml(null);
        setBodyText(null);
      } finally {
        setLoading(false);
      }
    }
    
    setBodyHtml(null);
    setBodyText(null);
    setError(null);
    setShowRaw(false);
    fetchEmlBody();
  }, [signedUrl, fileName]);

  if (loading) {
    return (
      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        <span>Loading email content...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p><strong>Failed to parse email:</strong> {error}</p>
              <div className="flex gap-2">
                {rawContent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowRaw(!showRaw)}
                  >
                    {showRaw ? 'Hide' : 'Show'} Raw Content
                  </Button>
                )}
                {onReparse && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onReparse}
                  >
                    <RefreshCw className="h-4 w-4 mr-1" />
                    Re-parse
                  </Button>
                )}
                {rawContent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const blob = new Blob([rawContent], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = fileName || 'email.eml';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Download Raw
                  </Button>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
        
        {showRaw && rawContent && (
          <div className="mt-4">
            <div className="bg-muted/50 rounded-lg p-4 max-h-96 overflow-auto">
              <pre className="text-xs whitespace-pre-wrap font-mono">{rawContent.substring(0, 5000)}{rawContent.length > 5000 ? '\n\n... (truncated, download for full content)' : ''}</pre>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (bodyHtml) {
    return (
      <div 
        className="email-content font-aptos prose prose-sm max-w-none"
        dangerouslySetInnerHTML={{ __html: bodyHtml }} 
      />
    );
  }

  if (bodyText) {
    return (
      <div className="email-content font-aptos">
        <pre className="whitespace-pre-wrap text-sm leading-relaxed">{bodyText}</pre>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        No email content found.
      </div>
      {rawContent && (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowRaw(!showRaw)}
          >
            {showRaw ? 'Hide' : 'Show'} Raw Content
          </Button>
          {onReparse && (
            <Button
              variant="outline"
              size="sm"
              onClick={onReparse}
            >
              <RefreshCw className="h-4 w-4 mr-1" />
              Re-parse
            </Button>
          )}
        </div>
      )}
      
      {showRaw && rawContent && (
        <div className="bg-muted/50 rounded-lg p-4 max-h-96 overflow-auto">
          <pre className="text-xs whitespace-pre-wrap font-mono">{rawContent.substring(0, 5000)}{rawContent.length > 5000 ? '\n\n... (truncated)' : ''}</pre>
        </div>
      )}
    </div>
  );
};

interface ParseResult {
  htmlBody: string | null;
  textBody: string | null;
  error?: string;
}

function parseEmailBody(content: string): ParseResult {
  console.log('📧 parseEmailBody: Starting parse, content length:', content.length, 'starts with:', content.substring(0, 100));
  
  // Performance check: Skip parsing for very large emails
  if (content.length > 5 * 1024 * 1024) { // 5MB limit
    console.log('📧 Email too large for client parsing, showing raw content');
    return { 
      htmlBody: null, 
      textBody: content.substring(0, 10000) + '\n\n[Email too large - showing first 10KB only]', 
      error: "Email too large for parsing (>5MB)" 
    };
  }
  
  try {
    // Add timeout protection for long parsing operations
    const parseTimeout = setTimeout(() => {
      throw new Error("Email parsing timeout - content too complex");
    }, 10000); // 10 second timeout
    
    let result: ParseResult;
    
    try {
      // Find the main Content-Type header in the message - handle both CRLF and LF
      let headerEndIndex = content.indexOf('\r\n\r\n');
      let useCRLF = true;
      
      if (headerEndIndex === -1) {
        headerEndIndex = content.indexOf('\n\n');
        useCRLF = false;
        if (headerEndIndex === -1) {
          console.log('📧 No header separator found, trying fallback strategies');
          // Try to find if this is raw email content
          if (content.match(/^(From|To|Subject|Date|Content-Type):/m)) {
            console.log('📧 Found email headers without separator, treating as single block');
            clearTimeout(parseTimeout);
            return { htmlBody: null, textBody: content, error: "Email structure unclear - showing raw content" };
          }
          clearTimeout(parseTimeout);
          return { htmlBody: null, textBody: null, error: "No email header/body separator found" };
        }
      }
      
      const headers = content.substring(0, headerEndIndex);
      const bodyContent = content.substring(headerEndIndex + (useCRLF ? 4 : 2));
      
      console.log('📧 Headers found (first 300 chars):', headers.substring(0, 300));
      console.log('📧 Body content length:', bodyContent.length, 'starts with:', bodyContent.substring(0, 100));
      
      // Find Content-Type header - enhanced regex for complex boundary strings
      const contentTypeMatch = headers.match(/^Content-Type:\s*([^\r\n]+(?:\r?\n\s+[^\r\n]+)*)/im);
      if (!contentTypeMatch) {
        console.log('📧 No Content-Type header found, treating as plain text');
        clearTimeout(parseTimeout);
        return { htmlBody: null, textBody: bodyContent };
      }

      const contentType = contentTypeMatch[1].replace(/\r?\n\s+/g, ' ').toLowerCase();
      console.log('📧 Content-Type:', contentType);
      
      // Handle nested message/rfc822 content (email attachments)
      if (contentType.includes('message/rfc822')) {
        console.log('📧 Found nested email, parsing recursively');
        result = parseEmailBody(bodyContent);
      } else if (contentType.includes('multipart/')) {
        result = parseMultipartContent(bodyContent, contentType);
      } else if (contentType.includes('text/html')) {
        console.log('📧 Single HTML part detected');
        const decoded = decodeEmailContent(bodyContent, headers);
        result = { htmlBody: decoded, textBody: null };
      } else if (contentType.includes('text/plain')) {
        console.log('📧 Single text part detected');
        const decoded = decodeEmailContent(bodyContent, headers);
        result = { htmlBody: null, textBody: decoded };
      } else {
        console.log('📧 Unknown content type, checking if content looks like email headers');
        // If no explicit content type but starts with typical email headers, try to parse as email
        if (bodyContent.match(/^From:\s/m) || bodyContent.match(/^To:\s/m) || bodyContent.match(/^Subject:\s/m)) {
          console.log('📧 Content appears to be raw email, recursively parsing');
          result = parseEmailBody(bodyContent);
        } else {
          console.log('📧 Unknown content type, returning as plain text');
          result = { htmlBody: null, textBody: bodyContent };
        }
      }
    } finally {
      clearTimeout(parseTimeout);
    }
    
    return result;
    
  } catch (error) {
    console.error('📧 Error parsing email body:', error);
    return { 
      htmlBody: null, 
      textBody: null, 
      error: error instanceof Error ? error.message : 'Failed to parse email structure'
    };
  }
}

function parseMultipartContent(bodyContent: string, contentType: string): ParseResult {
  try {
    // Enhanced boundary extraction with better special character handling
    let boundaryMatch = contentType.match(/boundary=["']([^"']+)["']/i);
    if (!boundaryMatch) {
      boundaryMatch = contentType.match(/boundary=([^;\s]+)/i);
    }
    if (!boundaryMatch) {
      console.log('📧 No boundary found in multipart content');
      return { htmlBody: null, textBody: null, error: "Multipart email missing boundary" };
    }
    
    const boundary = boundaryMatch[1].trim();
    console.log('📧 Using boundary:', JSON.stringify(boundary));
    
    // Escape special regex characters in boundary for reliable splitting
    const escapedBoundary = boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const boundaryPattern = new RegExp(`--${escapedBoundary}(?:--)?`, 'g');
    
    console.log('📧 Boundary pattern:', boundaryPattern);
    
    // Split using regex to handle special characters properly
    let parts = bodyContent.split(boundaryPattern);
    
    // Clean up parts - remove empty and end markers
    parts = parts.filter((part, index) => {
      const trimmed = part.trim();
      if (index === 0 && !trimmed) return false; // Empty first part
      if (trimmed === '--' || trimmed === '' || trimmed === '\r\n' || trimmed === '\n') return false;
      return true;
    });
    
    console.log('📧 Found multipart sections:', parts.length);
    
    let htmlBody = null;
    let textBody = null;
    const errors: string[] = [];
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].trim();
      if (!part) continue;
      
      console.log(`📧 Processing multipart section ${i + 1}/${parts.length}, length: ${part.length}`);
      console.log(`📧 Section ${i + 1} preview:`, part.substring(0, 200));
      
      try {
        // Handle nested multipart content
        if (part.toLowerCase().includes('content-type: multipart/')) {
          console.log('📧 Found nested multipart content in section', i + 1);
          const nestedResult = parseNestedMultipart(part);
          if (nestedResult.htmlBody && !htmlBody) htmlBody = nestedResult.htmlBody;
          if (nestedResult.textBody && !textBody) textBody = nestedResult.textBody;
          if (nestedResult.error) errors.push(`Section ${i + 1}: ${nestedResult.error}`);
          continue;
        }
        
        const result = parseEmailPart(part);
        if (result.htmlBody && !htmlBody) {
          htmlBody = result.htmlBody;
          console.log('📧 Found HTML content in section', i + 1, 'length:', htmlBody.length);
        }
        if (result.textBody && !textBody) {
          textBody = result.textBody;
          console.log('📧 Found text content in section', i + 1, 'length:', textBody.length);
        }
        if (result.error) errors.push(`Section ${i + 1}: ${result.error}`);
        
        // Break early if we found both HTML and text
        if (htmlBody && textBody) break;
      } catch (sectionError) {
        console.error(`📧 Error parsing section ${i + 1}:`, sectionError);
        errors.push(`Section ${i + 1}: ${sectionError instanceof Error ? sectionError.message : 'Unknown error'}`);
      }
    }
    
    console.log('📧 Multipart parsing complete:', { 
      hasHtml: !!htmlBody, 
      hasText: !!textBody, 
      htmlLength: htmlBody?.length || 0,
      textLength: textBody?.length || 0,
      errorCount: errors.length
    });
    
    const result: ParseResult = { htmlBody, textBody };
    if (errors.length > 0 && !htmlBody && !textBody) {
      result.error = `Multipart parsing issues: ${errors.join('; ')}`;
    }
    
    return result;
  } catch (error) {
    console.error('📧 Error in parseMultipartContent:', error);
    return { 
      htmlBody: null, 
      textBody: null, 
      error: error instanceof Error ? error.message : 'Failed to parse multipart content'
    };
  }
}

function parseNestedMultipart(content: string): ParseResult {
  try {
    // Find nested boundary
    const nestedBoundaryMatch = content.match(/boundary=["']?([^"'\r\n;]+)["']?/i);
    if (!nestedBoundaryMatch) {
      console.log('📧 No nested boundary found');
      return { htmlBody: null, textBody: null, error: "Nested multipart missing boundary" };
    }
    
    const nestedBoundary = nestedBoundaryMatch[1];
    console.log('📧 Using nested boundary:', JSON.stringify(nestedBoundary));
    
    // Find where the nested content starts (after headers)
    const nestedHeaderEnd = content.indexOf('\r\n\r\n');
    if (nestedHeaderEnd === -1) {
      const nestedHeaderEndLF = content.indexOf('\n\n');
      if (nestedHeaderEndLF === -1) {
        return { htmlBody: null, textBody: null, error: "Cannot find nested content separator" };
      }
      
      const nestedContent = content.substring(nestedHeaderEndLF + 2);
      return parseMultipartContent(nestedContent, `multipart/alternative; boundary="${nestedBoundary}"`);
    }
    
    const nestedContent = content.substring(nestedHeaderEnd + 4);
    return parseMultipartContent(nestedContent, `multipart/alternative; boundary="${nestedBoundary}"`);
  } catch (error) {
    console.error('📧 Error in parseNestedMultipart:', error);
    return { 
      htmlBody: null, 
      textBody: null, 
      error: error instanceof Error ? error.message : 'Failed to parse nested multipart'
    };
  }
}

function parseEmailPart(part: string): ParseResult {
  try {
    // Find headers and body in this part
    const partHeaderEnd = part.indexOf('\r\n\r\n');
    let partHeaders: string;
    let partBody: string;
    
    if (partHeaderEnd === -1) {
      const partHeaderEndLF = part.indexOf('\n\n');
      if (partHeaderEndLF === -1) {
        console.log('📧 No header/body separator in part, treating entire part as body');
        // If no clear separator, treat as body content and try to infer type
        const trimmedPart = part.trim();
        if (trimmedPart.match(/^<[^>]+>/)) {
          return { htmlBody: trimmedPart, textBody: null };
        }
        return { htmlBody: null, textBody: trimmedPart };
      }
      
      partHeaders = part.substring(0, partHeaderEndLF);
      partBody = part.substring(partHeaderEndLF + 2);
    } else {
      partHeaders = part.substring(0, partHeaderEnd);
      partBody = part.substring(partHeaderEnd + 4);
    }
    
    console.log('📧 Part headers preview:', partHeaders.substring(0, 200));
    console.log('📧 Part body length:', partBody.length, 'preview:', partBody.substring(0, 100));
    
    // More robust content type detection
    const htmlMatch = partHeaders.match(/Content-Type:\s*text\/html/i);
    const textMatch = partHeaders.match(/Content-Type:\s*text\/plain/i);
    
    if (htmlMatch) {
      const htmlBody = decodeEmailContent(partBody.trim(), partHeaders);
      console.log('📧 Found HTML body, decoded length:', htmlBody?.length);
      return { htmlBody, textBody: null };
    } else if (textMatch) {
      const textBody = decodeEmailContent(partBody.trim(), partHeaders);
      console.log('📧 Found text body, decoded length:', textBody?.length);
      return { htmlBody: null, textBody };
    }
    
    // If no explicit content type, try to infer from content
    const trimmedBody = partBody.trim();
    if (trimmedBody.match(/^<[^>]+>/) || trimmedBody.includes('<html') || trimmedBody.includes('<body')) {
      console.log('📧 Inferred HTML content from body');
      const htmlBody = decodeEmailContent(trimmedBody, partHeaders);
      return { htmlBody, textBody: null };
    }
    
    console.log('📧 No recognizable content type in part');
    return { htmlBody: null, textBody: null };
    
  } catch (error) {
    console.error('📧 Error parsing email part:', error);
    return { 
      htmlBody: null, 
      textBody: null, 
      error: error instanceof Error ? error.message : 'Failed to parse email part'
    };
  }
}

function decodeEmailContent(content: string, headers: string): string {
  try {
    // Check for Content-Transfer-Encoding
    const encodingMatch = headers.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i);
    if (encodingMatch) {
      const encoding = encodingMatch[1].trim().toLowerCase();
      console.log('📧 Content-Transfer-Encoding:', encoding);
      
      if (encoding === 'base64') {
        try {
          const cleanedContent = content.replace(/\s/g, '');
          console.log('📧 Decoding base64, cleaned length:', cleanedContent.length);
          const decoded = atob(cleanedContent);
          console.log('📧 Base64 decoded successfully, length:', decoded.length);
          return decoded;
        } catch (e) {
          console.error('📧 Failed to decode base64:', e);
          return content;
        }
      } else if (encoding === 'quoted-printable') {
        console.log('📧 Decoding quoted-printable');
        const decoded = decodeQuotedPrintable(content);
        console.log('📧 Quoted-printable decoded, length:', decoded.length);
        return decoded;
      } else if (encoding === '7bit' || encoding === '8bit') {
        console.log('📧 Content is', encoding, '- no decoding needed');
        return content;
      } else {
        console.log('📧 Unknown encoding:', encoding, '- returning as-is');
        return content;
      }
    }
    
    console.log('📧 No Content-Transfer-Encoding found - returning as-is');
    return content;
  } catch (error) {
    console.error('📧 Error decoding email content:', error);
    return content;
  }
}

function decodeQuotedPrintable(content: string): string {
  return content
    .replace(/=\r?\n/g, '') // Remove soft line breaks
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}