-- Guarded scheduling using standard cron schema
DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'annual-capacity-cleanup') THEN
      PERFORM cron.schedule(
        'annual-capacity-cleanup',
        '0 2 1 1 *',
        'SELECT public.cleanup_old_capacity_logs();'
      );
    END IF;
  END IF;
END $$;