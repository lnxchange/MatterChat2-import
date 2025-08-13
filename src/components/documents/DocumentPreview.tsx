import React, { useMemo, useState } from "react";
import { EmailDocumentListItem } from "@/types/domains/email.types";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Paperclip, ArrowLeft } from "lucide-react";
import { useEmailAttachments } from "@/hooks/queries/useEmails";

export interface DocumentPreviewProps {
  email?: EmailDocumentListItem | null;
  isFullscreen?: boolean;
  matterId?: string;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({ email, isFullscreen, matterId }) => {
  const [stack, setStack] = useState<Array<{ id: string; name: string; mime?: string }>>([]);

  const activeId = stack.length > 0 ? stack[stack.length - 1].id : email?.id;
  const { attachments } = useEmailAttachments(matterId, activeId);

  const activeTitle = useMemo(() => {
    if (stack.length > 0) return `Attachment: ${stack[stack.length - 1].name}`;
    return email?.emailSubject || "";
  }, [stack, email]);

  if (!email) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        Select an email to preview
      </div>
    );
  }

  const dateStr = email.sentDate.toLocaleString();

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
          <h2 className="text-base font-semibold text-foreground truncate flex-1 text-center">{activeTitle}</h2>
          <div className="w-[84px]" />
        </div>

        {stack.length === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-muted-foreground">From</div>
              <div className="text-foreground">{email.senderName}{email.senderEmail ? ` <${email.senderEmail}>` : ""}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Sent</div>
              <div className="text-foreground">{dateStr}</div>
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

        {stack.length === 0 && (
          <>
            <Separator />
            <div className="text-sm text-muted-foreground">Email body preview coming soon.</div>
          </>
        )}
      </div>
    </div>
  );
};
