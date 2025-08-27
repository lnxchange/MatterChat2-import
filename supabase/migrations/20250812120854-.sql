-- Tighten privileges on public.admin_flagged_duplicates view: remove anon/authenticated access
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind='v' AND n.nspname='public' AND c.relname='admin_flagged_duplicates'
  ) THEN
    EXECUTE 'REVOKE ALL ON TABLE public.admin_flagged_duplicates FROM PUBLIC, anon, authenticated';
  END IF;
END $$;