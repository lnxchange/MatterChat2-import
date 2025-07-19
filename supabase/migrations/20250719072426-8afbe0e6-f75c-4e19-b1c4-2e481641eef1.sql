
-- Add the new boolean column to track if job was accepted as-is
ALTER TABLE public.job_responses 
ADD COLUMN was_accepted_as_is BOOLEAN DEFAULT FALSE;

-- Update existing 'accepted_as_is' responses to 'acceptance' with was_accepted_as_is = true
UPDATE public.job_responses 
SET response_type = 'acceptance', was_accepted_as_is = true 
WHERE response_type = 'accepted_as_is';

-- Drop the old constraint
ALTER TABLE public.job_responses 
DROP CONSTRAINT job_responses_response_type_check;

-- Add the new constraint with unified acceptance types
ALTER TABLE public.job_responses 
ADD CONSTRAINT job_responses_response_type_check 
CHECK (response_type = ANY (ARRAY['initial'::text, 'counter_offer'::text, 'acceptance'::text, 'revision'::text]));
