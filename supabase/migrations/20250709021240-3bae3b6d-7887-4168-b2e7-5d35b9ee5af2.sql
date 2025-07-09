-- Reinstate foreign key constraints for proper data integrity and security

-- Add foreign key constraints back to messages table
ALTER TABLE public.messages 
ADD CONSTRAINT messages_sender_id_fkey 
FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.messages 
ADD CONSTRAINT messages_recipient_id_fkey 
FOREIGN KEY (recipient_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add foreign key constraints back to message_threads table
ALTER TABLE public.message_threads 
ADD CONSTRAINT message_threads_participant_1_id_fkey 
FOREIGN KEY (participant_1_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.message_threads 
ADD CONSTRAINT message_threads_participant_2_id_fkey 
FOREIGN KEY (participant_2_id) REFERENCES auth.users(id) ON DELETE CASCADE;