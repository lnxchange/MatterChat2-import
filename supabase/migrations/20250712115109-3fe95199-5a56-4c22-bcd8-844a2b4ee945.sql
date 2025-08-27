-- Migration to add negotiation threads for existing job responses without them
-- and fix turn management

-- Create negotiation threads for initial responses that don't have them yet
INSERT INTO public.negotiation_threads (job_id, lawyer_id, current_active_response_id, whose_turn, thread_status)
SELECT 
    jr.job_id,
    jr.lawyer_id,
    jr.id,
    CASE 
        WHEN jr.status = 'submitted' THEN 'job_poster'
        ELSE 'lawyer'
    END as whose_turn,
    CASE 
        WHEN jr.status = 'accepted' THEN 'accepted'
        WHEN jr.status = 'rejected' THEN 'rejected'
        ELSE 'negotiating'
    END as thread_status
FROM public.job_responses jr
WHERE jr.is_active = true
    AND jr.response_type = 'initial'
    AND NOT EXISTS (
        SELECT 1 FROM public.negotiation_threads nt 
        WHERE nt.job_id = jr.job_id 
        AND nt.lawyer_id = jr.lawyer_id
    );

-- Update existing threads to ensure proper turn management
UPDATE public.negotiation_threads 
SET whose_turn = CASE 
    WHEN thread_status = 'accepted' OR thread_status = 'rejected' THEN whose_turn
    WHEN (SELECT jr.status FROM public.job_responses jr WHERE jr.id = current_active_response_id) = 'submitted' 
         AND (SELECT jr.response_type FROM public.job_responses jr WHERE jr.id = current_active_response_id) = 'initial'
    THEN 'job_poster'
    ELSE whose_turn
END
WHERE thread_status = 'negotiating';