export type DocumentCategory = 'correspondence' | 'drafts';

export type ParsingStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | string;

export interface MatterDocument {
  id: string;
  file_name: string;
  file_url: string;
  folder_path: string | null;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_at: string;
  document_category: DocumentCategory | null;
  // Email metadata fields
  email_date?: string | null;
  email_from?: string | null;
  email_to?: string | null;
  email_cc?: string | null;
  email_bcc?: string | null;
  email_subject?: string | null;
  has_attachments?: boolean | null;
  attachment_count?: number | null;
  original_message_id?: string | null;
  parsing_status?: ParsingStatus | null;
  requires_manual_review?: boolean | null;
  file_mime_type?: string | null;
  parent_document_id?: string | null;
  profiles: {
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
  };
}

export interface DocumentCategoryConfig {
  key: DocumentCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  emptyStateMessage: string;
  iconColor: string;
}