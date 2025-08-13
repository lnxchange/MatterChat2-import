-- Enable RLS on matter_documents and add secure policies for participants/poster

-- Enable RLS (safe if already enabled)
ALTER TABLE public.matter_documents ENABLE ROW LEVEL SECURITY;

-- Helper: get current profile id inline via subselects, avoid creating a function

-- Policy: view documents for matters where the user is poster or participant
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'matter_documents' AND policyname = 'Users can view documents for their matters'
  ) THEN
    CREATE POLICY "Users can view documents for their matters"
    ON public.matter_documents
    FOR SELECT
    TO authenticated
    USING (
      EXISTS (
        SELECT 1
        FROM public.matters m
        LEFT JOIN public.matter_participants mp ON mp.matter_id = m.id
        JOIN public.profiles p ON p.user_id = auth.uid()
        WHERE m.id = matter_id
          AND (
            m.poster_profile_id = p.id
            OR mp.lawyer_profile_id = p.id
          )
      )
    );
  END IF;
END$$;

-- Policy: insert documents only if uploading as yourself and linked to a matter you belong to
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'matter_documents' AND policyname = 'Users can insert documents into their matters'
  ) THEN
    CREATE POLICY "Users can insert documents into their matters"
    ON public.matter_documents
    FOR INSERT
    TO authenticated
    WITH CHECK (
      -- must be uploading as own profile
      uploaded_by_profile_id = (
        SELECT id FROM public.profiles WHERE user_id = auth.uid()
      )
      AND
      -- and the target matter must be one the user belongs to (poster or participant)
      EXISTS (
        SELECT 1
        FROM public.matters m
        LEFT JOIN public.matter_participants mp ON mp.matter_id = m.id
        JOIN public.profiles p ON p.user_id = auth.uid()
        WHERE m.id = matter_id
          AND (
            m.poster_profile_id = p.id
            OR mp.lawyer_profile_id = p.id
          )
      )
    );
  END IF;
END$$;
