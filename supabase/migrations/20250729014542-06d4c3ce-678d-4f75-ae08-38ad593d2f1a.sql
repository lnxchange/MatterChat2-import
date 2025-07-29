-- Add document category and folder path to matter_documents table
DO $$ 
BEGIN
    -- Create document category enum if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_category') THEN
        CREATE TYPE document_category AS ENUM ('correspondence', 'drafts');
    END IF;
END $$;

-- Add new columns to matter_documents table
ALTER TABLE public.matter_documents 
ADD COLUMN IF NOT EXISTS document_category document_category DEFAULT 'correspondence',
ADD COLUMN IF NOT EXISTS folder_path text;

-- Update existing documents to have proper folder paths and default category
UPDATE public.matter_documents 
SET 
    document_category = 'correspondence',
    folder_path = matter_id::text || '/correspondence/' || file_url
WHERE document_category IS NULL OR folder_path IS NULL;

-- Add index for efficient filtering by category
CREATE INDEX IF NOT EXISTS idx_matter_documents_category 
ON public.matter_documents(matter_id, document_category);

-- Update the file_url to be just the filename for consistency
UPDATE public.matter_documents 
SET file_url = SUBSTRING(file_url FROM '[^/]*$')
WHERE file_url LIKE '%/%';