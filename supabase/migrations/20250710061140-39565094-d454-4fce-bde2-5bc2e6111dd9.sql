-- Job Responses Table
CREATE TABLE public.job_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
    lawyer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    proposed_rate DECIMAL(10,2),
    estimated_hours INTEGER,
    proposed_start_date DATE,
    counter_terms TEXT,
    special_requirements TEXT,
    status TEXT DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'accepted', 'rejected', 'withdrawn')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Matters Table (Active Projects)
CREATE TABLE public.matters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
    instructing_lawyer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    responding_lawyer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    accepted_response_id UUID REFERENCES public.job_responses(id),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled', 'disputed')),
    start_date DATE,
    estimated_completion_date DATE,
    actual_completion_date DATE,
    final_amount DECIMAL(10,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Payment Milestones Table
CREATE TABLE public.payment_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID REFERENCES public.matters(id) ON DELETE CASCADE,
    milestone_type TEXT CHECK (milestone_type IN ('upfront', 'hourly', 'deliverable', 'completion')),
    description TEXT,
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'due', 'paid', 'overdue', 'cancelled')),
    stripe_payment_intent_id TEXT,
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Time Entries Table
CREATE TABLE public.time_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID REFERENCES public.matters(id) ON DELETE CASCADE,
    lawyer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    hours DECIMAL(4,2) NOT NULL,
    description TEXT NOT NULL,
    date DATE NOT NULL,
    hourly_rate DECIMAL(10,2) NOT NULL,
    approved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Notifications Table
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL,
    related_id UUID,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Job Responses Policies
CREATE POLICY "Users can view job responses for their jobs or their own responses" ON public.job_responses
    FOR SELECT USING (
        lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) OR 
        auth.uid() IN (SELECT posted_by FROM public.jobs WHERE id = job_id)
    );

CREATE POLICY "Users can create responses to jobs" ON public.job_responses
    FOR INSERT WITH CHECK (lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can update their own responses" ON public.job_responses
    FOR UPDATE USING (lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Matters Policies
CREATE POLICY "Users can view matters they are involved in" ON public.matters
    FOR SELECT USING (
        instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) OR 
        responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can create matters" ON public.matters
    FOR INSERT WITH CHECK (
        instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) OR 
        responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can update matters they are involved in" ON public.matters
    FOR UPDATE USING (
        instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) OR 
        responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    );

-- Payment Milestones Policies
CREATE POLICY "Users can view milestones for their matters" ON public.payment_milestones
    FOR SELECT USING (
        matter_id IN (
            SELECT id FROM public.matters 
            WHERE instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) 
               OR responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
        )
    );

CREATE POLICY "Users can create milestones for their matters" ON public.payment_milestones
    FOR INSERT WITH CHECK (
        matter_id IN (
            SELECT id FROM public.matters 
            WHERE instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) 
               OR responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
        )
    );

CREATE POLICY "Users can update milestones for their matters" ON public.payment_milestones
    FOR UPDATE USING (
        matter_id IN (
            SELECT id FROM public.matters 
            WHERE instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) 
               OR responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
        )
    );

-- Time Entries Policies
CREATE POLICY "Users can view time entries for their matters" ON public.time_entries
    FOR SELECT USING (
        matter_id IN (
            SELECT id FROM public.matters 
            WHERE instructing_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) 
               OR responding_lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
        )
    );

CREATE POLICY "Users can create their own time entries" ON public.time_entries
    FOR INSERT WITH CHECK (lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can update their own time entries" ON public.time_entries
    FOR UPDATE USING (lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Notifications Policies
CREATE POLICY "Users can view their own notifications" ON public.notifications
    FOR SELECT USING (user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can create notifications" ON public.notifications
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" ON public.notifications
    FOR UPDATE USING (user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Add update triggers
CREATE TRIGGER update_job_responses_updated_at
    BEFORE UPDATE ON public.job_responses
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_matters_updated_at
    BEFORE UPDATE ON public.matters
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payment_milestones_updated_at
    BEFORE UPDATE ON public.payment_milestones
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_time_entries_updated_at
    BEFORE UPDATE ON public.time_entries
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();