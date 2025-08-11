-- Allow invited members to see their invitations in job_distributions
CREATE POLICY "Invited members can view their job distributions"
ON public.job_distributions
FOR SELECT
USING (member_id = auth.uid());

-- Allow invited members to update engagement timestamps (e.g., viewed_at/responded_at)
CREATE POLICY "Invited members can update their job distribution engagement timestamps"
ON public.job_distributions
FOR UPDATE
USING (member_id = auth.uid())
WITH CHECK (member_id = auth.uid());