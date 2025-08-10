-- Ensure pg_cron is available
create extension if not exists pg_cron with schema extensions;

-- Schedule daily payout runner, ignore if it already exists
DO $$
BEGIN
  BEGIN
    PERFORM cron.schedule('run-payout-scheduler-daily', '0 2 * * *', 'select public.run_payout_scheduler();');
  EXCEPTION WHEN OTHERS THEN
    -- Likely already scheduled or insufficient privileges; ignore to keep migration idempotent
    NULL;
  END;
END $$;