-- Enable required extension for scheduling
create extension if not exists pg_cron with schema extensions;

-- 1) Add columns to timesheets, matter_milestones (and milestones if present) safely
-- Helper: run ALTERs only if the table exists
-- timesheets
do $$
begin
  if exists (
    select 1 from information_schema.tables 
    where table_schema = 'public' and table_name = 'timesheets'
  ) then
    alter table public.timesheets 
      add column if not exists submitted_at timestamptz,
      add column if not exists approved_at timestamptz,
      add column if not exists client_payment_confirmed_at timestamptz,
      add column if not exists released_at timestamptz,
      add column if not exists release_trigger text,
      add column if not exists release_due_at timestamptz,
      add column if not exists contingent_deadline_at timestamptz;

    -- Helpful indexes
    create index if not exists idx_timesheets_release_status on public.timesheets (released_at, status);
    create index if not exists idx_timesheets_client_paid on public.timesheets (client_payment_confirmed_at);
  end if;
end $$;

-- matter_milestones
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'matter_milestones'
  ) THEN
    ALTER TABLE public.matter_milestones 
      ADD COLUMN IF NOT EXISTS completed_at timestamptz,
      ADD COLUMN IF NOT EXISTS approved_at timestamptz,
      ADD COLUMN IF NOT EXISTS client_payment_confirmed_at timestamptz,
      ADD COLUMN IF NOT EXISTS released_at timestamptz,
      ADD COLUMN IF NOT EXISTS release_trigger text,
      ADD COLUMN IF NOT EXISTS release_due_at timestamptz,
      ADD COLUMN IF NOT EXISTS contingent_deadline_at timestamptz;

    CREATE INDEX IF NOT EXISTS idx_matter_ms_release_status ON public.matter_milestones (released_at, status);
    CREATE INDEX IF NOT EXISTS idx_matter_ms_client_paid ON public.matter_milestones (client_payment_confirmed_at);
  END IF;
END $$;

-- milestones (optional legacy)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'milestones'
  ) THEN
    ALTER TABLE public.milestones 
      ADD COLUMN IF NOT EXISTS completed_at timestamptz,
      ADD COLUMN IF NOT EXISTS approved_at timestamptz,
      ADD COLUMN IF NOT EXISTS client_payment_confirmed_at timestamptz,
      ADD COLUMN IF NOT EXISTS released_at timestamptz,
      ADD COLUMN IF NOT EXISTS release_trigger text,
      ADD COLUMN IF NOT EXISTS release_due_at timestamptz,
      ADD COLUMN IF NOT EXISTS contingent_deadline_at timestamptz;

    CREATE INDEX IF NOT EXISTS idx_ms_release_status ON public.milestones (released_at, status);
    CREATE INDEX IF NOT EXISTS idx_ms_client_paid ON public.milestones (client_payment_confirmed_at);
  END IF;
END $$;

-- 2) Amend lawyer_payouts with timesheet_id if available
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'lawyer_payouts'
  ) THEN
    ALTER TABLE public.lawyer_payouts 
      ADD COLUMN IF NOT EXISTS timesheet_id uuid;

    -- Add FK only if timesheets table exists and constraint not already present
    IF EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'timesheets'
    ) THEN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints tc
        WHERE tc.table_schema = 'public' 
          AND tc.table_name = 'lawyer_payouts'
          AND tc.constraint_type = 'FOREIGN KEY'
          AND tc.constraint_name = 'lawyer_payouts_timesheet_id_fkey'
      ) THEN
        ALTER TABLE public.lawyer_payouts
          ADD CONSTRAINT lawyer_payouts_timesheet_id_fkey
          FOREIGN KEY (timesheet_id) REFERENCES public.timesheets(id)
          ON DELETE SET NULL;
      END IF;
    END IF;
  END IF;
END $$;

-- 3) Trigger functions to stamp status-driven timestamps
-- Timesheets: submitted_at, approved_at
CREATE OR REPLACE FUNCTION public.set_timesheet_status_timestamps()
RETURNS trigger
LANGUAGE plpgsql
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

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'timesheets'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = 'timesheets_status_timestamps'
    ) THEN
      CREATE TRIGGER timesheets_status_timestamps
      BEFORE UPDATE ON public.timesheets
      FOR EACH ROW
      EXECUTE FUNCTION public.set_timesheet_status_timestamps();
    END IF;
  END IF;
END $$;

-- Matter milestones: completed_at, approved_at
CREATE OR REPLACE FUNCTION public.set_matter_milestone_status_timestamps()
RETURNS trigger
LANGUAGE plpgsql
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

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'matter_milestones'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = 'matter_milestones_status_timestamps'
    ) THEN
      CREATE TRIGGER matter_milestones_status_timestamps
      BEFORE UPDATE ON public.matter_milestones
      FOR EACH ROW
      EXECUTE FUNCTION public.set_matter_milestone_status_timestamps();
    END IF;
  END IF;
END $$;

-- 4) Payout scheduler function (SECURITY DEFINER, no external calls)
CREATE OR REPLACE FUNCTION public.run_payout_scheduler()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_released_count integer := 0;
  v_days int;
  r RECORD;
  v_matter_id uuid;
  v_lawyer_id uuid;
  v_trigger text;
BEGIN
  -- Timesheets: contingent immediate or fallback by contingent_days; non-contingent by net terms
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='timesheets') THEN
    FOR r IN (
      SELECT ts.*, j.client_payment_contingent, j.contingent_release_days, j.invoice_payment_terms, j.id AS j_id
      FROM public.timesheets ts
      JOIN public.jobs j ON j.id = ts.job_id
      WHERE ts.released_at IS NULL
        AND (
          (j.client_payment_contingent IS TRUE AND (
             ts.client_payment_confirmed_at IS NOT NULL OR
             (ts.submitted_at IS NOT NULL AND now() >= ts.submitted_at + make_interval(days => COALESCE(j.contingent_release_days, 60)))
          ))
          OR
          (COALESCE(j.client_payment_contingent, FALSE) IS FALSE AND (
             COALESCE(ts.approved_at, ts.submitted_at) IS NOT NULL AND
             now() >= COALESCE(ts.approved_at, ts.submitted_at) + make_interval(days => CASE j.invoice_payment_terms
               WHEN 'net_14' THEN 14
               WHEN 'net_30' THEN 30
               WHEN 'net_45' THEN 45
               WHEN 'net_60' THEN 60
               ELSE 30 END)
          ))
        )
    ) LOOP
      -- Determine trigger for audit
      IF r.client_payment_confirmed_at IS NOT NULL AND r.client_payment_contingent IS TRUE THEN
        v_trigger := 'client_paid';
      ELSIF r.client_payment_contingent IS TRUE THEN
        v_trigger := 'contingent_days_elapsed';
      ELSE
        v_trigger := 'net_terms_due';
      END IF;

      -- Derive matter and beneficiary (default to responding lawyer)
      SELECT m.id, m.responding_lawyer_id
        INTO v_matter_id, v_lawyer_id
      FROM public.matters m
      WHERE m.job_id = r.j_id
      LIMIT 1;

      -- Skip if no beneficiary to avoid FK errors
      IF v_lawyer_id IS NULL THEN
        CONTINUE;
      END IF;

      -- Create payout and mark released
      INSERT INTO public.lawyer_payouts (job_id, matter_id, lawyer_id, amount, source_client_bill_id, created_at, paid_at, milestone_id, notes, release_trigger, status, currency, timesheet_id)
      VALUES (r.job_id, v_matter_id, v_lawyer_id, COALESCE(r.total_amount, 0), NULL, now(), now(), NULL, 'Automated release for timesheet', v_trigger, 'paid', 'usd', r.id);

      UPDATE public.timesheets
      SET released_at = now(), release_trigger = v_trigger, release_due_at = COALESCE(release_due_at, now())
      WHERE id = r.id;

      v_released_count := v_released_count + 1;
    END LOOP;
  END IF;

  -- Matter milestones
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='matter_milestones') THEN
    FOR r IN (
      SELECT mm.*, j.client_payment_contingent, j.contingent_release_days, j.invoice_payment_terms, j.id AS j_id
      FROM public.matter_milestones mm
      JOIN public.jobs j ON j.id = mm.job_id
      WHERE mm.released_at IS NULL
        AND (
          (j.client_payment_contingent IS TRUE AND (
             mm.client_payment_confirmed_at IS NOT NULL OR
             (mm.approved_at IS NOT NULL AND now() >= mm.approved_at + make_interval(days => COALESCE(j.contingent_release_days, 60)))
          ))
          OR
          (COALESCE(j.client_payment_contingent, FALSE) IS FALSE AND (
             mm.approved_at IS NOT NULL AND
             now() >= mm.approved_at + make_interval(days => CASE j.invoice_payment_terms
               WHEN 'net_14' THEN 14
               WHEN 'net_30' THEN 30
               WHEN 'net_45' THEN 45
               WHEN 'net_60' THEN 60
               ELSE 30 END)
          ))
        )
    ) LOOP
      -- Determine trigger
      IF r.client_payment_confirmed_at IS NOT NULL AND r.client_payment_contingent IS TRUE THEN
        v_trigger := 'client_paid';
      ELSIF r.client_payment_contingent IS TRUE THEN
        v_trigger := 'contingent_days_elapsed';
      ELSE
        v_trigger := 'net_terms_due';
      END IF;

      -- Derive matter and beneficiary (default to responding lawyer)
      SELECT m.id, m.responding_lawyer_id
        INTO v_matter_id, v_lawyer_id
      FROM public.matters m
      WHERE m.job_id = r.j_id
      LIMIT 1;

      IF v_lawyer_id IS NULL THEN
        CONTINUE;
      END IF;

      INSERT INTO public.lawyer_payouts (job_id, matter_id, lawyer_id, amount, source_client_bill_id, created_at, paid_at, milestone_id, notes, release_trigger, status, currency)
      VALUES (r.job_id, v_matter_id, v_lawyer_id, COALESCE(r.amount, 0), NULL, now(), now(), r.id, 'Automated release for milestone', v_trigger, 'paid', 'usd');

      UPDATE public.matter_milestones
      SET released_at = now(), release_trigger = v_trigger, release_due_at = COALESCE(release_due_at, now())
      WHERE id = r.id;

      v_released_count := v_released_count + 1;
    END LOOP;
  END IF;

  RETURN v_released_count;
END;$$;

-- 5) Schedule daily run at 02:00 UTC using pg_cron (no secrets)
DO $$
BEGIN
  -- Ensure cron schema is available in search_path for Supabase
  PERFORM 1;
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'run-payout-scheduler-daily') THEN
    PERFORM cron.schedule('run-payout-scheduler-daily', '0 2 * * *', $$select public.run_payout_scheduler();$$);
  END IF;
END $$;