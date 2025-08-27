-- Update the job_responses_response_type_check constraint to include missing values
ALTER TABLE public.job_responses 
DROP CONSTRAINT job_responses_response_type_check;

ALTER TABLE public.job_responses 
ADD CONSTRAINT job_responses_response_type_check 
CHECK (response_type = ANY (ARRAY['initial'::text, 'counter_offer'::text, 'accepted_as_is'::text]));