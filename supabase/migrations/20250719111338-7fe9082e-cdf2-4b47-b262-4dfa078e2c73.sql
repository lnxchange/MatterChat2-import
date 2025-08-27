-- Fix inconsistent data where negotiation threads are "accepted" but jobs are still "posted"

-- First, find jobs that have accepted negotiation threads but wrong status
DO $$
DECLARE
    job_record RECORD;
    poster_profile_id UUID;
    matter_record RECORD;
BEGIN
    -- Loop through jobs with accepted negotiation threads but wrong status
    FOR job_record IN 
        SELECT DISTINCT j.id, j.job_title, j.job_description, j.posted_by, nt.lawyer_id, nt.current_active_response_id
        FROM jobs j
        INNER JOIN negotiation_threads nt ON j.id = nt.job_id
        WHERE nt.thread_status = 'accepted' 
        AND j.job_status IN ('posted', 'in_progress')
        AND j.matter_id IS NULL
    LOOP
        RAISE NOTICE 'Processing job: %', job_record.id;
        
        -- Get job poster's profile ID
        SELECT id INTO poster_profile_id 
        FROM profiles 
        WHERE user_id = job_record.posted_by;
        
        IF poster_profile_id IS NULL THEN
            RAISE NOTICE 'No profile found for job poster: %', job_record.posted_by;
            CONTINUE;
        END IF;
        
        -- Create matter for this job
        INSERT INTO matters (
            job_id,
            title,
            description,
            poster_profile_id,
            instructing_lawyer_id,
            responding_lawyer_id,
            accepted_response_id,
            start_date,
            status,
            last_activity_at
        ) VALUES (
            job_record.id,
            job_record.job_title,
            job_record.job_description,
            poster_profile_id,
            poster_profile_id,
            job_record.lawyer_id,
            job_record.current_active_response_id,
            CURRENT_DATE,
            'active',
            NOW()
        ) RETURNING * INTO matter_record;
        
        RAISE NOTICE 'Created matter: %', matter_record.id;
        
        -- Update job status and link to matter
        UPDATE jobs 
        SET 
            matter_id = matter_record.id,
            job_status = 'completed',
            updated_at = NOW()
        WHERE id = job_record.id;
        
        -- Add matter participant
        INSERT INTO matter_participants (
            matter_id,
            lawyer_profile_id,
            role,
            joined_via_job_id
        ) VALUES (
            matter_record.id,
            job_record.lawyer_id,
            'lead_lawyer',
            job_record.id
        );
        
        -- Update job response status to accepted if not already
        UPDATE job_responses 
        SET status = 'accepted'
        WHERE id = job_record.current_active_response_id
        AND status != 'accepted';
        
        -- Reject other active responses for this job
        UPDATE job_responses 
        SET status = 'rejected', is_active = false
        WHERE job_id = job_record.id 
        AND id != job_record.current_active_response_id
        AND is_active = true;
        
        RAISE NOTICE 'Completed processing for job: %', job_record.id;
    END LOOP;
END $$;