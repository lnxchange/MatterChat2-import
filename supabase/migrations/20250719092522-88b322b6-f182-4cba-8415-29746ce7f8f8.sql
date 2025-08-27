-- Data migration script to update existing jobs for the new schema structure
-- This script addresses missing/null values that may cause issues with the new requirements

-- First, let's update any null values that might cause issues
UPDATE public.jobs SET 
  -- Set default values for new fields that might be null
  milestone_breakdown_strategy = COALESCE(milestone_breakdown_strategy, 'single_payment_at_completion'),
  invoice_payment_terms = COALESCE(invoice_payment_terms, 'net_30'),
  estimated_expenses = COALESCE(estimated_expenses, 0),
  expense_policy = COALESCE(expense_policy, '{"categories": [], "approval_required": true, "auto_approval_limit": 0}'::jsonb),
  
  -- Ensure payment fields are consistent
  payment_type = CASE 
    WHEN payment_type IS NULL OR payment_type = '' THEN 'open_to_offer'
    ELSE payment_type
  END,
  
  -- Set default urgency and complexity if null
  urgency_level = COALESCE(urgency_level, 'medium'),
  matter_complexity = COALESCE(matter_complexity, 'moderate'),
  confidentiality_level = COALESCE(confidentiality_level, 'medium'),
  
  -- Ensure status is set
  job_status = COALESCE(job_status, 'posted'),
  
  -- Update timestamps if needed
  updated_at = CASE 
    WHEN updated_at IS NULL THEN now()
    ELSE updated_at
  END
WHERE 
  -- Only update records that need updating
  (milestone_breakdown_strategy IS NULL 
   OR invoice_payment_terms IS NULL 
   OR estimated_expenses IS NULL 
   OR expense_policy IS NULL 
   OR payment_type IS NULL 
   OR payment_type = ''
   OR urgency_level IS NULL
   OR matter_complexity IS NULL
   OR confidentiality_level IS NULL
   OR job_status IS NULL
   OR updated_at IS NULL);

-- Create default milestones for existing fixed-price jobs that don't have any
INSERT INTO public.milestones (job_id, title, description, amount, milestone_type, order_index, percentage)
SELECT 
  j.id,
  'Project Completion',
  'Final deliverable and project completion',
  COALESCE(j.fixed_budget, 0),
  'deliverable',
  1,
  100.0
FROM public.jobs j
LEFT JOIN public.milestones m ON j.id = m.job_id
WHERE j.payment_type = 'fixed_price' 
  AND j.fixed_budget IS NOT NULL 
  AND j.fixed_budget > 0
  AND m.id IS NULL;

-- Log the migration
INSERT INTO public.security_logs (
  user_id, 
  event_type, 
  event_details, 
  risk_score
) VALUES (
  (SELECT id FROM auth.users WHERE email = 'system@migration' LIMIT 1),
  'data_migration',
  jsonb_build_object(
    'migration_type', 'job_schema_update',
    'description', 'Updated existing jobs to comply with new schema structure',
    'timestamp', now()
  ),
  10
);