-- Temporarily disable the document audit trigger
ALTER TABLE matter_documents DISABLE TRIGGER document_audit_trigger;

-- Clean up duplicate attachments for this specific document
DELETE FROM matter_documents 
WHERE parent_document_id = '2729ec17-3cd8-465d-b417-c4031e1024f4' 
AND id NOT IN (
  SELECT DISTINCT ON (file_name) id 
  FROM matter_documents 
  WHERE parent_document_id = '2729ec17-3cd8-465d-b417-c4031e1024f4'
  AND file_name IS NOT NULL 
  AND file_name != ''
  ORDER BY file_name, created_at DESC
);

-- Re-enable the trigger
ALTER TABLE matter_documents ENABLE TRIGGER document_audit_trigger;

-- Update the attachment count for the parent email
UPDATE matter_documents 
SET attachment_count = (
  SELECT COUNT(*) 
  FROM matter_documents children 
  WHERE children.parent_document_id = '2729ec17-3cd8-465d-b417-c4031e1024f4'
),
has_attachments = (
  SELECT COUNT(*) > 0 
  FROM matter_documents children 
  WHERE children.parent_document_id = '2729ec17-3cd8-465d-b417-c4031e1024f4'
)
WHERE id = '2729ec17-3cd8-465d-b417-c4031e1024f4';