-- Milestones and Timesheets Schema for Dashboard Workflow
-- 1) Utility: updated_at trigger function (idempotent)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2) Milestones table
CREATE TABLE IF NOT EXISTS public.matter_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL,
  job_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | in_progress | completed | blocked | overdue
  due_date TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  amount NUMERIC,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- FKs (avoid auth.users per guidelines)
ALTER TABLE public.matter_milestones
  ADD CONSTRAINT matter_milestones_matter_fk FOREIGN KEY (matter_id) REFERENCES public.matters(id) ON DELETE CASCADE;
ALTER TABLE public.matter_milestones
  ADD CONSTRAINT matter_milestones_job_fk FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_matter_milestones_matter_id ON public.matter_milestones(matter_id);
CREATE INDEX IF NOT EXISTS idx_matter_milestones_job_id ON public.matter_milestones(job_id);
CREATE INDEX IF NOT EXISTS idx_matter_milestones_due_date ON public.matter_milestones(due_date);

-- updated_at trigger
DROP TRIGGER IF EXISTS trg_matter_milestones_updated_at ON public.matter_milestones;
CREATE TRIGGER trg_matter_milestones_updated_at
BEFORE UPDATE ON public.matter_milestones
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Timesheets (periods)
CREATE TABLE IF NOT EXISTS public.timesheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL,
  job_id UUID,
  user_id UUID NOT NULL, -- worker (auth.uid()), no FK to auth.users
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | submitted | approved | rejected
  submitted_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by UUID,
  total_hours NUMERIC NOT NULL DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.timesheets
  ADD CONSTRAINT timesheets_matter_fk FOREIGN KEY (matter_id) REFERENCES public.matters(id) ON DELETE CASCADE;
ALTER TABLE public.timesheets
  ADD CONSTRAINT timesheets_job_fk FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_timesheets_matter_id ON public.timesheets(matter_id);
CREATE INDEX IF NOT EXISTS idx_timesheets_user_id ON public.timesheets(user_id);
CREATE INDEX IF NOT EXISTS idx_timesheets_status ON public.timesheets(status);

DROP TRIGGER IF EXISTS trg_timesheets_updated_at ON public.timesheets;
CREATE TRIGGER trg_timesheets_updated_at
BEFORE UPDATE ON public.timesheets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Timesheet Entries
CREATE TABLE IF NOT EXISTS public.timesheet_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timesheet_id UUID NOT NULL,
  matter_id UUID NOT NULL,
  job_id UUID,
  entry_date DATE NOT NULL,
  hours NUMERIC NOT NULL,
  rate NUMERIC,
  amount NUMERIC NOT NULL DEFAULT 0, -- computed in trigger
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | submitted | approved | rejected
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.timesheet_entries
  ADD CONSTRAINT timesheet_entries_timesheet_fk FOREIGN KEY (timesheet_id) REFERENCES public.timesheets(id) ON DELETE CASCADE;
ALTER TABLE public.timesheet_entries
  ADD CONSTRAINT timesheet_entries_matter_fk FOREIGN KEY (matter_id) REFERENCES public.matters(id) ON DELETE CASCADE;
ALTER TABLE public.timesheet_entries
  ADD CONSTRAINT timesheet_entries_job_fk FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_timesheet_entries_timesheet_id ON public.timesheet_entries(timesheet_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_entries_matter_id ON public.timesheet_entries(matter_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_entries_date ON public.timesheet_entries(entry_date);

DROP TRIGGER IF EXISTS trg_timesheet_entries_updated_at ON public.timesheet_entries;
CREATE TRIGGER trg_timesheet_entries_updated_at
BEFORE UPDATE ON public.timesheet_entries
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) Compute amount on entries and roll-up totals
CREATE OR REPLACE FUNCTION public.timesheet_entry_compute_amount()
RETURNS TRIGGER AS $$
BEGIN
  NEW.amount := COALESCE(NEW.rate, 0) * COALESCE(NEW.hours, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_timesheet_entries_compute_amount ON public.timesheet_entries;
CREATE TRIGGER trg_timesheet_entries_compute_amount
BEFORE INSERT OR UPDATE OF hours, rate ON public.timesheet_entries
FOR EACH ROW EXECUTE FUNCTION public.timesheet_entry_compute_amount();

CREATE OR REPLACE FUNCTION public.recalc_timesheet_totals(p_timesheet_id UUID)
RETURNS VOID AS $$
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
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.timesheet_entries_after_change()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.recalc_timesheet_totals(COALESCE(NEW.timesheet_id, OLD.timesheet_id));
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_timesheet_entries_after_change ON public.timesheet_entries;
CREATE TRIGGER trg_timesheet_entries_after_change
AFTER INSERT OR UPDATE OR DELETE ON public.timesheet_entries
FOR EACH ROW EXECUTE FUNCTION public.timesheet_entries_after_change();

-- 6) Enable RLS
ALTER TABLE public.matter_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timesheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timesheet_entries ENABLE ROW LEVEL SECURITY;

-- 7) RLS Policies
-- Milestones: viewable by job poster, instructing/responding lawyers, participants, or staff
DROP POLICY IF EXISTS "Milestones viewable by poster, participants, and staff" ON public.matter_milestones;
CREATE POLICY "Milestones viewable by poster, participants, and staff"
ON public.matter_milestones
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = matter_milestones.matter_id
      AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
  ) OR
  EXISTS (
    SELECT 1 FROM matter_participants mp
    WHERE mp.matter_id = matter_milestones.matter_id AND mp.lawyer_profile_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Milestones can be created by poster or participants" ON public.matter_milestones;
CREATE POLICY "Milestones can be created by poster or participants"
ON public.matter_milestones
FOR INSERT
WITH CHECK (
  created_by = auth.uid() AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
    EXISTS (
      SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
      WHERE m.id = matter_milestones.matter_id
        AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
    ) OR
    EXISTS (
      SELECT 1 FROM matter_participants mp
      WHERE mp.matter_id = matter_milestones.matter_id AND mp.lawyer_profile_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Milestones updatable by creator, poster, or staff" ON public.matter_milestones;
CREATE POLICY "Milestones updatable by creator, poster, or staff"
ON public.matter_milestones
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR created_by = auth.uid() OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = matter_milestones.matter_id AND j.posted_by = auth.uid()
  )
)
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR created_by = auth.uid() OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = matter_milestones.matter_id AND j.posted_by = auth.uid()
  )
);

-- Timesheets SELECT
DROP POLICY IF EXISTS "Timesheets viewable by poster, participants, and staff" ON public.timesheets;
CREATE POLICY "Timesheets viewable by poster, participants, and staff"
ON public.timesheets
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheets.matter_id
      AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
  ) OR
  EXISTS (
    SELECT 1 FROM matter_participants mp
    WHERE mp.matter_id = timesheets.matter_id AND mp.lawyer_profile_id = auth.uid()
  )
);

-- Timesheets INSERT
DROP POLICY IF EXISTS "Timesheets can be created by participants or poster" ON public.timesheets;
CREATE POLICY "Timesheets can be created by participants or poster"
ON public.timesheets
FOR INSERT
WITH CHECK (
  user_id = auth.uid() AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
    EXISTS (
      SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
      WHERE m.id = timesheets.matter_id
        AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
    ) OR
    EXISTS (
      SELECT 1 FROM matter_participants mp
      WHERE mp.matter_id = timesheets.matter_id AND mp.lawyer_profile_id = auth.uid()
    )
  )
);

-- Timesheets UPDATE (creator while open; poster; or staff)
DROP POLICY IF EXISTS "Timesheets updatable by creator while open, poster, or staff" ON public.timesheets;
CREATE POLICY "Timesheets updatable by creator while open, poster, or staff"
ON public.timesheets
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  (user_id = auth.uid() AND status IN ('open','draft')) OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheets.matter_id AND j.posted_by = auth.uid()
  )
)
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  (user_id = auth.uid() AND status IN ('open','draft')) OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheets.matter_id AND j.posted_by = auth.uid()
  )
);

-- Entries SELECT
DROP POLICY IF EXISTS "Timesheet entries viewable by poster, participants, and staff" ON public.timesheet_entries;
CREATE POLICY "Timesheet entries viewable by poster, participants, and staff"
ON public.timesheet_entries
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  created_by = auth.uid() OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheet_entries.matter_id
      AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
  ) OR
  EXISTS (
    SELECT 1 FROM matter_participants mp
    WHERE mp.matter_id = timesheet_entries.matter_id AND mp.lawyer_profile_id = auth.uid()
  )
);

-- Entries INSERT
DROP POLICY IF EXISTS "Timesheet entries can be created by participants or poster" ON public.timesheet_entries;
CREATE POLICY "Timesheet entries can be created by participants or poster"
ON public.timesheet_entries
FOR INSERT
WITH CHECK (
  created_by = auth.uid() AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
    EXISTS (
      SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
      WHERE m.id = timesheet_entries.matter_id
        AND (j.posted_by = auth.uid() OR auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
    ) OR
    EXISTS (
      SELECT 1 FROM matter_participants mp
      WHERE mp.matter_id = timesheet_entries.matter_id AND mp.lawyer_profile_id = auth.uid()
    )
  )
);

-- Entries UPDATE (creator while draft/submitted; poster; staff)
DROP POLICY IF EXISTS "Timesheet entries updatable by creator while editable, poster, or staff" ON public.timesheet_entries;
CREATE POLICY "Timesheet entries updatable by creator while editable, poster, or staff"
ON public.timesheet_entries
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  (created_by = auth.uid() AND status IN ('draft','submitted')) OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheet_entries.matter_id AND j.posted_by = auth.uid()
  )
)
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  (created_by = auth.uid() AND status IN ('draft','submitted')) OR
  EXISTS (
    SELECT 1 FROM (matters m JOIN jobs j ON j.id = m.job_id)
    WHERE m.id = timesheet_entries.matter_id AND j.posted_by = auth.uid()
  )
);

-- Optional: prevent deleting approved entries except staff
DROP POLICY IF EXISTS "Timesheet entries delete control" ON public.timesheet_entries;
CREATE POLICY "Timesheet entries delete control"
ON public.timesheet_entries
FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
  (created_by = auth.uid() AND status IN ('draft','submitted'))
);
