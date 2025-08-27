export interface EmailRecipient {
  name: string;
  email: string;
}

export interface PrivilegeIndicators {
  attorneyClientPrivilege: boolean;
  workProductPrivilege: boolean;
  settlementPrivilege: boolean;
}

export interface EmailMetadata {
  subject: string;
  fromName?: string | null;
  fromEmail?: string | null;
  to?: EmailRecipient[];
  cc?: EmailRecipient[];
  bcc?: EmailRecipient[];
  sentDate?: string | null; // ISO string
  receivedDate?: string | null; // ISO string
  sizeBytes?: number | null;
  attachmentCount?: number | null;
  privilege?: PrivilegeIndicators;
  threadId?: string | null;
  threadPosition?: number | null;
  matterReference?: string | null;
  clientName?: string | null;
  hasLegalContent?: boolean;
}

export interface EmailDocumentListItem {
  id: string;
  emailSubject: string;
  senderName: string;
  senderEmail: string;
  recipientNames: string[];
  recipientEmails: string[];
  ccRecipientNames?: string[];
  ccRecipientEmails?: string[];
  bccRecipientNames?: string[];
  bccRecipientEmails?: string[];
  sentDate: Date;
  receivedDate?: Date;
  attachmentCount: number;
  emailSize: number; // bytes
  privilegeIndicators: PrivilegeIndicators;
  isPartOfThread: boolean;
  threadId?: string;
  threadPosition?: number;
  matterReference?: string;
  clientName?: string;
  hasLegalContent: boolean;
}

export type EmailColumnKey =
  | 'type'
  | 'subject'
  | 'sender'
  | 'recipients'
  | 'date'
  | 'attachments'
  | 'size'
  | 'matter';

export interface EmailColumnConfig {
  columns: Array<{
    key: EmailColumnKey;
    width: string;
    content: string;
    sortable?: boolean;
    truncatable?: boolean;
    tooltip?: boolean;
    expandable?: boolean;
    maxVisible?: number;
    filterable?: boolean;
    centerAligned?: boolean;
    rightAligned?: boolean;
    format?: string;
  }>;
}
