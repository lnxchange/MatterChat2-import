-- 1) Schema updates
-- Add job_scope to jobs
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS job_scope TEXT;

-- 2) Buckets: ensure job-documents and matter-documents exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('job-documents', 'job-documents', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('matter-documents', 'matter-documents', false)
ON CONFLICT (id) DO NOTHING;

-- 3) Job documents table to hold uploads prior to matter creation
CREATE TABLE IF NOT EXISTS public.job_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  folder_path TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  uploaded_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  description TEXT,
  migrated_to_matter_id UUID REFERENCES public.matters(id) ON DELETE SET NULL,
  migrated_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.job_documents ENABLE ROW LEVEL SECURITY;

-- Policies: job poster can manage their own job documents
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'job_documents' AND policyname = 'Poster can do everything on job_documents' 
  ) THEN
    CREATE POLICY "Poster can do everything on job_documents"
    ON public.job_documents
    FOR ALL
    USING (
      EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id = job_id AND j.posted_by = auth.uid()
      )
    )
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id = job_id AND j.posted_by = auth.uid()
      )
    );
  END IF;
END $$;

-- 4) Storage policies for job-documents bucket
-- Allow poster to read/write/delete objects under jobs/{jobId}/** where they are the poster
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Job poster can read job-documents' 
  ) THEN
    CREATE POLICY "Job poster can read job-documents"
    ON storage.objects
    FOR SELECT
    USING (
      bucket_id = 'job-documents'
      AND EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id::text = (storage.foldername(name))[2]
          AND j.posted_by = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Job poster can write job-documents' 
  ) THEN
    CREATE POLICY "Job poster can write job-documents"
    ON storage.objects
    FOR INSERT
    WITH CHECK (
      bucket_id = 'job-documents'
      AND EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id::text = (storage.foldername(name))[2]
          AND j.posted_by = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Job poster can update job-documents' 
  ) THEN
    CREATE POLICY "Job poster can update job-documents"
    ON storage.objects
    FOR UPDATE
    USING (
      bucket_id = 'job-documents'
      AND EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id::text = (storage.foldername(name))[2]
          AND j.posted_by = auth.uid()
      )
    )
    WITH CHECK (
      bucket_id = 'job-documents'
      AND EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id::text = (storage.foldername(name))[2]
          AND j.posted_by = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Job poster can delete job-documents' 
  ) THEN
    CREATE POLICY "Job poster can delete job-documents"
    ON storage.objects
    FOR DELETE
    USING (
      bucket_id = 'job-documents'
      AND EXISTS (
        SELECT 1 FROM public.jobs j 
        WHERE j.id::text = (storage.foldername(name))[2]
          AND j.posted_by = auth.uid()
      )
    );
  END IF;
END $$;

-- 5) Data backfill: hourly jobs missing hourly_rate => open_to_offer
UPDATE public.jobs
SET payment_type = 'open_to_offer'
WHERE payment_type = 'hourly' AND (hourly_rate IS NULL OR hourly_rate = 0);

-- Ensure distribution_method populated for older records
UPDATE public.jobs
SET distribution_method = COALESCE(distribution_method, 'jobs_board');
