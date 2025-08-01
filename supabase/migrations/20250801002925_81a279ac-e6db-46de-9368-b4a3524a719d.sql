-- Phase 1: Database Schema Enhancement for Email Document Management

-- Extend matter_documents table with email metadata and parsing fields
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS email_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS email_from TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS email_to TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS email_subject TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS has_attachments BOOLEAN DEFAULT false;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS attachment_count INTEGER DEFAULT 0;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS original_message_id TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS modified_by_profile_id UUID;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS file_mime_type TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS parent_document_id UUID;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS parsing_status TEXT DEFAULT 'pending';
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS parsing_error_details TEXT;
ALTER TABLE public.matter_documents ADD COLUMN IF NOT EXISTS requires_manual_review BOOLEAN DEFAULT false;

-- Create message_attachments table for linking messages to matter documents
CREATE TABLE IF NOT EXISTS public.message_attachments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL,
  matter_document_id UUID NOT NULL,
  original_filename TEXT NOT NULL,
  saved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  saved_by_profile_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create document_parsing_logs table for audit trail
CREATE TABLE IF NOT EXISTS public.document_parsing_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL,
  parsing_attempt_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  parsing_status TEXT NOT NULL,
  error_details TEXT,
  metadata_extracted JSONB,
  processing_time_ms INTEGER,
  file_size_bytes BIGINT,
  performed_by_profile_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_parsing_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies for message_attachments
CREATE POLICY "Users can create message attachments for their matters" 
ON public.message_attachments 
FOR INSERT 
WITH CHECK (
  matter_document_id IN (
    SELECT md.id 
    FROM matter_documents md 
    JOIN matters m ON md.matter_id = m.id 
    WHERE m.poster_profile_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM matter_participants mp 
      JOIN profiles p ON mp.lawyer_profile_id = p.id 
      WHERE mp.matter_id = m.id AND p.user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can view message attachments for their matters" 
ON public.message_attachments 
FOR SELECT 
USING (
  matter_document_id IN (
    SELECT md.id 
    FROM matter_documents md 
    JOIN matters m ON md.matter_id = m.id 
    WHERE m.poster_profile_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM matter_participants mp 
      JOIN profiles p ON mp.lawyer_profile_id = p.id 
      WHERE mp.matter_id = m.id AND p.user_id = auth.uid()
    )
  )
);

-- RLS policies for document_parsing_logs
CREATE POLICY "Users can create parsing logs for their documents" 
ON public.document_parsing_logs 
FOR INSERT 
WITH CHECK (
  document_id IN (
    SELECT md.id 
    FROM matter_documents md 
    JOIN matters m ON md.matter_id = m.id 
    WHERE m.poster_profile_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM matter_participants mp 
      JOIN profiles p ON mp.lawyer_profile_id = p.id 
      WHERE mp.matter_id = m.id AND p.user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can view parsing logs for their documents" 
ON public.document_parsing_logs 
FOR SELECT 
USING (
  document_id IN (
    SELECT md.id 
    FROM matter_documents md 
    JOIN matters m ON md.matter_id = m.id 
    WHERE m.poster_profile_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM matter_participants mp 
      JOIN profiles p ON mp.lawyer_profile_id = p.id 
      WHERE mp.matter_id = m.id AND p.user_id = auth.uid()
    )
  )
);

-- Add foreign key constraints
ALTER TABLE public.matter_documents 
ADD CONSTRAINT fk_matter_documents_parent 
FOREIGN KEY (parent_document_id) REFERENCES public.matter_documents(id);

ALTER TABLE public.matter_documents 
ADD CONSTRAINT fk_matter_documents_modified_by 
FOREIGN KEY (modified_by_profile_id) REFERENCES public.profiles(id);

ALTER TABLE public.message_attachments 
ADD CONSTRAINT fk_message_attachments_message 
FOREIGN KEY (message_id) REFERENCES public.messages(id);

ALTER TABLE public.message_attachments 
ADD CONSTRAINT fk_message_attachments_document 
FOREIGN KEY (matter_document_id) REFERENCES public.matter_documents(id);

ALTER TABLE public.message_attachments 
ADD CONSTRAINT fk_message_attachments_saved_by 
FOREIGN KEY (saved_by_profile_id) REFERENCES public.profiles(id);

ALTER TABLE public.document_parsing_logs 
ADD CONSTRAINT fk_document_parsing_logs_document 
FOREIGN KEY (document_id) REFERENCES public.matter_documents(id);

ALTER TABLE public.document_parsing_logs 
ADD CONSTRAINT fk_document_parsing_logs_performed_by 
FOREIGN KEY (performed_by_profile_id) REFERENCES public.profiles(id);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_matter_documents_parsing_status ON public.matter_documents(parsing_status);
CREATE INDEX IF NOT EXISTS idx_matter_documents_email_date ON public.matter_documents(email_date);
CREATE INDEX IF NOT EXISTS idx_matter_documents_original_message_id ON public.matter_documents(original_message_id);
CREATE INDEX IF NOT EXISTS idx_matter_documents_parent_document_id ON public.matter_documents(parent_document_id);
CREATE INDEX IF NOT EXISTS idx_message_attachments_message_id ON public.message_attachments(message_id);
CREATE INDEX IF NOT EXISTS idx_document_parsing_logs_document_id ON public.document_parsing_logs(document_id);

-- Add trigger for updated_at on message_attachments
CREATE TRIGGER update_message_attachments_updated_at
  BEFORE UPDATE ON public.message_attachments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add trigger for document audit when parsing status changes
CREATE OR REPLACE FUNCTION public.log_document_parsing_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.parsing_status IS DISTINCT FROM NEW.parsing_status THEN
    INSERT INTO public.document_parsing_logs (
      document_id,
      parsing_status,
      error_details,
      performed_by_profile_id
    ) VALUES (
      NEW.id,
      NEW.parsing_status,
      NEW.parsing_error_details,
      NEW.modified_by_profile_id
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;