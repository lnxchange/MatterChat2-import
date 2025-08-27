-- Fix cron job scheduling quoting
DO $$
BEGIN
  PERFORM 1 FROM extensions.cron.job WHERE jobname = 'annual-capacity-cleanup';
  IF NOT FOUND THEN
    PERFORM extensions.cron.schedule(
      'annual-capacity-cleanup',
      '0 2 1 1 *',
      'SELECT public.cleanup_old_capacity_logs();'
    );
  END IF;
END $$;