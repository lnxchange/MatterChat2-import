-- Add job expiry fields to jobs table
ALTER TABLE public.jobs 
ADD COLUMN auto_timeout_hours integer,
ADD COLUMN timeout_date timestamp with time zone;

-- Create function to auto-cancel expired jobs
CREATE OR REPLACE FUNCTION public.auto_cancel_expired_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.jobs 
  SET job_status = 'cancelled'
  WHERE timeout_date IS NOT NULL 
    AND timeout_date < now() 
    AND job_status = 'posted';
    
  -- Log how many jobs were cancelled
  RAISE NOTICE 'Auto-cancelled expired jobs at %', now();
END;
$$;

-- Set up cron job to run every hour to check for expired jobs
SELECT cron.schedule(
  'auto-cancel-expired-jobs',
  '0 * * * *', -- every hour
  $$
  SELECT public.auto_cancel_expired_jobs();
  $$
);