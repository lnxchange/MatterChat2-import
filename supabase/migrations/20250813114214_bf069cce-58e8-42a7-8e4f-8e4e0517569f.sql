-- Clean up duplicate email documents and attachments
-- This will help resolve the current duplicate issue

-- First, let's identify and remove duplicate attachments (keep the most recent)
WITH duplicate_attachments AS (
  SELECT 
    id,
    parent_document_id,
    file_name,
    ROW_NUMBER() OVER (
      PARTITION BY parent_document_id, file_name 
      ORDER BY created_at DESC
    ) as rn
  FROM matter_documents 
  WHERE parent_document_id IS NOT NULL
),
attachments_to_delete AS (
  SELECT id FROM duplicate_attachments WHERE rn > 1
)
DELETE FROM matter_documents 
WHERE id IN (SELECT id FROM attachments_to_delete);

-- Clean up email documents that are duplicates (keep the most recent with best metadata)
WITH duplicate_emails AS (
  SELECT 
    id,
    matter_id,
    file_mime_type,
    email_subject,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY matter_id, COALESCE(email_subject, 'untitled'), file_mime_type
      ORDER BY 
        CASE WHEN email_subject IS NOT NULL AND email_subject != '' THEN 1 ELSE 2 END,
        created_at DESC
    ) as rn
  FROM matter_documents 
  WHERE file_mime_type = 'message/rfc822' OR file_type = 'message/rfc822'
),
emails_to_delete AS (
  SELECT id FROM duplicate_emails WHERE rn > 1
)
DELETE FROM matter_documents 
WHERE id IN (SELECT id FROM emails_to_delete);

-- Update attachment counts for remaining email documents
UPDATE matter_documents 
SET attachment_count = (
  SELECT COUNT(*) 
  FROM matter_documents children 
  WHERE children.parent_document_id = matter_documents.id
),
has_attachments = (
  SELECT COUNT(*) > 0
  FROM matter_documents children 
  WHERE children.parent_document_id = matter_documents.id
)
WHERE file_mime_type = 'message/rfc822' OR file_type = 'message/rfc822';