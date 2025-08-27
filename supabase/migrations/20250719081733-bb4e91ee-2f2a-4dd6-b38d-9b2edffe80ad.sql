-- Create storage bucket for matter documents
INSERT INTO storage.buckets (id, name, public) VALUES ('matter-documents', 'matter-documents', false);

-- Create storage policies for matter documents
CREATE POLICY "Matter participants can upload documents"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'matter-documents' AND
  auth.uid()::text IN (
    SELECT p.user_id::text
    FROM matter_participants mp
    JOIN profiles p ON mp.lawyer_profile_id = p.id
    WHERE mp.matter_id::text = (storage.foldername(name))[1]
  )
);

CREATE POLICY "Matter participants can view documents"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'matter-documents' AND
  auth.uid()::text IN (
    SELECT p.user_id::text
    FROM matter_participants mp
    JOIN profiles p ON mp.lawyer_profile_id = p.id
    WHERE mp.matter_id::text = (storage.foldername(name))[1]
  )
);

CREATE POLICY "Matter posters can view documents"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'matter-documents' AND
  auth.uid()::text IN (
    SELECT p.user_id::text
    FROM matters m
    JOIN profiles p ON m.poster_profile_id = p.id
    WHERE m.id::text = (storage.foldername(name))[1]
  )
);

CREATE POLICY "Matter posters can upload documents"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'matter-documents' AND
  auth.uid()::text IN (
    SELECT p.user_id::text
    FROM matters m
    JOIN profiles p ON m.poster_profile_id = p.id
    WHERE m.id::text = (storage.foldername(name))[1]
  )
);