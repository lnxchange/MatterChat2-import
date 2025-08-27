-- Add counter-offer fields to job_responses table
ALTER TABLE public.job_responses 
ADD COLUMN payment_type text DEFAULT 'hourly',
ADD COLUMN fixed_price_amount numeric,
ADD COLUMN payment_terms text,
ADD COLUMN estimated_delivery_date date;