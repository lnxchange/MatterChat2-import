BEGIN;

-- 1) Audit table for message thread changes
CREATE TABLE IF NOT EXISTS public.message_thread_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.message_threads(id) ON DELETE CASCADE,
  action_type text NOT NULL, -- e.g. 'matter_link_changed', 'flag_status_changed', 'matter_and_flag_changed'
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  performed_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS and add policies
ALTER TABLE public.message_thread_audit ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='message_thread_audit' 
      AND policyname='Admins and moderators can view message thread audit'
  ) THEN
    CREATE POLICY "Admins and moderators can view message thread audit"
      ON public.message_thread_audit
      FOR SELECT
      USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='message_thread_audit' 
      AND policyname='Authenticated can insert audit rows'
  ) THEN
    CREATE POLICY "Authenticated can insert audit rows"
      ON public.message_thread_audit
      FOR INSERT
      WITH CHECK (auth.uid() IS NOT NULL);
  END IF;
END;
$$;

-- 2) Trigger function to log matter/flag changes on message_threads
CREATE OR REPLACE FUNCTION public.log_message_thread_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_changes jsonb := '{}'::jsonb;
BEGIN
  IF OLD.flagged_duplicate IS DISTINCT FROM NEW.flagged_duplicate THEN
    v_changes := v_changes || jsonb_build_object(
      'flagged_duplicate', jsonb_build_object('old', OLD.flagged_duplicate, 'new', NEW.flagged_duplicate)
    );
  END IF;

  IF OLD.matter_id IS DISTINCT FROM NEW.matter_id THEN
    v_changes := v_changes || jsonb_build_object(
      'matter_id', jsonb_build_object('old', OLD.matter_id, 'new', NEW.matter_id)
    );
  END IF;

  IF v_changes <> '{}'::jsonb THEN
    INSERT INTO public.message_thread_audit (thread_id, action_type, details, performed_by_user_id)
    VALUES (
      NEW.id,
      CASE 
        WHEN (OLD.matter_id IS DISTINCT FROM NEW.matter_id) AND (OLD.flagged_duplicate IS DISTINCT FROM NEW.flagged_duplicate)
          THEN 'matter_and_flag_changed'
        WHEN (OLD.matter_id IS DISTINCT FROM NEW.matter_id)
          THEN 'matter_link_changed'
        ELSE 'flag_status_changed'
      END,
      v_changes || jsonb_build_object(
        'subject', NEW.subject,
        'normalized_subject', public.normalize_subject(COALESCE(NEW.subject,'')),
        'participant_1_id', NEW.participant_1_id,
        'participant_2_id', NEW.participant_2_id
      ),
      auth.uid()
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- 3) Attach trigger (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'trg_log_message_thread_changes'
      AND tgrelid = 'public.message_threads'::regclass
  ) THEN
    CREATE TRIGGER trg_log_message_thread_changes
    AFTER UPDATE ON public.message_threads
    FOR EACH ROW
    WHEN (
      OLD.flagged_duplicate IS DISTINCT FROM NEW.flagged_duplicate OR
      OLD.matter_id IS DISTINCT FROM NEW.matter_id
    )
    EXECUTE FUNCTION public.log_message_thread_changes();
  END IF;
END;
$$;

-- 4) Strengthen backfill to only link unambiguous candidates; rely on trigger for audit
CREATE OR REPLACE FUNCTION public.backfill_message_thread_matter_links(p_limit integer DEFAULT 1000)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_updated int;
BEGIN
  WITH candidate_threads AS (
    SELECT 
      mt.id AS thread_id,
      m.id  AS matter_id
    FROM public.message_threads mt
    JOIN public.jobs j
      ON (mt.participant_1_id = j.posted_by OR mt.participant_2_id = j.posted_by)
    JOIN public.matters m
      ON m.job_id = j.id
    WHERE mt.matter_id IS NULL
      AND mt.flagged_duplicate = false
      AND public.normalize_subject(COALESCE(mt.subject,'')) = public.normalize_subject(COALESCE(j.job_title,''))
      AND (
        mt.participant_1_id IN (m.instructing_lawyer_id, m.responding_lawyer_id) OR
        mt.participant_2_id IN (m.instructing_lawyer_id, m.responding_lawyer_id)
      )
  ),
  unambiguous AS (
    SELECT thread_id, MIN(matter_id::text)::uuid AS matter_id
    FROM candidate_threads
    GROUP BY thread_id
    HAVING COUNT(DISTINCT matter_id) = 1
    LIMIT p_limit
  )
  UPDATE public.message_threads mt
  SET matter_id = u.matter_id
  FROM unambiguous u
  WHERE mt.id = u.thread_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$function$;

-- 5) Update link_threads_to_matter_on_insert with proper security
CREATE OR REPLACE FUNCTION public.link_threads_to_matter_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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
$function$;

-- 6) Admin view to review flagged duplicates by normalized subject and participant pair
CREATE OR REPLACE VIEW public.admin_flagged_duplicates AS
SELECT
  LEAST(participant_1_id, participant_2_id) AS p1,
  GREATEST(participant_1_id, participant_2_id) AS p2,
  public.normalize_subject(COALESCE(subject,'')) AS normalized_subject,
  COUNT(*) AS duplicate_count,
  array_agg(id ORDER BY last_activity DESC) AS thread_ids,
  MAX(last_activity) AS latest_activity
FROM public.message_threads
WHERE flagged_duplicate = true
GROUP BY LEAST(participant_1_id, participant_2_id),
         GREATEST(participant_1_id, participant_2_id),
         public.normalize_subject(COALESCE(subject,''));

-- 7) Run enhanced backfill in batches
DO $$
DECLARE
  v_batch_count integer := 0;
  v_total integer := 0;
BEGIN
  LOOP
    v_batch_count := public.backfill_message_thread_matter_links(2000);
    v_total := v_total + v_batch_count;
    EXIT WHEN v_batch_count < 2000;
  END LOOP;
  RAISE NOTICE 'Enhanced backfill complete. Total threads linked: %', v_total;
END;
$$;

COMMIT;