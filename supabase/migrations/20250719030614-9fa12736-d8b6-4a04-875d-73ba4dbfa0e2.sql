
-- Add new fields to jobs table for payment system restructure
ALTER TABLE public.jobs 
ADD COLUMN invoice_payment_terms TEXT DEFAULT 'net_30',
ADD COLUMN milestone_breakdown_strategy TEXT DEFAULT 'single_payment_at_completion',
ADD COLUMN upfront_percentage NUMERIC(5,2);

-- Create enum constraints for better data integrity
ALTER TABLE public.jobs 
ADD CONSTRAINT jobs_invoice_payment_terms_check 
CHECK (invoice_payment_terms IN ('due_on_receipt', 'net_7', 'net_15', 'net_30', 'net_60', 'net_90'));

ALTER TABLE public.jobs 
ADD CONSTRAINT jobs_milestone_breakdown_strategy_check 
CHECK (milestone_breakdown_strategy IN ('single_payment_at_completion', '100%_upfront', 'upfront_and_completion_split', 'custom_milestones'));

-- Add constraint for upfront_percentage to be between 0 and 100
ALTER TABLE public.jobs 
ADD CONSTRAINT jobs_upfront_percentage_check 
CHECK (upfront_percentage IS NULL OR (upfront_percentage >= 0 AND upfront_percentage <= 100));

-- Update existing jobs to have default values
UPDATE public.jobs 
SET 
  invoice_payment_terms = CASE 
    WHEN payment_terms = 'Due on Receipt' THEN 'due_on_receipt'
    WHEN payment_terms LIKE '%Net 7%' THEN 'net_7'
    WHEN payment_terms LIKE '%Net 15%' THEN 'net_15'
    WHEN payment_terms LIKE '%Net 30%' THEN 'net_30'
    WHEN payment_terms LIKE '%Net 60%' THEN 'net_60'
    WHEN payment_terms LIKE '%Net 90%' THEN 'net_90'
    ELSE 'net_30'
  END,
  milestone_breakdown_strategy = CASE 
    WHEN payment_terms = '100% Upfront' THEN '100%_upfront'
    WHEN payment_terms LIKE '%50% Upfront%' THEN 'upfront_and_completion_split'
    WHEN payment_terms LIKE '%Upfront%' THEN 'upfront_and_completion_split'
    ELSE 'single_payment_at_completion'
  END,
  upfront_percentage = CASE 
    WHEN payment_terms LIKE '%50% Upfront%' THEN 50
    WHEN payment_terms LIKE '%30% Upfront%' THEN 30
    WHEN payment_terms LIKE '%25% Upfront%' THEN 25
    WHEN payment_terms = '100% Upfront' THEN 100
    ELSE NULL
  END
WHERE invoice_payment_terms IS NULL OR milestone_breakdown_strategy IS NULL;
