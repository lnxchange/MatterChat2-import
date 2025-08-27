-- Add CC and BCC email fields to matter_documents for complete recipient capture
ALTER TABLE public.matter_documents
  ADD COLUMN IF NOT EXISTS email_cc text,
  ADD COLUMN IF NOT EXISTS email_bcc text;

-- Optional: backfill nulls to empty strings is not necessary; keep NULL to indicate unknown
