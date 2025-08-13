import React from "react";
import { EmailDocumentListItem } from "@/types/domains/email.types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

interface DocumentPreviewProps {
  email?: EmailDocumentListItem | null;
  isFullscreen?: boolean;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({ email, isFullscreen }) => {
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

          <div className="text-sm text-muted-foreground">
            Email body preview coming soon.
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
