BEGIN;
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
  RAISE NOTICE 'Backfill complete. Total threads linked: %', v_total;
END;
$$;
COMMIT;