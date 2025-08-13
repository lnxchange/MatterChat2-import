import React, { useEffect, useMemo, useState, useCallback } from "react";
import DOMPurify from "dompurify";
import { EmailDocumentListItem } from "@/types/domains/email.types";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Paperclip, ArrowLeft, Download, ExternalLink, Trash } from "lucide-react";
import { useEmailAttachments } from "@/hooks/queries/useEmails";
import { useMatterDocuments } from "@/hooks/queries/useMatters";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useDocumentDownload } from "@/hooks/useDocumentDownload";

export interface DocumentPreviewProps {
  email?: EmailDocumentListItem | null;
  isFullscreen?: boolean;
  matterId?: string;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({ email, isFullscreen, matterId }) => {
  const [stack, setStack] = useState<Array<{ id: string; name: string; mime?: string }>>([]);

  const activeId = stack.length > 0 ? stack[stack.length - 1].id : email?.id;
  const { attachments } = useEmailAttachments(matterId, activeId);
  const { data: documents } = useMatterDocuments(matterId, 'correspondence');

  const activeTitle = useMemo(() => {
    if (stack.length > 0) return `Attachment: ${stack[stack.length - 1].name}`;
    return email?.emailSubject || "";
  }, [stack, email]);

  const activeDoc = useMemo(() => {
    return documents?.find((d) => d.id === activeId);
  }, [documents, activeId]);

  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [bodyHtml, setBodyHtml] = useState<string | null>(null);
  const [bodyText, setBodyText] = useState<string | null>(null);
  const [loadingBody, setLoadingBody] = useState<boolean>(false);

  useEffect(() => {
    let isCancelled = false;
    async function genSignedUrl() {
      if (!activeDoc) return;
      const path = activeDoc.folder_path || `${matterId ?? ''}/${activeDoc.file_name}`;
      const { data, error } = await supabase.storage
        .from('matter-documents')
        .createSignedUrl(path, 60 * 10);
      if (!isCancelled) {
        if (error) {
          setSignedUrl(null);
        } else {
          setSignedUrl(data?.signedUrl || null);
        }
      }
    }
    setSignedUrl(null);
    genSignedUrl();
    return () => { isCancelled = true; };
  }, [activeDoc, matterId]);

  useEffect(() => {
    // Fetch and parse EML body for top-level email view
    async function fetchEmlBody() {
      if (!signedUrl || !activeDoc) return;
      const fname = (activeDoc.file_name || '').toLowerCase();
      const isEml = fname.endsWith('.eml');
      const viewingAttachment = stack.length > 0;
      if (!isEml || viewingAttachment) return;
      try {
        setLoadingBody(true);
        const res = await fetch(signedUrl);
        const raw = await res.text();
        // simple heuristic to get HTML body
        const htmlIndex = raw.toLowerCase().indexOf('<html');
        if (htmlIndex !== -1) {
          const html = raw.substring(htmlIndex);
          setBodyHtml(DOMPurify.sanitize(html));
          setBodyText(null);
        } else {
          const parts = raw.split(/\r?\n\r?\n/);
          const body = parts.slice(1).join('\n\n');
          setBodyHtml(null);
          setBodyText(body || null);
        }
      } catch (e) {
        setBodyHtml(null);
        setBodyText(null);
      } finally {
        setLoadingBody(false);
      }
    }
    setBodyHtml(null);
    setBodyText(null);
    fetchEmlBody();
  }, [signedUrl, activeDoc, stack.length]);

  if (!email) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        Select an email to preview
      </div>
    );
  }

  const matterDateStr = (() => {
    const sentIso = activeDoc?.email_date || null;
    if (sentIso) return new Date(sentIso).toLocaleString();
    return email.sentDate.toLocaleString();
  })();

  const isPdf = (mime?: string, name?: string) => (mime?.includes('pdf') || (name || '').toLowerCase().endsWith('.pdf'));
  const isImage = (mime?: string, name?: string) => (mime?.startsWith('image/') || /(\.png|\.jpe?g|\.gif)$/i.test(name || ''));
  const isText = (mime?: string, name?: string) => (mime?.startsWith('text/') || (name || '').toLowerCase().endsWith('.txt'));
  const isOffice = (_mime?: string, name?: string) => /(\.docx?|\.xlsx?)$/i.test(name || '');

  const renderAttachment = () => {
    const attId = stack[stack.length - 1]?.id;
    const doc = documents?.find(d => d.id === attId);
    if (!doc) return <div className="text-sm text-muted-foreground">Attachment not found.</div>;

    const name = doc.file_name;
    const mime = doc.file_mime_type || doc.file_type || undefined;

    if (!signedUrl) {
      return <div className="text-sm text-muted-foreground">Generating secure link...</div>;
    }

    if (isPdf(mime, name)) {
      return (
        <iframe title={`${name} preview`} src={signedUrl} className="w-full h-[70vh] rounded" />
      );
    }

    if (isImage(mime, name)) {
      return (
        <img src={signedUrl} alt={`${name} image preview`} className="max-h-[70vh] w-auto object-contain mx-auto rounded" loading="lazy" />
      );
    }

    if (isOffice(mime, name)) {
      const officeUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(signedUrl)}`;
      return <iframe title={`${name} (Office viewer)`} src={officeUrl} className="w-full h-[70vh] rounded" />;
    }

    if (isText(mime, name)) {
      return (
        <iframe title={`${name} text preview`} src={signedUrl} className="w-full h-[70vh] rounded bg-background" />
      );
    }

    return (
      <div className="text-sm text-muted-foreground">
        Preview not supported for this file type. Use "Open original" or "Download".
      </div>
    );
  };

  return (
    <div className="h-full overflow-auto p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          {stack.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setStack((s) => s.slice(0, -1))} aria-label="Back to previous">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          ) : (
            <div />
          )}
          <h2 className="text-base font-semibold text-foreground flex-1 text-center break-words whitespace-normal">
            {activeTitle}
          </h2>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => signedUrl && window.open(signedUrl, '_blank', 'noopener')}
              aria-label="Open original in new tab"
              disabled={!signedUrl}
            >
              <ExternalLink className="w-4 h-4 mr-2" /> Open original
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => { if (signedUrl) { const a = document.createElement('a'); a.href = signedUrl; a.download = activeDoc?.file_name || 'document'; a.click(); } }}
              aria-label="Download file"
              disabled={!signedUrl}
            >
              <Download className="w-4 h-4 mr-2" /> Download
            </Button>
          </div>
        </div>

        {/* Metadata */}
        {stack.length === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-muted-foreground">From</div>
              <div className="text-foreground">{email.senderName}{email.senderEmail ? ` <${email.senderEmail}>` : ""}</div>
            </div>
            <div>
              <div className="text-muted-foreground">{activeDoc?.email_date ? 'Sent' : 'Uploaded'}</div>
              <div className="text-foreground">{matterDateStr}</div>
            </div>
            <div className="md:col-span-2">
              <div className="text-muted-foreground">To</div>
              <div className="text-foreground break-words">{email.recipientNames.join(', ')}</div>
            </div>
            <div className="flex items-center gap-2 md:col-span-2">
              {email.privilegeIndicators.attorneyClientPrivilege && (
                <Badge variant="destructive">Privileged</Badge>
              )}
              {email.privilegeIndicators.workProductPrivilege && (
                <Badge variant="secondary">Work Product</Badge>
              )}
            </div>
          </div>
        )}

        <Separator />

        {/* Attachments list */}
        <div className="space-y-2">
          <div className="font-medium text-foreground flex items-center gap-2"><Paperclip className="w-4 h-4" /> Attachments ({attachments.length})</div>
          {attachments.length === 0 ? (
            <div className="text-sm text-muted-foreground">No attachments.</div>
          ) : (
            <ul className="space-y-1">
              {attachments.map((att) => (
                <li key={att.id}>
                  <Button
                    variant="link"
                    className="p-0 h-auto"
                    onClick={() => setStack((s) => [...s, { id: att.id, name: att.file_name, mime: att.file_mime_type || att.file_type || undefined }])}
                    aria-label={`Open attachment ${att.file_name}`}
                  >
                    {att.file_name}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Document surface */}
        <div className="rounded-md shadow bg-card text-card-foreground p-4">
          {stack.length > 0 ? (
            renderAttachment()
          ) : (
            <div className="space-y-4">
              {activeDoc?.file_name?.toLowerCase().endsWith('.eml') ? (
                loadingBody ? (
                  <div className="text-sm text-muted-foreground">Loading email preview…</div>
                ) : bodyHtml ? (
                  <article className="prose max-w-none" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
                ) : bodyText ? (
                  <pre className="whitespace-pre-wrap text-sm">{bodyText}</pre>
                ) : (
                  <div className="text-sm text-muted-foreground">No preview available. Use "Open original" to view in your email client.</div>
                )
              ) : activeDoc?.file_name?.toLowerCase().endsWith('.msg') ? (
                <div className="text-sm text-muted-foreground">Outlook .msg preview is not supported inline. Use "Open original" to view in Outlook.</div>
              ) : (
                <div className="text-sm text-muted-foreground">Preview not available. Use "Open original".</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
