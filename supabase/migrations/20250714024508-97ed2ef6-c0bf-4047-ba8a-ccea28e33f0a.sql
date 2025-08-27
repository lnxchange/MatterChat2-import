-- Add original_profile_picture column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN original_profile_picture TEXT;