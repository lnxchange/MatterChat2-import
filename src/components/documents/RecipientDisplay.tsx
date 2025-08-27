import React from "react";
import { EmailRecipient } from "@/types/domains/email.types";
import { cn } from "@/lib/utils";

interface RecipientDisplayProps {
  recipients: EmailRecipient[];
  ccRecipients?: EmailRecipient[];
  bccRecipients?: EmailRecipient[];
  maxVisible?: number; // Default 2
  showExpanded?: boolean;
  confidentialityLevel?: string;
}

export const RecipientDisplay: React.FC<RecipientDisplayProps> = ({
  recipients,
  ccRecipients = [],
  bccRecipients = [],
  maxVisible = 2,
  showExpanded = false,
}) => {
  const visible = recipients.slice(0, maxVisible);
  const remaining = Math.max(0, recipients.length - visible.length);

  if (showExpanded) {
    return (
      <div className="text-sm text-muted-foreground">
        <span className="text-foreground">{recipients.map(r => r.name || r.email).filter(Boolean).join(", ")}</span>
        {ccRecipients.length > 0 && (
          <>
            {" "}|{" "}
            <span className="text-foreground">CC:</span>{" "}
            {ccRecipients.map(r => r.name || r.email).filter(Boolean).join(", ")}
          </>
        )}
        {bccRecipients.length > 0 && (
          <>
            {" "}|{" "}
            <span className="text-foreground">BCC:</span>{" "}
            {bccRecipients.length}
          </>
        )}
      </div>
    );
  }

  return (
    <div className={cn("truncate text-sm text-muted-foreground")}
      title={recipients.map(r => r.name || r.email).filter(Boolean).join(", ")}
    >
      {visible.map((r, i) => (
        <span key={i} className="text-foreground">
          {(r.name || r.email) + (i < visible.length - 1 ? ", " : "")}
        </span>
      ))}
      {remaining > 0 && (
        <span className="ml-1">(+{remaining})</span>
      )}
      {ccRecipients.length > 0 && (
        <span className="ml-2 text-amber-600">
          CC: {ccRecipients.slice(0, 1).map(r => r.name || r.email).join("")}
          {ccRecipients.length > 1 && ` (+${ccRecipients.length - 1})`}
        </span>
      )}
      {bccRecipients.length > 0 && (
        <span className="ml-2 text-slate-500">
          BCC: {bccRecipients.length}
        </span>
      )}
    </div>
  );
};
