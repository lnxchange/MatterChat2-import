-- Harden admin_flagged_duplicates access and add admin-only RPC

-- 1) Ensure the view runs with invoker security and is not directly selectable by clients
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'v' AND n.nspname = 'public' AND c.relname = 'admin_flagged_duplicates'
  ) THEN
    -- Use invoker security so the view respects the caller's privileges
    EXECUTE 'ALTER VIEW public.admin_flagged_duplicates SET (security_invoker = true)';
    -- Remove all broad access so only owner/service_role can read it directly
    EXECUTE 'REVOKE ALL ON TABLE public.admin_flagged_duplicates FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- 2) Create an admin-gated RPC to expose the data safely
-- This function checks the application role via has_role(auth.uid(), 'admin')
-- and returns rows from the view only for admins.
CREATE OR REPLACE FUNCTION public.get_admin_flagged_duplicates()
RETURNS SETOF public.admin_flagged_duplicates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT * FROM public.admin_flagged_duplicates;
END;
$$;

-- Restrict function execution and explicitly grant to authenticated users; the body enforces admin.
REVOKE ALL ON FUNCTION public.get_admin_flagged_duplicates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_flagged_duplicates() TO authenticated;