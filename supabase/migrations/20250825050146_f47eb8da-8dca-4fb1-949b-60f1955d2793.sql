-- Drop the materialized view and create a regular view instead
DROP MATERIALIZED VIEW public.user_accessible_matters;

-- Create a regular view for user accessible matters
CREATE VIEW public.user_accessible_matters AS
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

-- Enable RLS on the view
ALTER VIEW public.user_accessible_matters ENABLE ROW LEVEL SECURITY;

-- Create RLS policy to restrict access to users who have access to the matter
CREATE POLICY "Users can only see matters they have access to"
ON public.user_accessible_matters
FOR SELECT
USING (user_id = auth.uid());