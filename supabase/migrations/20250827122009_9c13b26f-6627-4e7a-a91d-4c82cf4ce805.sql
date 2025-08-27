-- Add unique constraint to negotiation_threads to prevent duplicates
ALTER TABLE public.negotiation_threads 
ADD CONSTRAINT negotiation_threads_job_id_lawyer_id_unique 
UNIQUE (job_id, lawyer_id);