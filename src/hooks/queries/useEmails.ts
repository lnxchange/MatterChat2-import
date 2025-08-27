import { useMemo } from "react";
import { useMatterDocuments } from "@/hooks/queries/useMatters";
import { EmailDocumentListItem, EmailRecipient } from "@/types/domains/email.types";
import { MatterDocument } from "@/types/domains/document.types";

function parseRecipients(raw?: string | null): EmailRecipient[] {
  if (!raw) return [];
  return raw
    .split(/,|;/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      // Formats to handle: "Name <email@domain>", "email@domain", "Name"
      const match = entry.match(/^(.*)<([^>]+)>$/);
      if (match) {
        return { name: match[1].trim().replace(/^"|"$/g, ''), email: match[2].trim() };
      }
      if (entry.includes("@")) return { name: entry, email: entry };
      return { name: entry, email: "" };
    });
}

function isEmailDoc(doc: MatterDocument): boolean {
  const type = (doc.file_mime_type || doc.file_type || "").toLowerCase();
  const name = (doc.file_name || "").toLowerCase();
  return (
    type.includes("message/rfc822") ||
    name.endsWith(".eml") ||
    name.endsWith(".msg") ||
    (doc.document_category === "correspondence" && !!doc.email_subject)
  );
}

function toListItem(doc: MatterDocument): EmailDocumentListItem {
  const to = parseRecipients(doc.email_to);
  const cc: EmailRecipient[] = parseRecipients(doc.email_cc || undefined);
  const bcc: EmailRecipient[] = parseRecipients(doc.email_bcc || undefined);

  const sender = parseRecipients(doc.email_from || undefined)[0] || { name: "", email: "" };
  const emailSize = typeof doc.file_size === "number" ? doc.file_size : 0;
  const sent = doc.email_date ? new Date(doc.email_date) : new Date(doc.uploaded_at);

  return {
    id: doc.id,
    emailSubject: doc.email_subject || doc.file_name,
    senderName: sender.name || sender.email,
    senderEmail: sender.email,
    recipientNames: to.map((r) => r.name || r.email).filter(Boolean),
    recipientEmails: to.map((r) => r.email).filter(Boolean),
    ccRecipientNames: cc.map((r) => r.name || r.email).filter(Boolean),
    ccRecipientEmails: cc.map((r) => r.email).filter(Boolean),
    bccRecipientNames: bcc.map((r) => r.name || r.email).filter(Boolean),
    bccRecipientEmails: bcc.map((r) => r.email).filter(Boolean),
    sentDate: sent,
    receivedDate: undefined,
    attachmentCount: doc.attachment_count ?? 0,
    emailSize,
    privilegeIndicators: {
      attorneyClientPrivilege: false,
      workProductPrivilege: false,
      settlementPrivilege: false,
    },
    isPartOfThread: !!doc.original_message_id,
    threadId: doc.original_message_id || undefined,
    threadPosition: undefined,
    matterReference: undefined,
    clientName: undefined,
    hasLegalContent: true,
  };
}

export function useMatterEmails(matterId?: string) {
  const { data, isLoading, isError } = useMatterDocuments(matterId, "correspondence");

  const emails = useMemo(() => {
    const docs = (data || []).filter(isEmailDoc);
    return docs.map(toListItem);
  }, [data]);

  return { emails, isLoading, isError };
}

export function useEmailAttachments(matterId: string | undefined, emailDocumentId: string | null | undefined) {
  const { data } = useMatterDocuments(matterId, "correspondence");
  const attachments = useMemo(() => {
    if (!emailDocumentId) return [] as MatterDocument[];
    return (data || []).filter((d) => d.parent_document_id === emailDocumentId);
  }, [data, emailDocumentId]);
  return { attachments };
}

export function normalizeSubject(subject: string): string {
  return subject
    .replace(/^(re\s*:\s*)+/i, "")
    .replace(/^(fw|fwd)\s*:\s*/i, "")
    .trim();
}

