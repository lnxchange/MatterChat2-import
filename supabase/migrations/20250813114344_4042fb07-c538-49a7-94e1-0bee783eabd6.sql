-- Simple cleanup without disabling triggers
-- Just remove the most obvious duplicates

-- Update attachment counts for email documents first
UPDATE matter_documents 
SET attachment_count = COALESCE((
  SELECT COUNT(*) 
  FROM matter_documents children 
  WHERE children.parent_document_id = matter_documents.id
), 0),
has_attachments = COALESCE((
  SELECT COUNT(*) > 0
  FROM matter_documents children 
  WHERE children.parent_document_id = matter_documents.id
), false)
WHERE file_mime_type = 'message/rfc822' OR file_type = 'message/rfc822';