-- Composite index to speed up lookups by job and lawyer
CREATE INDEX IF NOT EXISTS idx_job_responses_job_lawyer 
ON public.job_responses (job_id, lawyer_id);

-- Note: Enabling PostgREST planning logs is environment-wide.
-- If you want this enabled in dev only, confirm and we will run:
-- ALTER ROLE authenticator SET pgrst.db_plan_enabled TO true;
-- NOTIFY pgrst, 'reload config';
