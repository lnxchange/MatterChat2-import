-- Fix the negotiation test data setup
-- First, let's get the correct user IDs
DO $$
DECLARE
    lex_user_id UUID;
    yule_user_id UUID;
    lex_profile_id UUID;
    yule_profile_id UUID;
    target_job_id UUID := '5df14c22-75cd-4482-8253-6204e66afba1';
    current_thread_id UUID;
    latest_response_id UUID;
BEGIN
    -- Get user IDs based on email/name patterns
    SELECT user_id INTO lex_user_id FROM profiles WHERE email LIKE '%lex%' OR first_name ILIKE '%lex%' LIMIT 1;
    SELECT user_id INTO yule_user_id FROM profiles WHERE email LIKE '%yule%' OR first_name ILIKE '%yule%' LIMIT 1;
    
    -- Get profile IDs
    SELECT id INTO lex_profile_id FROM profiles WHERE user_id = lex_user_id;
    SELECT id INTO yule_profile_id FROM profiles WHERE user_id = yule_user_id;
    
    -- Update the job to be posted by Lex Nova (not Yule)
    UPDATE jobs 
    SET posted_by = lex_user_id 
    WHERE id = target_job_id;
    
    -- Get the current negotiation thread
    SELECT id INTO current_thread_id 
    FROM negotiation_threads 
    WHERE negotiation_threads.job_id = target_job_id AND negotiation_threads.lawyer_id = yule_profile_id;
    
    -- Get the latest response (should be the $1250 one)
    SELECT id INTO latest_response_id 
    FROM job_responses 
    WHERE job_responses.job_id = target_job_id 
      AND job_responses.lawyer_id = yule_profile_id 
      AND job_responses.is_active = true
    ORDER BY job_responses.negotiation_round DESC, job_responses.created_at DESC 
    LIMIT 1;
    
    -- Update the negotiation thread to reflect current state
    UPDATE negotiation_threads 
    SET 
        current_active_response_id = latest_response_id,
        whose_turn = 'job_poster',  -- Lex (job poster) needs to respond to Yule's $1250 offer
        thread_status = 'negotiating',
        updated_at = now()
    WHERE id = current_thread_id;
    
    -- Ensure all old responses except the current negotiation thread are marked inactive
    UPDATE job_responses 
    SET is_active = false 
    WHERE job_responses.job_id = target_job_id 
      AND job_responses.lawyer_id = yule_profile_id 
      AND job_responses.id != latest_response_id;
    
    -- Make sure the latest response is active and has correct round number
    UPDATE job_responses 
    SET 
        is_active = true,
        status = 'submitted'
    WHERE id = latest_response_id;
    
    RAISE NOTICE 'Fixed negotiation data: Job poster is now Lex (%), Lawyer is Yule (%), Latest response: %', 
        lex_user_id, yule_user_id, latest_response_id;
END $$;