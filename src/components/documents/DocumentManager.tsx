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

  const [query, setQuery] = useState("");
  const [hasAttachments, setHasAttachments] = useState(false);
  const [groupThreads, setGroupThreads] = useState(true);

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
                />
              )}
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={40} minSize={30}>
          <DocumentPreview email={selected} isFullscreen={isFullscreen} matterId={matterId} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
};
