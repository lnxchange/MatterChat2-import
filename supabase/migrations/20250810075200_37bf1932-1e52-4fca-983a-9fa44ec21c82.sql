-- Fix cron schedule creation with proper string quoting
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'run-payout-scheduler-daily') THEN
    PERFORM cron.schedule('run-payout-scheduler-daily', '0 2 * * *', 'select public.run_payout_scheduler();');
  END IF;
END $$;