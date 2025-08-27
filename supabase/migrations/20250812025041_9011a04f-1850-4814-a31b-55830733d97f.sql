-- Fix linter: ensure normalize_subject has a fixed search_path
BEGIN;
CREATE OR REPLACE FUNCTION public.normalize_subject(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE 
    WHEN p_text IS NULL THEN ''
    ELSE lower(regexp_replace(btrim(p_text), '\\s+', ' ', 'g'))
  END;
$$;
COMMIT;