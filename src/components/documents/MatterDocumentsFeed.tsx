import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMatterDocuments } from "@/hooks/queries/useMatters";
import { MatterDocument } from "@/types/domains/document.types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Inbox, Paperclip } from "lucide-react";

interface MatterDocumentsFeedProps {
  matterId: string;
  limit?: number;
}

export const MatterDocumentsFeed: React.FC<MatterDocumentsFeedProps> = ({ matterId, limit = 6 }) => {
  const { data: correspondence = [], isLoading: loadingCorr } = useMatterDocuments(matterId, 'correspondence');
  const { data: drafts = [], isLoading: loadingDrafts } = useMatterDocuments(matterId, 'drafts');

  const items = useMemo(() => {
    const combined: Array<MatterDocument & { __category: 'correspondence' | 'drafts' }> = [
      ...correspondence.map((d: any) => ({ ...(d as MatterDocument), __category: 'correspondence' as const })),
      ...drafts.map((d: any) => ({ ...(d as MatterDocument), __category: 'drafts' as const })),
    ];
    return combined
      .sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime())
      .slice(0, limit);
  }, [correspondence, drafts, limit]);

  const isLoading = loadingCorr || loadingDrafts;

  if (isLoading) {
    return (
      <div className="py-6 text-center text-muted-foreground">Loading recent documents…</div>
    );
  }

  return (
    <div className="space-y-3">
      {items.length === 0 && (
        <div className="py-10 text-center text-muted-foreground border rounded-md">No documents yet.</div>
      )}

      {items.map((doc) => {
        const isEmail = !!doc.email_subject || !!doc.email_from;
        const href = `/matters/${matterId}/documents` + (doc.__category === 'drafts' ? `?tab=drafts` : `?tab=correspondence`);
        return (
          <Link key={doc.id} to={href} className="block">
            <Card className="px-3 py-2 hover:bg-accent/40 transition">
              <div className="flex items-center gap-3">
                <div className="shrink-0 text-primary">
                  {doc.__category === 'drafts' ? <FileText className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium truncate">
                      {isEmail ? (doc.email_subject || doc.file_name) : doc.file_name}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {doc.__category === 'drafts' ? 'Draft' : 'Correspondence'}
                    </Badge>
                    {doc.has_attachments && (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Paperclip className="w-3 h-3" />{doc.attachment_count || ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {isEmail
                      ? `${doc.email_from || 'Unknown sender'} • ${new Date(doc.email_date || doc.uploaded_at).toLocaleString()}`
                      : `${(doc.profiles?.first_name || '')} ${(doc.profiles?.last_name || '')} • ${new Date(doc.uploaded_at).toLocaleString()}`}
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        );
      })}

      <div className="pt-2">
        <Link to={`/matters/${matterId}/documents`}>
          <Button variant="secondary" className="w-full">Open Documents</Button>
        </Link>
      </div>
    </div>
  );
};
