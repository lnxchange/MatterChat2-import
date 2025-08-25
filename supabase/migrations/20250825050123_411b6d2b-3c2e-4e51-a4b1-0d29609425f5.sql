-- Enable RLS on the materialized view
ALTER MATERIALIZED VIEW public.user_accessible_matters ENABLE ROW LEVEL SECURITY;

-- Create RLS policy to restrict access to users who have access to the matter
CREATE POLICY "Users can only see matters they have access to"
ON public.user_accessible_matters
FOR SELECT
USING (user_id = auth.uid());