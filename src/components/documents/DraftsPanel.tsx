import React, { useMemo, useState } from "react";
import { useMatterDocuments } from "@/hooks/queries/useMatters";
import { MatterDocument } from "@/types/domains/document.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronRight, Download, Upload } from "lucide-react";
import { MatterQueries } from "@/lib/api/queries/matterQueries";
import { useToast } from "@/hooks/use-toast";
import { useDocumentDownload } from "@/hooks/useDocumentDownload";

interface DraftsPanelProps {
  matterId: string;
}

export const DraftsPanel: React.FC<DraftsPanelProps> = ({ matterId }) => {
  const { data: drafts = [], isLoading, refetch } = useMatterDocuments(matterId, 'drafts');
  const { toast } = useToast();
  const { downloadDocument } = useDocumentDownload();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [uploading, setUploading] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, MatterDocument[]>();
    drafts.forEach((d: any) => {
      const key = d.parent_document_id || d.id; // group by parent if present
      const arr = map.get(key) || [];
      arr.push(d as MatterDocument);
      map.set(key, arr);
    });
    // sort each group by uploaded_at desc
    map.forEach((arr, key) => {
      arr.sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime());
    });
    return Array.from(map.entries()).map(([key, items]) => ({ key, items }));
  }, [drafts]);

  const toggle = (key: string) => setOpenGroups((s) => ({ ...s, [key]: !s[key] }));

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      await MatterQueries.uploadMatterDocument(matterId, file, undefined, 'drafts');
      toast({ title: 'Draft uploaded', description: `${file.name} uploaded successfully` });
      await refetch();
    } catch (err) {
      console.error('Draft upload error', err);
      toast({ title: 'Upload failed', description: 'Please try again', variant: 'destructive' });
    } finally {
      setUploading(false);
      e.currentTarget.value = '';
    }
  };

  if (isLoading) {
    return <div className="py-6 text-center text-muted-foreground">Loading drafts…</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {groups.length} draft {groups.length === 1 ? 'series' : 'series'}
        </div>
        <div className="relative">
          <input
            type="file"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            onChange={handleUpload}
            disabled={uploading}
            aria-label="Upload new draft"
          />
          <Button size="sm" variant="outline" disabled={uploading}>
            <Upload className="w-4 h-4 mr-2" />{uploading ? 'Uploading…' : 'Upload draft'}
          </Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="py-10 text-center text-muted-foreground border rounded-md">No drafts yet.</div>
      ) : (
        <div className="space-y-3">
          {groups.map(({ key, items }) => {
            const latest = items[0];
            const isOpen = !!openGroups[key];
            return (
              <div key={key} className="border rounded-md">
                <button
                  type="button"
                  className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/50"
                  onClick={() => toggle(key)}
                  aria-expanded={isOpen}
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    <div className="text-sm font-medium">
                      {latest.file_name}
                    </div>
                    <Badge variant="outline" className="text-xs">{items.length} versions</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Latest: {new Date(latest.uploaded_at).toLocaleString()}
                  </div>
                </button>
                {isOpen && (
                  <div className="px-3 py-2 border-t space-y-2">
                    {items.map((v, idx) => (
                      <div key={v.id} className="flex items-center justify-between text-sm">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">v{items.length - idx} • {v.file_name}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(v.uploaded_at).toLocaleString()} • {(v.profiles?.first_name || '')} {(v.profiles?.last_name || '')} • {(v.file_size ? Math.round(v.file_size/1024) + ' KB' : '')}
                          </div>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => downloadDocument(v as any)} aria-label={`Download ${v.file_name}`}>
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
