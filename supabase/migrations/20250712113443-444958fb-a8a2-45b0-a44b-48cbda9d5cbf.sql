-- Add payment fields to jobs table for better payment context
ALTER TABLE public.jobs 
ADD COLUMN payment_type text DEFAULT 'open_to_offer',
ADD COLUMN payment_terms text,
ADD COLUMN hourly_rate_min numeric,
ADD COLUMN hourly_rate_max numeric;

-- Update existing jobs to have proper payment_type based on existing data
UPDATE public.jobs 
SET payment_type = CASE 
  WHEN budget_range_min IS NOT NULL AND budget_range_max IS NOT NULL THEN 'fixed_price'
  ELSE 'open_to_offer'
END
WHERE payment_type = 'open_to_offer';