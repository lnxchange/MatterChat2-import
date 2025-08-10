-- Add client payment confirmation timestamp to timesheets
ALTER TABLE public.timesheets
ADD COLUMN IF NOT EXISTS client_payment_confirmed_at TIMESTAMPTZ NULL;

-- Helpful index for filtering/ordering by confirmation time
CREATE INDEX IF NOT EXISTS idx_timesheets_client_payment_confirmed_at
  ON public.timesheets (client_payment_confirmed_at);
