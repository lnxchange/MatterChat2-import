-- Update RLS policy to allow job posters to create counter-offer responses
-- Drop the existing policy
DROP POLICY IF EXISTS "Users can create responses to jobs" ON public.job_responses;

-- Create new policy that allows both lawyers and job posters to create responses
CREATE POLICY "Users can create responses to jobs" 
ON public.job_responses 
FOR INSERT 
WITH CHECK (
  -- Allow lawyers to create their own responses
  (lawyer_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()))
  OR
  -- Allow job posters to create counter-offers for their jobs
  (job_id IN (SELECT jobs.id FROM jobs WHERE jobs.posted_by = auth.uid()))
);