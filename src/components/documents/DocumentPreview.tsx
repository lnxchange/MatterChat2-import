import React, { useMemo, useState } from "react";
import { EmailDocumentListItem } from "@/types/domains/email.types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | null>(null);
  const { attachments } = useEmailAttachments(matterId, email?.id);

  const selectedAttachment = useMemo(() => attachments.find(a => a.id === selectedAttachmentId) || null, [attachments, selectedAttachmentId]);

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
      <Card className="shadow-none border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground">
            {email.emailSubject}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedAttachment ? (
            <div className="space-y-3">
              <Button variant="ghost" size="sm" onClick={() => setSelectedAttachmentId(null)} className="inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to email
              </Button>
              <div className="text-sm">
                <div className="font-medium text-foreground">Attachment: {selectedAttachment.file_name}</div>
                <div className="text-muted-foreground">Type: {selectedAttachment.file_mime_type || selectedAttachment.file_type || 'Unknown'}</div>
              </div>
              <Separator />
              <div className="text-sm text-muted-foreground">Attachment preview coming soon.</div>
            </div>
          ) : (
            <>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">From: </span>
                  <span className="text-foreground">{email.senderName}</span>
                  {email.senderEmail && (
                    <span className="text-muted-foreground"> {` <${email.senderEmail}>`}</span>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground">To: </span>
                  <span className="text-foreground">{email.recipientNames.join(', ')}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Sent: </span>
                  <span className="text-foreground">{dateStr}</span>
                </div>
                <div className="flex items-center gap-2">
                  {email.privilegeIndicators.attorneyClientPrivilege && (
                    <Badge variant="destructive">Privileged</Badge>
                  )}
                  {email.privilegeIndicators.workProductPrivilege && (
                    <Badge variant="secondary">Work Product</Badge>
                  )}
                </div>
              </div>

              <Separator className="my-4" />

              <div className="space-y-2">
                <div className="font-medium text-foreground flex items-center gap-2"><Paperclip className="w-4 h-4" /> Attachments ({attachments.length})</div>
                {attachments.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No attachments.</div>
                ) : (
                  <ul className="space-y-1">
                    {attachments.map((att) => (
                      <li key={att.id}>
                        <Button variant="link" className="p-0 h-auto" onClick={() => setSelectedAttachmentId(att.id)} aria-label={`Open attachment ${att.file_name}`}>
                          {att.file_name}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Separator className="my-4" />

              <div className="text-sm text-muted-foreground">
                Email body preview coming soon.
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
