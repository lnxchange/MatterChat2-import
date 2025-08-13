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
        
        // Parse multipart email content
        const { htmlBody, textBody } = parseEmailBody(content);
        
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
  // Find Content-Type header
  const contentTypeMatch = content.match(/^Content-Type:\s*([^\r\n]+)/im);
  if (!contentTypeMatch) {
    // Simple email, body starts after first blank line
    const parts = content.split(/\r?\n\r?\n/, 2);
    return { htmlBody: null, textBody: parts[1] || '' };
  }

  const contentType = contentTypeMatch[1].toLowerCase();
  
  if (contentType.includes('multipart/')) {
    // Extract boundary
    const boundaryMatch = contentType.match(/boundary=["']?([^"'\r\n;]+)["']?/i);
    if (!boundaryMatch) return { htmlBody: null, textBody: null };
    
    const boundary = boundaryMatch[1];
    const parts = content.split(new RegExp(`--${boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'));
    
    let htmlBody = null;
    let textBody = null;
    
    for (const part of parts) {
      const trimmedPart = part.trim();
      if (!trimmedPart || trimmedPart === '--') continue;
      
      const headerEndMatch = trimmedPart.match(/\r?\n\r?\n/);
      if (!headerEndMatch) continue;
      
      const headers = trimmedPart.substring(0, headerEndMatch.index!);
      const body = trimmedPart.substring(headerEndMatch.index! + headerEndMatch[0].length);
      
      if (/Content-Type:\s*text\/html/i.test(headers)) {
        htmlBody = body.trim();
      } else if (/Content-Type:\s*text\/plain/i.test(headers)) {
        textBody = body.trim();
      }
    }
    
    return { htmlBody, textBody };
  } else if (contentType.includes('text/html')) {
    // Single HTML part
    const bodyStart = content.indexOf('\r\n\r\n');
    if (bodyStart !== -1) {
      return { htmlBody: content.substring(bodyStart + 4), textBody: null };
    }
  } else if (contentType.includes('text/plain')) {
    // Single text part
    const bodyStart = content.indexOf('\r\n\r\n');
    if (bodyStart !== -1) {
      return { htmlBody: null, textBody: content.substring(bodyStart + 4) };
    }
  }
  
  return { htmlBody: null, textBody: null };
}