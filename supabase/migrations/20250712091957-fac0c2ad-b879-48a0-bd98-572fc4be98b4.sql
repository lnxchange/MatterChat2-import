-- Add negotiation tracking columns to job_responses table
ALTER TABLE public.job_responses 
ADD COLUMN response_type text DEFAULT 'initial' CHECK (response_type IN ('initial', 'counter_offer')),
ADD COLUMN parent_response_id uuid REFERENCES public.job_responses(id),
ADD COLUMN negotiation_round integer DEFAULT 1,
ADD COLUMN is_active boolean DEFAULT true,
ADD COLUMN change_summary text;

-- Create negotiation_threads table for better tracking
CREATE TABLE public.negotiation_threads (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id uuid NOT NULL,
  lawyer_id uuid NOT NULL,
  current_active_response_id uuid REFERENCES public.job_responses(id),
  whose_turn text NOT NULL CHECK (whose_turn IN ('job_poster', 'lawyer')),
  thread_status text DEFAULT 'negotiating' CHECK (thread_status IN ('negotiating', 'accepted', 'rejected', 'expired')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on negotiation_threads
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;

-- Create policies for negotiation_threads
CREATE POLICY "Users can view threads for their jobs or responses" 
ON public.negotiation_threads 
FOR SELECT 
USING (
  job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid()) OR
  lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can create threads for their responses" 
ON public.negotiation_threads 
FOR INSERT 
WITH CHECK (
  job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid()) OR
  lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can update threads they're involved in" 
ON public.negotiation_threads 
FOR UPDATE 
USING (
  job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid()) OR
  lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

-- Create negotiation_changes table for detailed change tracking
CREATE TABLE public.negotiation_changes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  from_response_id uuid REFERENCES public.job_responses(id),
  to_response_id uuid NOT NULL REFERENCES public.job_responses(id),
  field_name text NOT NULL,
  old_value text,
  new_value text,
  change_type text CHECK (change_type IN ('added', 'modified', 'removed')),
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on negotiation_changes
ALTER TABLE public.negotiation_changes ENABLE ROW LEVEL SECURITY;

-- Create policy for negotiation_changes
CREATE POLICY "Users can view changes for their negotiations" 
ON public.negotiation_changes 
FOR SELECT 
USING (
  to_response_id IN (
    SELECT jr.id FROM public.job_responses jr
    JOIN public.jobs j ON jr.job_id = j.id
    WHERE j.posted_by = auth.uid() OR jr.lawyer_id IN (
      SELECT id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
);

-- Add trigger for updating negotiation_threads updated_at
CREATE TRIGGER update_negotiation_threads_updated_at
BEFORE UPDATE ON public.negotiation_threads
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Clean up duplicate responses for the current job (keeping the latest one)
-- First, identify the duplicates for Yule Guttenbeil
WITH duplicate_responses AS (
  SELECT jr.id, jr.created_at,
    ROW_NUMBER() OVER (PARTITION BY jr.job_id, jr.lawyer_id ORDER BY jr.created_at DESC) as rn
  FROM public.job_responses jr
  JOIN public.profiles p ON jr.lawyer_id = p.id
  WHERE p.first_name = 'Yule' AND p.last_name = 'Guttenbeil'
)
DELETE FROM public.job_responses 
WHERE id IN (
  SELECT id FROM duplicate_responses WHERE rn > 1
);

-- Update existing responses to have proper response_type
UPDATE public.job_responses 
SET response_type = 'initial'
WHERE parent_response_id IS NULL;

-- Create negotiation thread for existing responses
INSERT INTO public.negotiation_threads (job_id, lawyer_id, current_active_response_id, whose_turn, thread_status)
SELECT DISTINCT 
  jr.job_id,
  jr.lawyer_id,
  jr.id,
  'job_poster', -- Since the lawyer made the latest offer, it's now the job poster's turn
  'negotiating'
FROM public.job_responses jr
JOIN public.profiles p ON jr.lawyer_id = p.id
WHERE p.first_name = 'Yule' AND p.last_name = 'Guttenbeil'
AND NOT EXISTS (
  SELECT 1 FROM public.negotiation_threads nt 
  WHERE nt.job_id = jr.job_id AND nt.lawyer_id = jr.lawyer_id
);