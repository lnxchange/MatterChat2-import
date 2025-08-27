-- Add client payment confirmation field to milestones for UI filtering
ALTER TABLE public.matter_milestones
ADD COLUMN IF NOT EXISTS client_payment_confirmed_at TIMESTAMPTZ NULL;