import React, { useMemo, useState } from "react";
import { EmailColumnConfig, EmailDocumentListItem } from "@/types/domains/email.types";
import { EmailListRow } from "./EmailListRow";

export interface EmailDocumentListProps {
  emails: EmailDocumentListItem[];
  selectedEmailId: string | null;
  onEmailSelect: (emailId: string) => void;
  columnConfig: EmailColumnConfig;
  onOpenOriginal: (emailId: string) => void;
  onDownload: (emailId: string) => void;
  onDelete: (emailId: string) => void;
  onReparse: (emailId: string) => void;
  parsingDocuments?: Set<string>;
}

export const EmailDocumentList: React.FC<EmailDocumentListProps> = ({
  emails,
  selectedEmailId,
  onEmailSelect,
  columnConfig,
  onOpenOriginal,
  onDownload,
  onDelete,
  onReparse,
  parsingDocuments = new Set(),
}) => {
  const [showFullRecipients, setShowFullRecipients] = useState(false);

  const cols = useMemo<EmailColumnConfig>(() => columnConfig, [columnConfig]);

  return (
    <div className="w-full h-full overflow-auto">
      <table className="w-full table-fixed border-collapse">
        <thead className="sticky top-0 bg-background z-10">
          <tr className="border-b border-border">
            {cols.columns.map((c) => (
              <th
                key={c.key}
                style={{ width: c.width }}
                className="px-2 py-2 text-left text-xs font-medium text-muted-foreground"
              >
                {c.key === 'type' ? '' : c.key.charAt(0).toUpperCase() + c.key.slice(1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {emails.map((email) => (
            <EmailListRow
              key={email.id}
              email={email}
              isSelected={selectedEmailId === email.id}
              onSelect={onEmailSelect}
              showFullRecipients={showFullRecipients}
              onToggleRecipients={() => setShowFullRecipients((v) => !v)}
              columnConfig={cols}
              onOpenOriginal={onOpenOriginal}
              onDownload={onDownload}
              onDelete={onDelete}
              onReparse={onReparse}
            />
          ))}
          {emails.length === 0 && (
            <tr>
              <td colSpan={cols.columns.length} className="px-4 py-8 text-center text-muted-foreground">
                No emails to display.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
