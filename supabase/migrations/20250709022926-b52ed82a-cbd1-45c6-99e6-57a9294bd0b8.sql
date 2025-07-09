-- Remove professional indemnity details field and add new profile fields
ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS professional_indemnity_details;

-- Add new profile fields
ALTER TABLE public.profiles 
ADD COLUMN about_me TEXT,
ADD COLUMN work_specialties TEXT,
ADD COLUMN education TEXT,
ADD COLUMN interests TEXT,
ADD COLUMN achievements TEXT;