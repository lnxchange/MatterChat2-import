
-- Add expenses support to jobs table
ALTER TABLE public.jobs 
ADD COLUMN expense_policy jsonb DEFAULT '{"approval_required": true, "auto_approval_limit": 0, "categories": []}'::jsonb,
ADD COLUMN estimated_expenses numeric DEFAULT 0;

-- Create job_expenses table for upfront expenses defined during job posting
CREATE TABLE public.job_expenses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  expense_type TEXT NOT NULL,
  description TEXT NOT NULL,
  estimated_amount NUMERIC NOT NULL,
  is_required BOOLEAN DEFAULT false,
  category TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create expense_requests table for post-acceptance expense requests
CREATE TABLE public.expense_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  matter_id UUID REFERENCES public.matters(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  expense_type TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT,
  receipt_url TEXT,
  request_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  justification TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create expense_approvals table for approval workflow
CREATE TABLE public.expense_approvals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  expense_request_id UUID NOT NULL REFERENCES public.expense_requests(id) ON DELETE CASCADE,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  approval_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  status TEXT NOT NULL CHECK (status IN ('approved', 'rejected')),
  notes TEXT,
  approved_amount NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add milestone percentage support to milestones table
ALTER TABLE public.milestones 
ADD COLUMN percentage NUMERIC(5,2),
ADD COLUMN milestone_type TEXT DEFAULT 'deliverable' CHECK (milestone_type IN ('deliverable', 'time_based', 'payment_only'));

-- Enable RLS on new tables
ALTER TABLE public.job_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;

-- Job expenses policies
CREATE POLICY "Users can view expenses for accessible jobs" 
ON public.job_expenses 
FOR SELECT 
USING (job_id IN (
  SELECT jobs.id FROM public.jobs 
  WHERE jobs.posted_by = auth.uid() 
  OR auth.uid() IN (
    SELECT jr.lawyer_id FROM public.job_responses jr 
    WHERE jr.job_id = jobs.id AND jr.lawyer_id IN (
      SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()
    )
  )
));

CREATE POLICY "Job posters can manage expenses for their jobs" 
ON public.job_expenses 
FOR ALL 
USING (job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid()))
WITH CHECK (job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid()));

-- Expense requests policies
CREATE POLICY "Users can view expense requests for their matters" 
ON public.expense_requests 
FOR SELECT 
USING (
  matter_id IN (
    SELECT matters.id FROM public.matters 
    WHERE matters.instructing_lawyer_id IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid())
       OR matters.responding_lawyer_id IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid())
  )
  OR job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid())
);

CREATE POLICY "Lawyers can create expense requests for their matters" 
ON public.expense_requests 
FOR INSERT 
WITH CHECK (requested_by IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Users can update their own expense requests" 
ON public.expense_requests 
FOR UPDATE 
USING (requested_by IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()));

-- Expense approvals policies
CREATE POLICY "Users can view approvals for their expense requests" 
ON public.expense_approvals 
FOR SELECT 
USING (
  expense_request_id IN (
    SELECT expense_requests.id FROM public.expense_requests 
    WHERE expense_requests.requested_by IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid())
       OR expense_requests.job_id IN (SELECT jobs.id FROM public.jobs WHERE jobs.posted_by = auth.uid())
  )
);

CREATE POLICY "Job posters can create approvals" 
ON public.expense_approvals 
FOR INSERT 
WITH CHECK (approved_by IN (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()));

-- Add update triggers
CREATE TRIGGER update_job_expenses_updated_at
BEFORE UPDATE ON public.job_expenses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_expense_requests_updated_at
BEFORE UPDATE ON public.expense_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
