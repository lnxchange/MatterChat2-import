-- Update the handle_new_message function to also create notifications
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS TRIGGER AS $$
DECLARE
  thread_id UUID;
  sender_profile RECORD;
BEGIN
  -- Find or create thread between participants
  SELECT id INTO thread_id
  FROM public.message_threads
  WHERE (participant_1_id = NEW.sender_id AND participant_2_id = NEW.recipient_id)
     OR (participant_1_id = NEW.recipient_id AND participant_2_id = NEW.sender_id);
  
  IF thread_id IS NULL THEN
    INSERT INTO public.message_threads (participant_1_id, participant_2_id, last_message_id, last_activity)
    VALUES (NEW.sender_id, NEW.recipient_id, NEW.id, NEW.created_at)
    RETURNING id INTO thread_id;
  ELSE
    UPDATE public.message_threads
    SET last_message_id = NEW.id, last_activity = NEW.created_at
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
$$ LANGUAGE plpgsql SECURITY DEFINER;