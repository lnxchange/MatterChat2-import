-- Add missing foreign key relationships for profile connections

-- Add foreign key from job_distributions.member_id to profiles.id
ALTER TABLE job_distributions 
ADD CONSTRAINT job_distributions_member_id_fkey 
FOREIGN KEY (member_id) REFERENCES profiles(id);

-- Add foreign key from job_responses.lawyer_id to profiles.id  
ALTER TABLE job_responses
ADD CONSTRAINT job_responses_lawyer_id_fkey
FOREIGN KEY (lawyer_id) REFERENCES profiles(id);

-- Add foreign key from matter_participants.lawyer_profile_id to profiles.id
ALTER TABLE matter_participants
ADD CONSTRAINT matter_participants_lawyer_profile_id_fkey  
FOREIGN KEY (lawyer_profile_id) REFERENCES profiles(id);