import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface EmailListToolbarProps {
  query: string;
  onQueryChange: (v: string) => void;
  hasAttachments: boolean;
  onHasAttachmentsChange: (v: boolean) => void;
  groupThreads: boolean;
  onGroupThreadsChange: (v: boolean) => void;
}

export const EmailListToolbar: React.FC<EmailListToolbarProps> = ({
  query,
  onQueryChange,
  hasAttachments,
  onHasAttachmentsChange,
  groupThreads,
  onGroupThreadsChange,
}) => {
  return (
    <div className="flex items-center gap-4 p-2 border-b border-border bg-card">
      <div className="flex-1">
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search subject, sender, recipients"
          aria-label="Search emails"
        />
      </div>
      <div className="flex items-center gap-2">
        <Switch id="has-attachments" checked={hasAttachments} onCheckedChange={onHasAttachmentsChange} />
        <Label htmlFor="has-attachments">Has attachments</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="group-threads" checked={groupThreads} onCheckedChange={onGroupThreadsChange} />
        <Label htmlFor="group-threads">Group threads</Label>
      </div>
    </div>
  );
};
