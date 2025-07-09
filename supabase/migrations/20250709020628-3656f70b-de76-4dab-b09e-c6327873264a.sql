-- Remove foreign key constraints on messages table that reference auth.users
-- This allows testing with mock user data

-- First, let's check what foreign key constraints exist on the messages table
-- and remove the ones that reference auth.users

ALTER TABLE public.messages 
DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;

ALTER TABLE public.messages 
DROP CONSTRAINT IF EXISTS messages_recipient_id_fkey;

-- Also remove any constraints on message_threads that reference auth.users
ALTER TABLE public.message_threads 
DROP CONSTRAINT IF EXISTS message_threads_participant_1_id_fkey;

ALTER TABLE public.message_threads 
DROP CONSTRAINT IF EXISTS message_threads_participant_2_id_fkey;