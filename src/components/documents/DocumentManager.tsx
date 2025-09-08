import React, { useEffect, useMemo, useState } from "react";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { MatterDocumentUpload } from "@/components/MatterDocumentUpload";
import { Maximize2, Minimize2 } from "lucide-react";
import { EmailColumnConfig, EmailDocumentListItem } from "@/types/domains/email.types";
import { useMatterEmails, normalizeSubject } from "@/hooks/queries/useEmails";
import { EmailDocumentList } from "./EmailDocumentList";
import { DocumentPreview } from "./DocumentPreview";
import { EmailListToolbar } from "./EmailListToolbar";
import { useMatterDocuments } from "@/hooks/queries/useMatters";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { defaultGuildEnhancements } from "@/types/guild/email";
import { useQueryClient } from "@tanstack/react-query";

interface DocumentManagerProps {
  matterId?: string;
  viewMode?: 'matter' | 'messages' | 'collaboration' | 'emails';
  emailMetadataVisible?: boolean;
  showEmailThreads?: boolean;
  initialSelectedId?: string | null;
  disableFullscreenToggle?: boolean;
}

const defaultColumns: EmailColumnConfig = {
  columns: [
    { key: 'type', width: '50px', content: 'Email icon + privilege badges', sortable: false },
    { key: 'subject', width: '350px', content: 'Subject', sortable: true, truncatable: true, tooltip: true },
    { key: 'sender', width: '220px', content: 'Sender', sortable: true },
    { key: 'recipients', width: '280px', content: 'Recipients', expandable: true, maxVisible: 2 },
    { key: 'date', width: '160px', content: 'Sent date', sortable: true, format: 'DD MMM YYYY HH:mm' },
    { key: 'attachments', width: '100px', content: 'Attachments', filterable: true, centerAligned: true },
    { key: 'size', width: '100px', content: 'Size', sortable: true, rightAligned: true },
    { key: 'matter', width: '140px', content: 'Matter', filterable: true },
  ],
};

export const DocumentManager: React.FC<DocumentManagerProps> = ({ matterId, viewMode = 'emails', initialSelectedId = null, disableFullscreenToggle = false }) => {
  const { emails, isLoading } = useMatterEmails(matterId);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [parsingDocuments, setParsingDocuments] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  const [hasAttachments, setHasAttachments] = useState(false);
  const [groupThreads, setGroupThreads] = useState(true);

  // Real-time subscription for parsing status updates
  useEffect(() => {
    if (!matterId) return;

    const channel = supabase
      .channel(`matter_documents_${matterId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'matter_documents',
        filter: `matter_id=eq.${matterId}`
      }, (payload) => {
        const { new: newDoc } = payload;
        
        // Update parsing status
        if (newDoc.parsing_status === 'in_progress') {
          setParsingDocuments(prev => new Set(prev).add(newDoc.id));
        } else if (newDoc.parsing_status === 'completed' || newDoc.parsing_status === 'failed') {
          setParsingDocuments(prev => {
            const updated = new Set(prev);
            updated.delete(newDoc.id);
            return updated;
          });
          
          // Refresh the query when parsing completes to update attachment counts and content
          setTimeout(() => {
            queryClient.invalidateQueries({ queryKey: ['matter-emails', matterId] });
          }, 1000);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [matterId, queryClient]);

useEffect(() => {
  if (!selectedId && emails.length > 0) {
    setSelectedId(emails[0].id);
  }
}, [emails, selectedId]);

useEffect(() => {
  if (initialSelectedId) setSelectedId(initialSelectedId);
}, [initialSelectedId]);

useEffect(() => {
  if (disableFullscreenToggle && isFullscreen) setIsFullscreen(false);
}, [disableFullscreenToggle, isFullscreen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = emails.filter((e) => {
      if (hasAttachments && e.attachmentCount <= 0) return false;
      if (!q) return true;
      const inSubject = e.emailSubject.toLowerCase().includes(q);
      const inSender = (e.senderName + " " + e.senderEmail).toLowerCase().includes(q);
      const inRecipients = [...e.recipientNames, ...e.recipientEmails].join(" ").toLowerCase().includes(q);
      return inSubject || inSender || inRecipients;
    });

    // Sort by date desc by default
    list = list.sort((a, b) => b.sentDate.getTime() - a.sentDate.getTime());

    if (!groupThreads) return list;

    // Group by normalized subject
    const groups = new Map<string, EmailDocumentListItem[]>();
    list.forEach((e) => {
      const key = normalizeSubject(e.emailSubject) || e.emailSubject;
      const arr = groups.get(key) || [];
      arr.push(e);
      groups.set(key, arr);
    });

    const flattened: EmailDocumentListItem[] = [];
    groups.forEach((arr) => {
      arr.forEach((e, idx) => {
        flattened.push({ ...e, threadPosition: idx });
      });
    });

    return flattened;
  }, [emails, query, hasAttachments, groupThreads]);

  const { data: docs, refetch: refetchDocs } = useMatterDocuments(matterId, 'correspondence');
  const { toast } = useToast();

  const getDocById = (id: string) => (docs || []).find((d) => d.id === id);

  const createUrl = async (docId: string) => {
    const doc = getDocById(docId);
    if (!doc) return null;
    const path = doc.folder_path || doc.file_url;
    const { data, error } = await supabase.storage.from('matter-documents').createSignedUrl(path, 600);
    if (error) return null;
    return { url: data.signedUrl, fileName: doc.file_name, doc } as const;
  };

  const handleOpenOriginal = async (emailId: string) => {
    const res = await createUrl(emailId);
    if (res?.url) window.open(res.url, '_blank', 'noopener');
  };

  const handleDownload = async (emailId: string) => {
    const res = await createUrl(emailId);
    if (!res?.url) return;
    const a = document.createElement('a');
    a.href = res.url; a.download = res.fileName; a.click();
  };

  const handleDelete = async (emailId: string) => {
    const doc = getDocById(emailId);
    if (!doc) return;
    const children = (docs || []).filter((d) => d.parent_document_id === emailId);
    const targetIds = [emailId, ...children.map((c) => c.id)];
    const files = [doc, ...children]
      .map((d) => d.folder_path || d.file_url)
      .filter(Boolean) as string[];
    const confirmed = window.confirm(children.length
      ? `Delete email "${doc.file_name}" and ${children.length} attachment(s)?`
      : `Delete email "${doc.file_name}"?`);
    if (!confirmed) return;
    try {
      if (files.length) await supabase.storage.from('matter-documents').remove(files);
      await supabase.from('matter_documents').delete().in('id', targetIds);
      toast({ title: 'Deleted', description: 'Document removed successfully.' });
      if (selectedId && targetIds.includes(selectedId)) setSelectedId(null);
      await refetchDocs();
    } catch (e) {
      const error = e as { message: string };
      toast({ title: 'Delete failed', description: error.message || 'Unable to delete document.', variant: 'destructive' });
    }
  };

  const handleReparse = async (emailId: string) => {
    const res = await createUrl(emailId);
    if (!res?.url || !matterId) return;
    
    setParsingDocuments(prev => new Set(prev).add(emailId));
    
    try {
      const { error } = await supabase.functions.invoke('email-parser', {
        body: {
          documentId: emailId,
          fileUrl: res.url,
          fileName: res.fileName,
          fileSize: res.doc.file_size || 0,
          matterId,
          enhancements: defaultGuildEnhancements,
        }
      });
      if (error) throw error;
      toast({ title: 'Re-parse requested', description: 'Email metadata parsing started.' });
      await refetchDocs();
    } catch (e) {
      setParsingDocuments(prev => {
        const updated = new Set(prev);
        updated.delete(emailId);
        return updated;
      });
      
      const error = e as { message?: string; error?: { message?: string } };
      const msg = (error && (error.message || error.error?.message)) || 'Unable to trigger parsing.';
      const extra = typeof msg === 'string' && msg.toLowerCase().includes('non-2xx')
        ? ' Ensure the file is .eml or .msg and under 50MB.'
        : '';
      toast({ title: 'Re-parse failed', description: `${msg}${extra}` , variant: 'destructive' });
    }
  };

  const selected = useMemo(() => filtered.find(e => e.id === selectedId) || null, [filtered, selectedId]);

  return (
    <div className="relative h-full">
      {!disableFullscreenToggle && (
        <div className="absolute top-2 right-2 z-20">
          <Button variant="outline" size="sm" onClick={() => setIsFullscreen(v => !v)} aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}>
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      )}

      <ResizablePanelGroup direction="horizontal" className={!disableFullscreenToggle && isFullscreen ? "fixed inset-0 bg-background" : "h-full"}>
        <ResizablePanel defaultSize={60} minSize={30}>
          <div className="h-full flex flex-col">
            <div className="flex items-center gap-2 p-0">
              <div className="flex-1 min-w-0">
                <EmailListToolbar
                  query={query}
                  onQueryChange={setQuery}
                  hasAttachments={hasAttachments}
                  onHasAttachmentsChange={setHasAttachments}
                  groupThreads={groupThreads}
                  onGroupThreadsChange={setGroupThreads}
                />
              </div>
              {matterId && (
                <MatterDocumentUpload matterId={matterId} />
              )}
            </div>
            <div className="flex-1">
              {isLoading ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">Loading emails…</div>
              ) : (
                <EmailDocumentList
                  emails={filtered}
                  selectedEmailId={selectedId}
                  onEmailSelect={setSelectedId}
                  columnConfig={defaultColumns}
                  onOpenOriginal={handleOpenOriginal}
                  onDownload={handleDownload}
                  onDelete={handleDelete}
                  onReparse={handleReparse}
                  parsingDocuments={parsingDocuments}
                />
              )}
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={40} minSize={30}>
          <DocumentPreview 
            email={selected} 
            isFullscreen={isFullscreen} 
            matterId={matterId}
            parsingStatus={parsingDocuments.has(selected?.id || '') ? 'in_progress' : undefined}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
};
