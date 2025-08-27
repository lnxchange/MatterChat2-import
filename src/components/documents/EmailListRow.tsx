import React from "react";
import { Paperclip, Shield, ShieldAlert, BadgeAlert } from "lucide-react";
import { EmailColumnConfig, EmailDocumentListItem } from "@/types/domains/email.types";
import { RecipientDisplay } from "./RecipientDisplay";
import { cn } from "@/lib/utils";
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";

export interface EmailListRowProps {
  email: EmailDocumentListItem;
  isSelected: boolean;
  onSelect: (emailId: string) => void;
  showFullRecipients: boolean;
  onToggleRecipients: () => void;
  columnConfig: EmailColumnConfig;
  onOpenOriginal: (emailId: string) => void;
  onDownload: (emailId: string) => void;
  onDelete: (emailId: string) => void;
  onReparse: (emailId: string) => void;
}

const ThreadPrefix: React.FC<{ depth?: number }> = ({ depth = 0 }) => {
  if (depth <= 0) return null;
  return (
    <span className="mr-1 text-muted-foreground" aria-hidden="true">
      {Array.from({ length: depth }).map((_, i) => (
        <span key={i}>·</span>
      ))}
    </span>
  );
};

export const EmailListRow: React.FC<EmailListRowProps> = ({
  email,
  isSelected,
  onSelect,
  showFullRecipients,
  onToggleRecipients,
  columnConfig,
  onOpenOriginal,
  onDownload,
  onDelete,
  onReparse,
}) => {
  const cols = columnConfig.columns;
  const dateStr = new Date(email.sentDate).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit'
  });
  const sizeStr = email.emailSize > 1024 * 1024
    ? `${(email.emailSize / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(email.emailSize / 1024))} KB`;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <tr
          className={cn(
            "border-b border-border hover:bg-accent/40 cursor-pointer",
            isSelected && "bg-accent/60"
          )}
          onClick={() => onSelect(email.id)}
          aria-selected={isSelected}
        >
          {cols.map((c) => {
            switch (c.key) {
              case 'type':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2">
                    <div className="flex items-center gap-2">
                      <BadgeAlert className="w-4 h-4 text-primary" aria-hidden="true" />
                      {email.privilegeIndicators.attorneyClientPrivilege && (
                        <Shield className="w-4 h-4 text-destructive" aria-label="Attorney-Client Privilege" />
                      )}
                      {email.privilegeIndicators.workProductPrivilege && (
                        <ShieldAlert className="w-4 h-4 text-muted-foreground" aria-label="Work Product" />
                      )}
                    </div>
                  </td>
                );
              case 'subject':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2">
                    <div className="break-words whitespace-pre-wrap font-medium text-foreground" title={email.emailSubject}>
                      <ThreadPrefix depth={email.threadPosition} />
                      {email.emailSubject}
                    </div>
                  </td>
                );
              case 'sender':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2">
                    <div className="truncate text-sm">
                      <span className="text-foreground">{email.senderName}</span>
                      {email.senderEmail && (
                        <span className="text-muted-foreground"> {` <${email.senderEmail}>`}</span>
                      )}
                    </div>
                  </td>
                );
              case 'recipients':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onToggleRecipients(); }}
                      className="text-left w-full"
                      aria-expanded={showFullRecipients}
                    >
                      <RecipientDisplay
                        recipients={email.recipientEmails.map((em, i) => ({ email: em, name: email.recipientNames[i] || em }))}
                        ccRecipients={(email.ccRecipientEmails || []).map((em, i) => ({ email: em, name: (email.ccRecipientNames || [])[i] || em }))}
                        bccRecipients={(email.bccRecipientEmails || []).map((em, i) => ({ email: em, name: (email.bccRecipientNames || [])[i] || em }))}
                        maxVisible={c.maxVisible || 2}
                        showExpanded={showFullRecipients}
                      />
                    </button>
                  </td>
                );
              case 'date':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2 text-sm text-muted-foreground">
                    {dateStr}
                  </td>
                );
              case 'attachments':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2 text-center">
                    <div className="inline-flex items-center gap-1 text-foreground">
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                      <span className="text-sm">{email.attachmentCount}</span>
                    </div>
                  </td>
                );
              case 'size':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2 text-right text-sm text-muted-foreground">
                    {sizeStr}
                  </td>
                );
              case 'matter':
                return (
                  <td key={c.key} style={{ width: c.width }} className="px-2 py-2 text-sm">
                    <span className="text-muted-foreground">{email.matterReference || '-'}</span>
                  </td>
                );
              default:
                return <td key={c.key} className="px-2 py-2" />;
            }
          })}
        </tr>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => onOpenOriginal(email.id)}>Open original</ContextMenuItem>
        <ContextMenuItem onSelect={() => onDownload(email.id)}>Download</ContextMenuItem>
        <ContextMenuItem onSelect={() => onReparse(email.id)}>Re-parse metadata</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => onDelete(email.id)} className="text-destructive">Delete</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};
