-- Phase 1: Add single payment value columns and milestone support
-- Add new single-value payment columns to jobs table
ALTER TABLE public.jobs 
ADD COLUMN hourly_rate numeric,
ADD COLUMN fixed_budget numeric;

-- Create milestones table for fixed-price projects
CREATE TABLE public.milestones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL,
  due_date DATE,
  order_index INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on milestones table
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;

-- Create policies for milestones
CREATE POLICY "Users can view milestones for accessible jobs" 
ON public.milestones 
FOR SELECT 
USING (job_id IN (
  SELECT jobs.id FROM public.jobs 
  WHERE jobs.posted_by = auth.uid() 
  OR auth.uid() IN (
    SELECT jr.lawyer_id FROM public.job_responses jr 
    WHERE jr.job_id = jobs.id AND jr.lawyer_id IN (
      SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()
    )
  )
));

CREATE POLICY "Job posters can manage milestones for their jobs" 
ON public.milestones 
FOR ALL 
USING (job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid()))
WITH CHECK (job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid()));

-- Create trigger for milestone timestamps
CREATE TRIGGER update_milestones_updated_at
BEFORE UPDATE ON public.milestones
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Migrate existing data: use middle of range or existing values
UPDATE public.jobs 
SET 
  hourly_rate = CASE 
    WHEN hourly_rate_min IS NOT NULL AND hourly_rate_max IS NOT NULL 
    THEN (hourly_rate_min + hourly_rate_max) / 2
    WHEN hourly_rate_min IS NOT NULL THEN hourly_rate_min
    WHEN hourly_rate_max IS NOT NULL THEN hourly_rate_max
    ELSE NULL
  END,
  fixed_budget = CASE 
    WHEN budget_range_min IS NOT NULL AND budget_range_max IS NOT NULL 
    THEN (budget_range_min + budget_range_max) / 2
    WHEN budget_range_min IS NOT NULL THEN budget_range_min
    WHEN budget_range_max IS NOT NULL THEN budget_range_max
    ELSE NULL
  END
WHERE hourly_rate_min IS NOT NULL OR hourly_rate_max IS NOT NULL 
   OR budget_range_min IS NOT NULL OR budget_range_max IS NOT NULL;