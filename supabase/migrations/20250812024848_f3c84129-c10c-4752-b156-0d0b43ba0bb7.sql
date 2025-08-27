-- Migration: Link message threads to matters and enforce deduplication safely
-- Wrap all steps in a single transaction for atomicity
BEGIN;

-- 0) Safety: ensure schema exists
-- (Using public schema throughout; no schema changes needed)

-- 1) Add matter_id to message_threads (nullable), FK and index
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema='public' AND table_name='message_threads' AND column_name='matter_id'
  ) THEN
    ALTER TABLE public.message_threads
      ADD COLUMN matter_id uuid NULL;
  END IF;
END$$;

-- Add FK if not present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'message_threads_matter_id_fkey'
  ) THEN
    ALTER TABLE public.message_threads
      ADD CONSTRAINT message_threads_matter_id_fkey
      FOREIGN KEY (matter_id) REFERENCES public.matters(id) ON DELETE SET NULL;
  END IF;
END$$;

-- Index for FK lookups
CREATE INDEX IF NOT EXISTS idx_message_threads_matter_id ON public.message_threads(matter_id);

-- 2) Add a duplicate flag to avoid destructive deletes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema='public' AND table_name='message_threads' AND column_name='flagged_duplicate'
  ) THEN
    ALTER TABLE public.message_threads
      ADD COLUMN flagged_duplicate boolean NOT NULL DEFAULT false;
  END IF;
END$$;

-- 3) Normalization helper for subjects (trim/collapse whitespace + case-insensitive)
CREATE OR REPLACE FUNCTION public.normalize_subject(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE 
    WHEN p_text IS NULL THEN ''
    ELSE lower(regexp_replace(btrim(p_text), '\\s+', ' ', 'g'))
  END;
$$;

-- 4) Non-destructive de-duplication marking: flag older duplicates, keep most recent by last_activity
--    Only mark; do not delete or rewrite participant ordering
--    Requires message_threads to have last_activity; skip if it does not exist
DO $$
DECLARE
  has_last_activity boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema='public' AND table_name='message_threads' AND column_name='last_activity'
  ) INTO has_last_activity;

  IF has_last_activity THEN
    WITH ranked AS (
      SELECT id,
             row_number() OVER (
               PARTITION BY LEAST(participant_1_id, participant_2_id),
                            GREATEST(participant_1_id, participant_2_id),
                            public.normalize_subject(COALESCE(subject,''))
               ORDER BY last_activity DESC NULLS LAST, updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
             ) AS rn
      FROM public.message_threads
    )
    UPDATE public.message_threads mt
    SET flagged_duplicate = true
    FROM ranked r
    WHERE r.id = mt.id
      AND r.rn > 1
      AND mt.flagged_duplicate = false; -- idempotent
  END IF;
END $$;

-- 5) Enforce uniqueness for active threads without modifying participant order
--    Partial unique index excludes flagged duplicates
CREATE UNIQUE INDEX IF NOT EXISTS uq_message_threads_participants_subject_active
ON public.message_threads (
  LEAST(participant_1_id, participant_2_id),
  GREATEST(participant_1_id, participant_2_id),
  public.normalize_subject(COALESCE(subject,''))
)
WHERE flagged_duplicate = false;

-- 6) Conservative trigger to link threads to matters on matter creation
--    Avoids race conditions by only linking when there is an unambiguous single match
--    Uses normalized subject and exact participant roles
CREATE OR REPLACE FUNCTION public.link_threads_to_matter_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_job_title text;
  v_poster uuid;
  v_instr uuid;
  v_resp uuid;
  v_norm_title text;
  v_match_count int;
BEGIN
  -- Fetch job poster and title for the matter's job
  SELECT j.job_title, j.posted_by INTO v_job_title, v_poster
  FROM public.jobs j
  WHERE j.id = NEW.job_id;

  v_instr := NEW.instructing_lawyer_id;
  v_resp  := NEW.responding_lawyer_id;
  v_norm_title := public.normalize_subject(COALESCE(v_job_title,''));

  -- Count unambiguous candidate threads
  SELECT COUNT(*) INTO v_match_count
  FROM public.message_threads mt
  WHERE mt.matter_id IS NULL
    AND mt.flagged_duplicate = false
    AND public.normalize_subject(COALESCE(mt.subject,'')) = v_norm_title
    AND (
      (mt.participant_1_id = v_poster AND mt.participant_2_id IN (v_instr, v_resp)) OR
      (mt.participant_2_id = v_poster AND mt.participant_1_id IN (v_instr, v_resp))
    );

  IF v_match_count = 1 THEN
    UPDATE public.message_threads mt
    SET matter_id = NEW.id
    WHERE mt.matter_id IS NULL
      AND mt.flagged_duplicate = false
      AND public.normalize_subject(COALESCE(mt.subject,'')) = v_norm_title
      AND (
        (mt.participant_1_id = v_poster AND mt.participant_2_id IN (v_instr, v_resp)) OR
        (mt.participant_2_id = v_poster AND mt.participant_1_id IN (v_instr, v_resp))
      );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_link_threads_to_matter_on_insert'
  ) THEN
    CREATE TRIGGER trg_link_threads_to_matter_on_insert
    AFTER INSERT ON public.matters
    FOR EACH ROW
    EXECUTE FUNCTION public.link_threads_to_matter_on_insert();
  END IF;
END$$;

-- 7) Optional backfill helper to process in batches (not executed automatically)
CREATE OR REPLACE FUNCTION public.backfill_message_thread_matter_links(p_limit integer DEFAULT 1000)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_updated int;
BEGIN
  WITH candidates AS (
    SELECT mt.id, m.id AS matter_id
    FROM public.message_threads mt
    JOIN public.jobs j
      ON (
        (
          (mt.participant_1_id = j.posted_by) OR (mt.participant_2_id = j.posted_by)
        )
      )
    JOIN public.matters m
      ON m.job_id = j.id
    WHERE mt.matter_id IS NULL
      AND mt.flagged_duplicate = false
      AND public.normalize_subject(COALESCE(mt.subject,'')) = public.normalize_subject(COALESCE(j.job_title,''))
      AND (
        (mt.participant_1_id IN (m.instructing_lawyer_id, m.responding_lawyer_id) OR
         mt.participant_2_id IN (m.instructing_lawyer_id, m.responding_lawyer_id))
      )
    LIMIT p_limit
  )
  UPDATE public.message_threads mt
  SET matter_id = c.matter_id
  FROM candidates c
  WHERE c.id = mt.id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

COMMIT;
