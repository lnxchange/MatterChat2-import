-- Add subject field to message_threads table to support subject-based threading
ALTER TABLE public.message_threads ADD COLUMN subject text NOT NULL DEFAULT '';

-- Update the unique constraint to include subject so same users can have multiple threads with different subjects
-- First drop the existing trigger
DROP TRIGGER IF EXISTS update_message_threads_updated_at ON public.message_threads;

-- Drop existing foreign key if it exists
ALTER TABLE public.message_threads DROP CONSTRAINT IF EXISTS message_threads_last_message_id_fkey;

-- Add the subject field and create a new unique constraint
-- This allows same users to have multiple threads with different subjects
CREATE UNIQUE INDEX message_threads_participants_subject_idx 
ON public.message_threads (
  LEAST(participant_1_id, participant_2_id), 
  GREATEST(participant_1_id, participant_2_id), 
  subject
);

-- Re-add the foreign key constraint
ALTER TABLE public.message_threads 
ADD CONSTRAINT message_threads_last_message_id_fkey 
FOREIGN KEY (last_message_id) REFERENCES public.messages(id);

-- Re-add the trigger for updated_at
CREATE TRIGGER update_message_threads_updated_at
BEFORE UPDATE ON public.message_threads
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update the handle_new_message function to support subject-based threading
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  thread_id UUID;
  sender_profile RECORD;
BEGIN
  -- Find or create thread between participants with the same subject
  SELECT id INTO thread_id
  FROM public.message_threads
  WHERE ((participant_1_id = NEW.sender_id AND participant_2_id = NEW.recipient_id)
     OR (participant_1_id = NEW.recipient_id AND participant_2_id = NEW.sender_id))
    AND subject = COALESCE(NEW.subject, '');
  
  IF thread_id IS NULL THEN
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
    RETURNING id INTO thread_id;
  ELSE
    UPDATE public.message_threads
    SET last_message_id = NEW.id, 
        last_activity = NEW.created_at,
        updated_at = NOW()
    WHERE id = thread_id;
  END IF;
  
  -- Get sender profile for notification
  SELECT * INTO sender_profile FROM public.profiles WHERE user_id = NEW.sender_id;
  
  -- Create notification for the recipient
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    content,
    related_id
  ) 
  SELECT 
    profiles.id,
    'new_message',
    'New Message',
    format('You have received a new message from %s %s: %s', 
           COALESCE(sender_profile.first_name, ''), 
           COALESCE(sender_profile.last_name, ''),
           COALESCE(NEW.subject, 'Message')),
    NEW.id
  FROM public.profiles 
  WHERE user_id = NEW.recipient_id;
  
  RETURN NEW;
END;
$function$;