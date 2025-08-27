-- Security hardening migration: add missing RLS policies and fix function search_path

-- 1) RLS policies for tables with RLS enabled but no policies

-- negotiation_changes: visible to involved responder or job poster; staff gets access
CREATE POLICY "View negotiation changes for involved users"
ON public.negotiation_changes
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.job_responses r
    WHERE (r.id = negotiation_changes.from_response_id OR r.id = negotiation_changes.to_response_id)
      AND (
        auth.uid() = r.lawyer_id OR
        auth.uid() IN (
          SELECT j.posted_by FROM public.jobs j WHERE j.id = r.job_id
        )
      )
  )
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

-- payment_milestones: participants can view; poster/admin can manage
CREATE POLICY "View payment_milestones for matter participants"
ON public.payment_milestones
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = payment_milestones.matter_id
      AND (
        j.posted_by = auth.uid() OR
        auth.uid() = m.instructing_lawyer_id OR
        auth.uid() = m.responding_lawyer_id OR
        EXISTS (
          SELECT 1 FROM public.matter_participants mp
          WHERE mp.matter_id = m.id AND mp.lawyer_profile_id = auth.uid()
        )
      )
  )
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

CREATE POLICY "Manage payment_milestones by poster and staff"
ON public.payment_milestones
FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = payment_milestones.matter_id AND j.posted_by = auth.uid()
  )
  OR has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = payment_milestones.matter_id AND j.posted_by = auth.uid()
  )
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- sharepoint_* tables: restrict to admins (and moderators where appropriate)
CREATE POLICY "Admins manage sharepoint_credentials"
ON public.sharepoint_credentials
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage sharepoint_sites"
ON public.sharepoint_sites
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins or moderators can view sharepoint_sync_logs"
ON public.sharepoint_sync_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Admins manage sharepoint_sync_logs"
ON public.sharepoint_sync_logs
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage sharepoint_webhooks"
ON public.sharepoint_webhooks
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- time_entries: participants can view, lawyers can create/update own until approved; admins full
CREATE POLICY "Users can view time entries for accessible matters"
ON public.time_entries
FOR SELECT
USING (
  time_entries.lawyer_id = auth.uid() OR
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = time_entries.matter_id AND (
      j.posted_by = auth.uid() OR
      auth.uid() = m.instructing_lawyer_id OR
      auth.uid() = m.responding_lawyer_id OR
      EXISTS (
        SELECT 1 FROM public.matter_participants mp
        WHERE mp.matter_id = m.id AND mp.lawyer_profile_id = auth.uid()
      )
    )
  )
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

CREATE POLICY "Lawyers can create their own time entries"
ON public.time_entries
FOR INSERT
WITH CHECK (
  time_entries.lawyer_id = auth.uid() AND
  EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = time_entries.matter_id AND (
      j.posted_by = auth.uid() OR
      auth.uid() = m.instructing_lawyer_id OR
      auth.uid() = m.responding_lawyer_id OR
      EXISTS (
        SELECT 1 FROM public.matter_participants mp
        WHERE mp.matter_id = m.id AND mp.lawyer_profile_id = auth.uid()
      )
    )
  )
);

CREATE POLICY "Lawyers can update their own unapproved time entries"
ON public.time_entries
FOR UPDATE
USING (
  time_entries.lawyer_id = auth.uid() AND COALESCE(time_entries.approved, false) = false
)
WITH CHECK (
  time_entries.lawyer_id = auth.uid() AND COALESCE(time_entries.approved, false) = false
);

CREATE POLICY "Admins can manage all time entries"
ON public.time_entries
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- 2) Fix function search_path warnings
ALTER FUNCTION public.extract_legal_entities(text)
  SET search_path = 'public';

ALTER FUNCTION public.update_document_entities(uuid, text)
  SET search_path = 'public';

ALTER FUNCTION public.update_indexed_documents_updated_at()
  SET search_path = 'public';

ALTER FUNCTION public.search_documents_by_embedding(vector, double precision, integer)
  SET search_path = 'public';

ALTER FUNCTION public.hybrid_document_search(text, vector, uuid, double precision, double precision, double precision, integer)
  SET search_path = 'public';