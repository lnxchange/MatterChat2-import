-- Create the matter for the accepted Nightwatchman Employment Agreement job
INSERT INTO public.matters (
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
  '201331f5-6758-4f7b-8918-2551f6063303',
  'Nightwatchman Employment Agreement',
  'Review new employment agreement for night watchman role',
  '15dc2e00-7c65-4662-b1cb-7e4c219d5eac',
  '15dc2e00-7c65-4662-b1cb-7e4c219d5eac',
  '417fdfb2-b992-498d-bf05-d773b3939aef',
  'ff45c1af-0347-47f6-aa34-56342e764013',
  '2025-08-07',
  'active',
  NOW()
);

-- Update the job to link to the matter and mark as completed
UPDATE public.jobs 
SET matter_id = (
  SELECT id FROM public.matters 
  WHERE job_id = '201331f5-6758-4f7b-8918-2551f6063303'
), job_status = 'completed'
WHERE id = '201331f5-6758-4f7b-8918-2551f6063303';

-- Add the lawyer to matter participants
INSERT INTO public.matter_participants (
  matter_id,
  lawyer_profile_id,
  role,
  joined_via_job_id
) VALUES (
  (SELECT id FROM public.matters WHERE job_id = '201331f5-6758-4f7b-8918-2551f6063303'),
  '417fdfb2-b992-498d-bf05-d773b3939aef',
  'lead_lawyer',
  '201331f5-6758-4f7b-8918-2551f6063303'
);

-- Update the job response status to accepted
UPDATE public.job_responses 
SET status = 'accepted' 
WHERE id = 'ff45c1af-0347-47f6-aa34-56342e764013';