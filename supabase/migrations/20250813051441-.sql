-- Ensure matter-documents bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('matter-documents', 'matter-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Replace storage RLS policies for matter-documents to include poster, instructing/responding lawyers, and participants
DROP POLICY IF EXISTS "Matter participants can upload documents" ON storage.objects;
DROP POLICY IF EXISTS "Matter participants can view documents" ON storage.objects;
DROP POLICY IF EXISTS "Matter posters can view documents" ON storage.objects;
DROP POLICY IF EXISTS "Matter posters can upload documents" ON storage.objects;

-- Unified INSERT policy
CREATE POLICY "Matter authorized members can upload"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'matter-documents' AND (
    -- Poster via profile mapping
    EXISTS (
      SELECT 1
      FROM public.matters m
      JOIN public.profiles p ON m.poster_profile_id = p.id
      WHERE m.id::text = (storage.foldername(name))[1]
        AND p.user_id = auth.uid()
    )
    OR
    -- Instructing or responding lawyer by direct user_id on matters
    EXISTS (
      SELECT 1
      FROM public.matters m
      WHERE m.id::text = (storage.foldername(name))[1]
        AND auth.uid() IN (m.instructing_lawyer_id, m.responding_lawyer_id)
    )
    OR
    -- Additional participants table entries
    EXISTS (
      SELECT 1
      FROM public.matter_participants mp
      JOIN public.profiles p ON mp.lawyer_profile_id = p.id
      WHERE mp.matter_id::text = (storage.foldername(name))[1]
        AND p.user_id = auth.uid()
    )
  )
);

-- Unified SELECT policy
CREATE POLICY "Matter authorized members can view"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'matter-documents' AND (
    EXISTS (
      SELECT 1
      FROM public.matters m
      JOIN public.profiles p ON m.poster_profile_id = p.id
      WHERE m.id::text = (storage.foldername(name))[1]
        AND p.user_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1
      FROM public.matters m
      WHERE m.id::text = (storage.foldername(name))[1]
        AND auth.uid() IN (m.instructing_lawyer_id, m.responding_lawyer_id)
    )
    OR
    EXISTS (
      SELECT 1
      FROM public.matter_participants mp
      JOIN public.profiles p ON mp.lawyer_profile_id = p.id
      WHERE mp.matter_id::text = (storage.foldername(name))[1]
        AND p.user_id = auth.uid()
    )
  )
);