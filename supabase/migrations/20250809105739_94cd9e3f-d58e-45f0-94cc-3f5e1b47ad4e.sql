-- Phase 1: Security & Database Fixes - RLS Policies (corrected)
-- Enable Row Level Security where missing and add detailed policies

-- 1) expense_requests
ALTER TABLE public.expense_requests ENABLE ROW LEVEL SECURITY;

-- View: requester, job poster, matter leads, participants, admin/mod
CREATE POLICY IF NOT EXISTS "Users can view expense requests"
ON public.expense_requests
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR (requested_by = auth.uid())
  OR (
    job_id IS NOT NULL AND job_id IN (
      SELECT j.id FROM public.jobs j
      WHERE j.id = expense_requests.job_id AND j.posted_by = auth.uid()
    )
  )
  OR (
    matter_id IS NOT NULL AND (
      EXISTS (
        SELECT 1 
        FROM public.matters m 
        JOIN public.jobs j ON j.id = m.job_id
        WHERE m.id = expense_requests.matter_id
          AND (
            j.posted_by = auth.uid()
            OR auth.uid() = m.instructing_lawyer_id
            OR auth.uid() = m.responding_lawyer_id
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.matter_participants mp
        WHERE mp.matter_id = expense_requests.matter_id
          AND mp.lawyer_profile_id = auth.uid()
      )
    )
  )
);

-- Insert: requester can create when involved (poster/leads/participant) or staff
CREATE POLICY IF NOT EXISTS "Users can create their expense requests"
ON public.expense_requests
FOR INSERT
WITH CHECK (
  requested_by = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
    OR (
      job_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = expense_requests.job_id AND j.posted_by = auth.uid()
      )
    )
    OR (
      matter_id IS NOT NULL AND (
        EXISTS (
          SELECT 1 
          FROM public.matters m 
          JOIN public.jobs j ON j.id = m.job_id
          WHERE m.id = expense_requests.matter_id
            AND (
              j.posted_by = auth.uid()
              OR auth.uid() = m.instructing_lawyer_id
              OR auth.uid() = m.responding_lawyer_id
            )
        )
        OR EXISTS (
          SELECT 1 FROM public.matter_participants mp
          WHERE mp.matter_id = expense_requests.matter_id
            AND mp.lawyer_profile_id = auth.uid()
        )
      )
    )
  )
);

-- Update: requester while pending or staff
CREATE POLICY IF NOT EXISTS "Requesters or staff can update expense requests"
ON public.expense_requests
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR (requested_by = auth.uid() AND status = 'pending')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR (requested_by = auth.uid() AND status = 'pending')
);

-- No DELETE policy (intentionally omitted)


-- 2) expense_approvals
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;

-- View: related request’s requester, poster, leads, participants, staff
CREATE POLICY IF NOT EXISTS "Users can view expense approvals"
ON public.expense_approvals
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR EXISTS (
    SELECT 1 
    FROM public.expense_requests er
    LEFT JOIN public.matters m ON m.id = er.matter_id
    LEFT JOIN public.jobs j ON j.id = COALESCE(er.job_id, m.job_id)
    LEFT JOIN public.matter_participants mp ON mp.matter_id = m.id
    WHERE er.id = expense_approvals.expense_request_id
      AND (
        er.requested_by = auth.uid()
        OR j.posted_by = auth.uid()
        OR auth.uid() = m.instructing_lawyer_id
        OR auth.uid() = m.responding_lawyer_id
        OR mp.lawyer_profile_id = auth.uid()
      )
  )
);

-- Insert: approver themselves (approved_by), and must be poster or matter lead, or staff
CREATE POLICY IF NOT EXISTS "Designated approver or staff can insert approvals"
ON public.expense_approvals
FOR INSERT
WITH CHECK (
  approved_by = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
    OR EXISTS (
      SELECT 1 
      FROM public.expense_requests er
      LEFT JOIN public.matters m ON m.id = er.matter_id
      LEFT JOIN public.jobs j ON j.id = COALESCE(er.job_id, m.job_id)
      WHERE er.id = expense_approvals.expense_request_id
        AND (
          j.posted_by = auth.uid()
          OR auth.uid() = m.instructing_lawyer_id
          OR auth.uid() = m.responding_lawyer_id
        )
    )
  )
);

-- Update: approver can update while pending; staff can update any
CREATE POLICY IF NOT EXISTS "Approver can update pending approvals; staff can update any"
ON public.expense_approvals
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR (approved_by = auth.uid() AND status = 'pending')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR (approved_by = auth.uid() AND status = 'pending')
);

-- No DELETE policy (intentionally omitted)


-- 3) matter_documents
ALTER TABLE public.matter_documents ENABLE ROW LEVEL SECURITY;

-- Admins/moderators view all
CREATE POLICY IF NOT EXISTS "Admins or moderators can view all matter documents"
ON public.matter_documents
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
);

-- Participants can view when access_level = 'all_participants'
CREATE POLICY IF NOT EXISTS "Participants can view all_participants documents"
ON public.matter_documents
FOR SELECT
USING (
  access_level = 'all_participants'
  AND (
    EXISTS (
      SELECT 1
      FROM public.matters m
      JOIN public.jobs j ON j.id = m.job_id
      WHERE m.id = matter_documents.matter_id
        AND (
          j.posted_by = auth.uid()
          OR auth.uid() = m.instructing_lawyer_id
          OR auth.uid() = m.responding_lawyer_id
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.matter_participants mp
      WHERE mp.matter_id = matter_documents.matter_id
        AND mp.lawyer_profile_id = auth.uid()
    )
  )
);

-- Poster and leads for access_level = 'poster_and_leads'
CREATE POLICY IF NOT EXISTS "Poster and leads can view poster_and_leads documents"
ON public.matter_documents
FOR SELECT
USING (
  access_level = 'poster_and_leads'
  AND EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = matter_documents.matter_id
      AND (
        j.posted_by = auth.uid()
        OR auth.uid() = m.instructing_lawyer_id
        OR auth.uid() = m.responding_lawyer_id
      )
  )
);

-- Poster only for access_level = 'poster_only'
CREATE POLICY IF NOT EXISTS "Poster can view poster_only documents"
ON public.matter_documents
FOR SELECT
USING (
  access_level = 'poster_only'
  AND EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = matter_documents.matter_id
      AND j.posted_by = auth.uid()
  )
);

-- Insert: uploader must be poster or participant (or staff)
CREATE POLICY IF NOT EXISTS "Poster or participants can upload matter documents"
ON public.matter_documents
FOR INSERT
WITH CHECK (
  uploaded_by_profile_id = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
    OR EXISTS (
      SELECT 1
      FROM public.matters m
      JOIN public.jobs j ON j.id = m.job_id
      WHERE m.id = matter_documents.matter_id AND j.posted_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.matter_participants mp
      WHERE mp.matter_id = matter_documents.matter_id
        AND mp.lawyer_profile_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.matters m
      WHERE m.id = matter_documents.matter_id
        AND (auth.uid() = m.instructing_lawyer_id OR auth.uid() = m.responding_lawyer_id)
    )
  )
);

-- Update: staff, uploader, or poster
CREATE POLICY IF NOT EXISTS "Uploader, poster, or staff can update matter documents"
ON public.matter_documents
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR uploaded_by_profile_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = matter_documents.matter_id AND j.posted_by = auth.uid()
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR uploaded_by_profile_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = matter_documents.matter_id AND j.posted_by = auth.uid()
  )
);

-- Delete: staff, uploader, or poster
CREATE POLICY IF NOT EXISTS "Uploader, poster, or staff can delete matter documents"
ON public.matter_documents
FOR DELETE
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  OR uploaded_by_profile_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE m.id = matter_documents.matter_id AND j.posted_by = auth.uid()
  )
);
