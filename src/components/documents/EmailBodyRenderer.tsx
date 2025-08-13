import React, { useEffect, useState } from "react";
import DOMPurify from "dompurify";

interface EmailBodyRendererProps {
  signedUrl: string;
  fileName: string;
}

export const EmailBodyRenderer: React.FC<EmailBodyRendererProps> = ({ signedUrl, fileName }) => {
  const [bodyHtml, setBodyHtml] = useState<string | null>(null);
  const [bodyText, setBodyText] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    async function fetchEmlBody() {
      if (!signedUrl) return;
      
      // Check if this is an email file by either filename extension or if fileName is empty (indicating email content)
      const isEmailFile = fileName.toLowerCase().endsWith('.eml') || 
                          fileName.toLowerCase().endsWith('.msg') || 
                          fileName === '' || 
                          fileName.includes('message/rfc822');
      
      if (!isEmailFile) return;
      
      try {
        setLoading(true);
        const response = await fetch(signedUrl);
        const content = await response.text();
        
        console.log('Fetching email content, file size:', content.length);
        
        // Parse multipart email content
        const { htmlBody, textBody } = parseEmailBody(content);
        
        console.log('Parsed email body:', { 
          hasHtml: !!htmlBody, 
          hasText: !!textBody,
          htmlLength: htmlBody?.length || 0,
          textLength: textBody?.length || 0
        });
        
        if (htmlBody) {
          setBodyHtml(DOMPurify.sanitize(htmlBody));
          setBodyText(null);
        } else if (textBody) {
          setBodyHtml(null);
          setBodyText(textBody);
        } else {
          setBodyHtml(null);
          setBodyText(null);
        }
      } catch (error) {
        console.error('Failed to fetch email body:', error);
        setBodyHtml(null);
        setBodyText(null);
      } finally {
        setLoading(false);
      }
    }
    
    setBodyHtml(null);
    setBodyText(null);
    fetchEmlBody();
  }, [signedUrl, fileName]);

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading email content...</div>;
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
    <div className="text-sm text-muted-foreground">
      No email content to display.
    </div>
  );
};

function parseEmailBody(content: string): { htmlBody: string | null; textBody: string | null } {
  console.log('Parsing email body, content length:', content.length, 'starts with:', content.substring(0, 100));
  
  // Find the main Content-Type header in the message - handle both CRLF and LF
  let headerEndIndex = content.indexOf('\r\n\r\n');
  let useCRLF = true;
  
  if (headerEndIndex === -1) {
    headerEndIndex = content.indexOf('\n\n');
    useCRLF = false;
    if (headerEndIndex === -1) {
      console.log('No header separator found');
      return { htmlBody: null, textBody: null };
    }
  }
  
  const headers = content.substring(0, headerEndIndex);
  const bodyContent = content.substring(headerEndIndex + (useCRLF ? 4 : 2));
  
  console.log('Headers found:', headers.substring(0, 200));
  console.log('Body content length:', bodyContent.length);
  
  // Find Content-Type header - handle multiline headers properly
  const contentTypeMatch = headers.match(/^Content-Type:\s*([^\r\n]+(?:\r?\n\s+[^\r\n]+)*)/im);
  if (!contentTypeMatch) {
    console.log('No Content-Type header found, treating as plain text');
    return { htmlBody: null, textBody: bodyContent };
  }

  const contentType = contentTypeMatch[1].replace(/\r?\n\s+/g, ' ').toLowerCase();
  console.log('Content-Type:', contentType);
  
  // Handle nested message/rfc822 content (email attachments)
  if (contentType.includes('message/rfc822')) {
    console.log('Found nested email, parsing recursively');
    return parseEmailBody(bodyContent);
  }
  
  if (contentType.includes('multipart/')) {
    return parseMultipartContent(bodyContent, contentType);
  } else if (contentType.includes('text/html')) {
    console.log('Single HTML part');
    const decoded = decodeEmailContent(bodyContent, headers);
    return { htmlBody: decoded, textBody: null };
  } else if (contentType.includes('text/plain')) {
    console.log('Single text part');
    const decoded = decodeEmailContent(bodyContent, headers);
    return { htmlBody: null, textBody: decoded };
  }
  
  console.log('Unknown content type, checking if content looks like email headers');
  // If no explicit content type but starts with typical email headers, try to parse as email
  if (bodyContent.match(/^From:\s/m) || bodyContent.match(/^To:\s/m) || bodyContent.match(/^Subject:\s/m)) {
    console.log('Content appears to be raw email, recursively parsing');
    return parseEmailBody(bodyContent);
  }
  
  console.log('Unknown content type, returning as plain text');
  return { htmlBody: null, textBody: bodyContent };
}

function parseMultipartContent(bodyContent: string, contentType: string): { htmlBody: string | null; textBody: string | null } {
  // Extract boundary - improved regex to handle various formats
  const boundaryMatch = contentType.match(/boundary=["']?([^"'\r\n;]+)["']?/i);
  if (!boundaryMatch) {
    console.log('No boundary found in multipart');
    return { htmlBody: null, textBody: null };
  }
  
  const boundary = boundaryMatch[1].trim();
  console.log('Using boundary:', boundary);
  
  // Split on boundary - be more flexible with boundary detection
  const boundaryDelimiter = `--${boundary}`;
  const parts = bodyContent.split(boundaryDelimiter).filter(part => {
    const trimmed = part.trim();
    return trimmed && trimmed !== '--' && trimmed !== '';
  });
  
  console.log('Found parts after filtering:', parts.length);
  
  let htmlBody = null;
  let textBody = null;
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part || part.startsWith('--')) continue;
    
    console.log(`Processing part ${i}, length:`, part.length, 'starts with:', part.substring(0, 100));
    
    // Handle nested multipart content
    if (part.toLowerCase().includes('content-type: multipart/')) {
      console.log('Found nested multipart content');
      const nestedResult = parseNestedMultipart(part);
      if (nestedResult.htmlBody && !htmlBody) htmlBody = nestedResult.htmlBody;
      if (nestedResult.textBody && !textBody) textBody = nestedResult.textBody;
      continue;
    }
    
    const result = parseEmailPart(part);
    if (result.htmlBody && !htmlBody) htmlBody = result.htmlBody;
    if (result.textBody && !textBody) textBody = result.textBody;
    
    // Break early if we found both HTML and text
    if (htmlBody && textBody) break;
  }
  
  console.log('Final parsing result:', { hasHtml: !!htmlBody, hasText: !!textBody });
  return { htmlBody, textBody };
}

function parseNestedMultipart(content: string): { htmlBody: string | null; textBody: string | null } {
  // Find nested boundary
  const nestedBoundaryMatch = content.match(/boundary=["']?([^"'\r\n;]+)["']?/i);
  if (!nestedBoundaryMatch) {
    console.log('No nested boundary found');
    return { htmlBody: null, textBody: null };
  }
  
  const nestedBoundary = nestedBoundaryMatch[1];
  console.log('Using nested boundary:', nestedBoundary);
  
  // Find where the nested content starts (after headers)
  const nestedHeaderEnd = content.indexOf('\r\n\r\n');
  if (nestedHeaderEnd === -1) {
    const nestedHeaderEndLF = content.indexOf('\n\n');
    if (nestedHeaderEndLF === -1) return { htmlBody: null, textBody: null };
    
    const nestedContent = content.substring(nestedHeaderEndLF + 2);
    return parseMultipartContent(nestedContent, `multipart/alternative; boundary="${nestedBoundary}"`);
  }
  
  const nestedContent = content.substring(nestedHeaderEnd + 4);
  return parseMultipartContent(nestedContent, `multipart/alternative; boundary="${nestedBoundary}"`);
}

function parseEmailPart(part: string): { htmlBody: string | null; textBody: string | null } {
  // Find headers and body in this part
  const partHeaderEnd = part.indexOf('\r\n\r\n');
  let partHeaders: string;
  let partBody: string;
  
  if (partHeaderEnd === -1) {
    const partHeaderEndLF = part.indexOf('\n\n');
    if (partHeaderEndLF === -1) return { htmlBody: null, textBody: null };
    
    partHeaders = part.substring(0, partHeaderEndLF);
    partBody = part.substring(partHeaderEndLF + 2);
  } else {
    partHeaders = part.substring(0, partHeaderEnd);
    partBody = part.substring(partHeaderEnd + 4);
  }
  
  console.log('Part headers:', partHeaders.substring(0, 200));
  
  if (/Content-Type:\s*text\/html/i.test(partHeaders)) {
    const htmlBody = decodeEmailContent(partBody.trim(), partHeaders);
    console.log('Found HTML body, length:', htmlBody?.length);
    return { htmlBody, textBody: null };
  } else if (/Content-Type:\s*text\/plain/i.test(partHeaders)) {
    const textBody = decodeEmailContent(partBody.trim(), partHeaders);
    console.log('Found text body, length:', textBody?.length);
    return { htmlBody: null, textBody };
  }
  
  return { htmlBody: null, textBody: null };
}

function decodeEmailContent(content: string, headers: string): string {
  // Check for Content-Transfer-Encoding
  const encodingMatch = headers.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i);
  if (encodingMatch) {
    const encoding = encodingMatch[1].trim().toLowerCase();
    console.log('Content-Transfer-Encoding:', encoding);
    
    if (encoding === 'base64') {
      try {
        return atob(content.replace(/\s/g, ''));
      } catch (e) {
        console.error('Failed to decode base64:', e);
        return content;
      }
    } else if (encoding === 'quoted-printable') {
      return decodeQuotedPrintable(content);
    }
  }
  
  return content;
}

function decodeQuotedPrintable(content: string): string {
  return content
    .replace(/=\r?\n/g, '') // Remove soft line breaks
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}