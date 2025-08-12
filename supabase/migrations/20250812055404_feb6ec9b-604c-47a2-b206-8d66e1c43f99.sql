-- Tighten RLS for rate_limits and message_thread_audit

-- rate_limits: ensure per-user access only
ALTER TABLE IF EXISTS public.rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rate_limits_self_access_select" ON public.rate_limits;
DROP POLICY IF EXISTS "rate_limits_self_access_modify" ON public.rate_limits;

CREATE POLICY "rate_limits_self_access_select"
ON public.rate_limits
FOR SELECT
TO authenticated
USING (identifier = auth.uid()::text);

CREATE POLICY "rate_limits_self_access_modify"
ON public.rate_limits
FOR ALL
TO authenticated
USING (identifier = auth.uid()::text)
WITH CHECK (identifier = auth.uid()::text);

-- message_thread_audit: restrict inserts to participants; reads to admins/moderators only
ALTER TABLE IF EXISTS public.message_thread_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_insert_anyone" ON public.message_thread_audit;
DROP POLICY IF EXISTS "audit_select_all" ON public.message_thread_audit;
DROP POLICY IF EXISTS "audit_user_insert" ON public.message_thread_audit;
DROP POLICY IF EXISTS "audit_admin_view" ON public.message_thread_audit;

CREATE POLICY "audit_user_insert"
ON public.message_thread_audit
FOR INSERT
TO authenticated
WITH CHECK (
  performed_by_user_id = auth.uid() AND
  thread_id IN (
    SELECT id FROM public.message_threads 
    WHERE participant_1_id = auth.uid() OR participant_2_id = auth.uid()
  )
);

CREATE POLICY "audit_admin_view"
ON public.message_thread_audit
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role) OR 
  public.has_role(auth.uid(), 'moderator'::app_role)
);
