-- Fix security linter: set stable search_path for newly created functions
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.timesheet_entry_compute_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.amount := COALESCE(NEW.rate, 0) * COALESCE(NEW.hours, 0);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalc_timesheet_totals(p_timesheet_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_total_hours NUMERIC := 0;
  v_total_amount NUMERIC := 0;
BEGIN
  SELECT COALESCE(SUM(hours), 0), COALESCE(SUM(amount), 0)
    INTO v_total_hours, v_total_amount
  FROM public.timesheet_entries
  WHERE timesheet_id = p_timesheet_id;

  UPDATE public.timesheets
  SET total_hours = v_total_hours,
      total_amount = v_total_amount,
      updated_at = now()
  WHERE id = p_timesheet_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.timesheet_entries_after_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.recalc_timesheet_totals(COALESCE(NEW.timesheet_id, OLD.timesheet_id));
  RETURN COALESCE(NEW, OLD);
END;
$$;