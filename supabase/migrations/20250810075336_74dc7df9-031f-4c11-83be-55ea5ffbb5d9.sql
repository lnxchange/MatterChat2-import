-- Harden trigger helper functions with explicit search_path
CREATE OR REPLACE FUNCTION public.set_timesheet_status_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'submitted' AND COALESCE(OLD.status, '') <> 'submitted' AND NEW.submitted_at IS NULL THEN
      NEW.submitted_at := now();
    END IF;
    IF NEW.status = 'approved' AND COALESCE(OLD.status, '') <> 'approved' AND NEW.approved_at IS NULL THEN
      NEW.approved_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;$$;

CREATE OR REPLACE FUNCTION public.set_matter_milestone_status_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'completed' AND COALESCE(OLD.status, '') <> 'completed' AND NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    END IF;
    IF NEW.status = 'approved' AND COALESCE(OLD.status, '') <> 'approved' AND NEW.approved_at IS NULL THEN
      NEW.approved_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;$$;