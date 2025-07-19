-- Fix the unique constraint and update the handle_new_message function to match the actual constraint
-- Drop the existing problematic constraint and recreate it properly
DROP INDEX IF EXISTS public.message_threads_participants_subject_idx;

-- Create the correct unique constraint on the raw columns
CREATE UNIQUE INDEX message_threads_participants_subject_idx 
ON public.message_threads (participant_1_id, participant_2_id, subject);

-- Update the handle_new_message function to work with the correct constraint
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  thread_id UUID;
  sender_profile RECORD;
  recipient_profile_id UUID;
BEGIN
  -- Get sender profile for notification
  SELECT * INTO sender_profile FROM public.profiles WHERE user_id = NEW.sender_id;
  
  -- Get recipient profile ID for notification
  SELECT id INTO recipient_profile_id FROM public.profiles WHERE user_id = NEW.recipient_id;
  
  -- Find existing thread between participants with the same subject
  -- Use consistent ordering to match the unique constraint
  SELECT id INTO thread_id
  FROM public.message_threads
  WHERE participant_1_id = LEAST(NEW.sender_id, NEW.recipient_id) 
    AND participant_2_id = GREATEST(NEW.sender_id, NEW.recipient_id)
    AND subject = COALESCE(NEW.subject, '');
  
  IF thread_id IS NULL THEN
    -- Create thread with race condition handling using UPSERT
    INSERT INTO public.message_threads (
      participant_1_id, 
      participant_2_id, 
      subject,
      last_message_id, 
      last_activity
    )
    VALUES (
      LEAST(NEW.sender_id, NEW.recipient_id),
      GREATEST(NEW.sender_id, NEW.recipient_id),
      COALESCE(NEW.subject, ''),
      NEW.id, 
      NEW.created_at
    )
    ON CONFLICT (participant_1_id, participant_2_id, subject) 
    DO UPDATE SET 
      last_message_id = NEW.id, 
      last_activity = NEW.created_at,
      updated_at = NOW()
    RETURNING id INTO thread_id;
  ELSE
    -- Update existing thread
    UPDATE public.message_threads
    SET last_message_id = NEW.id, 
        last_activity = NEW.created_at,
        updated_at = NOW()
    WHERE id = thread_id;
  END IF;
  
  -- Create notification for the recipient (only if recipient profile exists)
  IF recipient_profile_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      content,
      related_id
    ) VALUES (
      recipient_profile_id,
      'new_message',
      'New Message',
      format('You have received a new message from %s %s: %s', 
             COALESCE(sender_profile.first_name, ''), 
             COALESCE(sender_profile.last_name, ''),
             COALESCE(NEW.subject, 'Message')),
      NEW.id
    );
  END IF;
  
  RETURN NEW;
END;
$function$;