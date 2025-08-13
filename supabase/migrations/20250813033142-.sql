-- Temporarily disable triggers on matters to avoid failing dependencies during backfill
ALTER TABLE public.matters DISABLE TRIGGER ALL;

-- Backfill: convert any stored profile IDs to user IDs
UPDATE public.matters m
SET instructing_lawyer_id = p.user_id
FROM public.profiles p
WHERE m.instructing_lawyer_id = p.id;

UPDATE public.matters m
SET responding_lawyer_id = p.user_id
FROM public.profiles p
WHERE m.responding_lawyer_id = p.id;

-- Re-enable triggers
ALTER TABLE public.matters ENABLE TRIGGER ALL;

-- Create normalization trigger for future writes
CREATE OR REPLACE FUNCTION public.ensure_matter_user_ids()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF NEW.instructing_lawyer_id IS NOT NULL THEN
    SELECT p.user_id INTO v_user_id FROM public.profiles p WHERE p.id = NEW.instructing_lawyer_id;
    IF v_user_id IS NOT NULL THEN
      NEW.instructing_lawyer_id := v_user_id;
    END IF;
  END IF;

  IF NEW.responding_lawyer_id IS NOT NULL THEN
    SELECT p.user_id INTO v_user_id FROM public.profiles p WHERE p.id = NEW.responding_lawyer_id;
    IF v_user_id IS NOT NULL THEN
      NEW.responding_lawyer_id := v_user_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_matter_user_ids ON public.matters;
CREATE TRIGGER trg_matter_user_ids
BEFORE INSERT OR UPDATE ON public.matters
FOR EACH ROW
EXECUTE FUNCTION public.ensure_matter_user_ids();