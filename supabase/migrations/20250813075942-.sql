-- Create table for email processing events with useful metrics and secure RLS
CREATE TABLE IF NOT EXISTS public.email_processing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.matter_documents(id) ON DELETE CASCADE,
  matter_id UUID NOT NULL REFERENCES public.matters(id) ON DELETE CASCADE,
  processed_by_profile_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL DEFAULT 'parse', -- e.g., parse | reparse
  success BOOLEAN NOT NULL DEFAULT false,
  error_code TEXT NULL,
  error_message TEXT NULL,
  attachment_count INTEGER NULL,
  recipient_count INTEGER NULL,
  cc_count INTEGER NULL,
  bcc_count INTEGER NULL,
  parsed_from TEXT NULL, -- eml | msg | unknown
  subject TEXT NULL,
  sender_email TEXT NULL,
  parsing_time_ms INTEGER NULL,
  ip_address INET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.email_processing_events ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_epe_matter_id ON public.email_processing_events(matter_id);
CREATE INDEX IF NOT EXISTS idx_epe_document_id ON public.email_processing_events(document_id);
CREATE INDEX IF NOT EXISTS idx_epe_created_at ON public.email_processing_events(created_at DESC);

-- Policies: allow the creator (by profile) to see their own rows
DROP POLICY IF EXISTS "Authors can insert their own events" ON public.email_processing_events;
CREATE POLICY "Authors can insert their own events"
ON public.email_processing_events
FOR INSERT
WITH CHECK (
  processed_by_profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  ) OR auth.role() = 'service_role'
);

DROP POLICY IF EXISTS "Authors can view their own events" ON public.email_processing_events;
CREATE POLICY "Authors can view their own events"
ON public.email_processing_events
FOR SELECT
USING (
  processed_by_profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
);

-- Additionally, allow participants in the matter to read events
DROP POLICY IF EXISTS "Matter participants can view events" ON public.email_processing_events;
CREATE POLICY "Matter participants can view events"
ON public.email_processing_events
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    JOIN public.profiles p ON p.user_id = auth.uid()
    LEFT JOIN public.matter_participants mp1 ON mp1.matter_id = m.id AND (mp1.profile_id = p.id OR mp1.lawyer_profile_id = p.id)
    WHERE m.id = email_processing_events.matter_id
      AND (
        j.posted_by = auth.uid() OR
        m.instructing_lawyer_id = auth.uid() OR
        m.responding_lawyer_id = auth.uid() OR
        mp1.id IS NOT NULL
      )
  )
);

-- Allow service role updates (handled implicitly), but restrict updates/deletes to service role only via no general policy
DROP POLICY IF EXISTS "Service role can modify events" ON public.email_processing_events;
CREATE POLICY "Service role can modify events"
ON public.email_processing_events
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');