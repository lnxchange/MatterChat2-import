-- 1) Backfill matters to use auth user IDs instead of profile IDs
-- Convert instructing_lawyer_id values that currently store profiles.id to profiles.user_id
UPDATE public.matters m
SET instructing_lawyer_id = p.user_id
FROM public.profiles p
WHERE m.instructing_lawyer_id = p.id;

-- Convert responding_lawyer_id values that currently store profiles.id to profiles.user_id
UPDATE public.matters m
SET responding_lawyer_id = p.user_id
FROM public.profiles p
WHERE m.responding_lawyer_id = p.id;

-- 2) Create a trigger to automatically normalize future inserts/updates to user IDs
CREATE OR REPLACE FUNCTION public.ensure_matter_user_ids()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Normalize instructing_lawyer_id
  IF NEW.instructing_lawyer_id IS NOT NULL THEN
    -- If it's a profile.id, rewrite to profile.user_id
    SELECT p.user_id INTO v_user_id FROM public.profiles p WHERE p.id = NEW.instructing_lawyer_id;
    IF v_user_id IS NOT NULL THEN
      NEW.instructing_lawyer_id := v_user_id;
    END IF;
  END IF;

  -- Normalize responding_lawyer_id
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