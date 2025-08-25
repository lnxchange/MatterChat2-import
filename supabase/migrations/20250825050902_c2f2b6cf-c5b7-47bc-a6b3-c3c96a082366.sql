-- Check what exists and drop correctly
DROP MATERIALIZED VIEW IF EXISTS public.user_accessible_matters;
DROP VIEW IF EXISTS public.user_accessible_matters;

-- Create materialized view for user accessible matters (internal optimization, restricted from API)
CREATE MATERIALIZED VIEW public.user_accessible_matters AS
SELECT DISTINCT 
  m.id as matter_id,
  CASE 
    WHEN j.posted_by IS NOT NULL THEN j.posted_by
    WHEN m.instructing_lawyer_id IS NOT NULL THEN m.instructing_lawyer_id  
    WHEN m.responding_lawyer_id IS NOT NULL THEN m.responding_lawyer_id
    WHEN mp.lawyer_profile_id IS NOT NULL THEN (SELECT user_id FROM profiles WHERE id = mp.lawyer_profile_id)
  END as user_id
FROM matters m
LEFT JOIN jobs j ON j.id = m.job_id
LEFT JOIN matter_participants mp ON mp.matter_id = m.id
WHERE (
  j.posted_by IS NOT NULL OR
  m.instructing_lawyer_id IS NOT NULL OR  
  m.responding_lawyer_id IS NOT NULL OR
  mp.lawyer_profile_id IS NOT NULL
)
AND CASE 
  WHEN j.posted_by IS NOT NULL THEN j.posted_by
  WHEN m.instructing_lawyer_id IS NOT NULL THEN m.instructing_lawyer_id
  WHEN m.responding_lawyer_id IS NOT NULL THEN m.responding_lawyer_id  
  WHEN mp.lawyer_profile_id IS NOT NULL THEN (SELECT user_id FROM profiles WHERE id = mp.lawyer_profile_id)
END IS NOT NULL;

-- Create unique index for concurrent refreshes
CREATE UNIQUE INDEX idx_user_accessible_matters_unique 
ON public.user_accessible_matters (matter_id, user_id);

-- Restrict API access (security fix for linter warning)
REVOKE ALL ON public.user_accessible_matters FROM anon, authenticated;

-- Update refresh log entry
INSERT INTO public.mv_refresh_log (view_name, last_refresh)
VALUES ('user_accessible_matters', now())
ON CONFLICT (view_name) DO UPDATE SET last_refresh = now();