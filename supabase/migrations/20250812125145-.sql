-- Step 1: Harden view if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'v' AND n.nspname = 'public' AND c.relname = 'admin_flagged_duplicates'
  ) THEN
    -- Ensure invoker security so caller permissions apply
    EXECUTE 'ALTER VIEW public.admin_flagged_duplicates SET (security_invoker = true)';
    -- Remove broad access
    EXECUTE 'REVOKE ALL ON TABLE public.admin_flagged_duplicates FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- Step 2: Admin-gated RPC to expose the data safely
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

-- Step 3: Restrict execution and allow only authenticated; function body enforces admin
REVOKE ALL ON FUNCTION public.get_admin_flagged_duplicates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_flagged_duplicates() TO authenticated;