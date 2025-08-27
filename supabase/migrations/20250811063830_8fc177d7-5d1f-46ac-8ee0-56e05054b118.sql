-- Fix job_distributions RLS to compare member_id against profiles.id for current auth user
DROP POLICY IF EXISTS "Invited members can view their job distributions" ON public.job_distributions;
CREATE POLICY "Invited members can view their job distributions"
ON public.job_distributions
FOR SELECT
USING (
  member_id IN (
    SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Invited members can update their job distribution engagement timestamps" ON public.job_distributions;
CREATE POLICY "Invited members can update their job distribution engagement timestamps"
ON public.job_distributions
FOR UPDATE
USING (
  member_id IN (
    SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid()
  )
)
WITH CHECK (
  member_id IN (
    SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid()
  )
);
