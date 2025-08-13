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
      if (!signedUrl || !fileName.toLowerCase().endsWith('.eml')) return;
      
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
      <div className="email-content" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
    );
  }

  if (bodyText) {
    return (
      <div className="email-content">
        <pre className="whitespace-pre-wrap">{bodyText}</pre>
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
  console.log('Parsing email body, content length:', content.length);
  
  // Find the main Content-Type header in the message
  const headerEndIndex = content.indexOf('\r\n\r\n');
  if (headerEndIndex === -1) {
    console.log('No header separator found');
    return { htmlBody: null, textBody: null };
  }
  
  const headers = content.substring(0, headerEndIndex);
  const bodyContent = content.substring(headerEndIndex + 4);
  
  // Find Content-Type header
  const contentTypeMatch = headers.match(/^Content-Type:\s*([^\r\n]+(?:\r?\n\s+[^\r\n]+)*)/im);
  if (!contentTypeMatch) {
    console.log('No Content-Type header found, treating as plain text');
    return { htmlBody: null, textBody: bodyContent };
  }

  const contentType = contentTypeMatch[1].replace(/\r?\n\s+/g, ' ').toLowerCase();
  console.log('Content-Type:', contentType);
  
  if (contentType.includes('multipart/')) {
    // Extract boundary
    const boundaryMatch = contentType.match(/boundary=["']?([^"'\r\n;]+)["']?/i);
    if (!boundaryMatch) {
      console.log('No boundary found in multipart');
      return { htmlBody: null, textBody: null };
    }
    
    const boundary = boundaryMatch[1];
    console.log('Using boundary:', boundary);
    
    // Split on boundary
    const parts = bodyContent.split(new RegExp(`--${boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'));
    console.log('Found parts:', parts.length);
    
    let htmlBody = null;
    let textBody = null;
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].trim();
      if (!part || part === '--' || part === '') continue;
      
      console.log(`Processing part ${i}, length:`, part.length);
      
      const partHeaderEnd = part.indexOf('\r\n\r\n');
      if (partHeaderEnd === -1) {
        const partHeaderEndLF = part.indexOf('\n\n');
        if (partHeaderEndLF === -1) continue;
        
        const partHeaders = part.substring(0, partHeaderEndLF);
        const partBody = part.substring(partHeaderEndLF + 2);
        
        console.log('Part headers (LF):', partHeaders.substring(0, 200));
        
        if (/Content-Type:\s*text\/html/i.test(partHeaders)) {
          htmlBody = decodeEmailContent(partBody.trim(), partHeaders);
          console.log('Found HTML body, length:', htmlBody?.length);
        } else if (/Content-Type:\s*text\/plain/i.test(partHeaders)) {
          textBody = decodeEmailContent(partBody.trim(), partHeaders);
          console.log('Found text body, length:', textBody?.length);
        }
      } else {
        const partHeaders = part.substring(0, partHeaderEnd);
        const partBody = part.substring(partHeaderEnd + 4);
        
        console.log('Part headers (CRLF):', partHeaders.substring(0, 200));
        
        if (/Content-Type:\s*text\/html/i.test(partHeaders)) {
          htmlBody = decodeEmailContent(partBody.trim(), partHeaders);
          console.log('Found HTML body, length:', htmlBody?.length);
        } else if (/Content-Type:\s*text\/plain/i.test(partHeaders)) {
          textBody = decodeEmailContent(partBody.trim(), partHeaders);
          console.log('Found text body, length:', textBody?.length);
        }
      }
    }
    
    return { htmlBody, textBody };
  } else if (contentType.includes('text/html')) {
    console.log('Single HTML part');
    return { htmlBody: decodeEmailContent(bodyContent, headers), textBody: null };
  } else if (contentType.includes('text/plain')) {
    console.log('Single text part');
    return { htmlBody: null, textBody: decodeEmailContent(bodyContent, headers) };
  }
  
  console.log('Unknown content type, returning empty');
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