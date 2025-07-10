
-- Create table to track job distributions to specific members
CREATE TABLE public.job_distributions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  viewed_at TIMESTAMP WITH TIME ZONE NULL,
  responded_at TIMESTAMP WITH TIME ZONE NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, member_id)
);

-- Enable RLS on job_distributions
ALTER TABLE public.job_distributions ENABLE ROW LEVEL SECURITY;

-- Create policies for job_distributions
CREATE POLICY "Job posters can view distributions for their jobs"
ON public.job_distributions
FOR SELECT
USING (job_id IN (
  SELECT id FROM public.jobs WHERE posted_by = auth.uid()
));

CREATE POLICY "Job posters can create distributions for their jobs"
ON public.job_distributions
FOR INSERT
WITH CHECK (job_id IN (
  SELECT id FROM public.jobs WHERE posted_by = auth.uid()
));

CREATE POLICY "Members can view distributions sent to them"
ON public.job_distributions
FOR SELECT
USING (member_id IN (
  SELECT id FROM public.profiles WHERE user_id = auth.uid()
));

CREATE POLICY "Members can update their own distribution status"
ON public.job_distributions
FOR UPDATE
USING (member_id IN (
  SELECT id FROM public.profiles WHERE user_id = auth.uid()
));

-- Add trigger for updated_at
CREATE TRIGGER update_job_distributions_updated_at
BEFORE UPDATE ON public.job_distributions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add job distribution method to jobs table
ALTER TABLE public.jobs ADD COLUMN distribution_method TEXT DEFAULT 'jobs_board' CHECK (distribution_method IN ('jobs_board', 'selected_members', 'both'));

-- Create function to send notifications when jobs are distributed
CREATE OR REPLACE FUNCTION public.handle_job_distribution()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  job_record RECORD;
  poster_profile RECORD;
BEGIN
  -- Get job details
  SELECT * INTO job_record FROM public.jobs WHERE id = NEW.job_id;
  
  -- Get poster profile
  SELECT * INTO poster_profile FROM public.profiles WHERE user_id = job_record.posted_by;
  
  -- Create notification for the member who received the job
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    content,
    related_id
  ) VALUES (
    NEW.member_id,
    'job_opportunity',
    'New Job Opportunity',
    format('You have received a new job opportunity: %s from %s %s', 
           job_record.job_title, 
           COALESCE(poster_profile.first_name, ''), 
           COALESCE(poster_profile.last_name, '')),
    NEW.job_id
  );
  
  RETURN NEW;
END;
$$;

-- Create trigger for job distribution notifications
CREATE TRIGGER on_job_distribution_created
AFTER INSERT ON public.job_distributions
FOR EACH ROW
EXECUTE FUNCTION public.handle_job_distribution();
