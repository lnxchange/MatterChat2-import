-- 1) Securely fetch initial attachments from the job at the root of this matter
-- Only returns rows if the caller is the job poster OR the instructing/responding lawyer on this matter
create or replace function public.get_job_initial_attachments(p_matter_id uuid)
returns table(
  id uuid,
  file_name text,
  file_type text,
  file_size integer,
  uploaded_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select jd.id, jd.file_name, jd.file_type, jd.file_size, jd.uploaded_at
  from job_documents jd
  join jobs j on j.id = jd.job_id
  join matters m on m.job_id = j.id
  where m.id = p_matter_id
    and (
      j.posted_by = auth.uid()
      or m.instructing_lawyer_id = auth.uid()
      or m.responding_lawyer_id = auth.uid()
    )
  order by jd.uploaded_at asc, jd.file_name asc;
$$;

-- 2) Fetch the legal document version in force at a given time
-- Note: doc_type is stored as an enum; we compare via ::text for flexibility
create or replace function public.get_legal_document_at(p_doc_type text, p_at timestamptz)
returns legal_documents
language sql
stable
security definer
set search_path = public
as $$
  select ld.*
  from legal_documents ld
  where ld.doc_type::text = p_doc_type
    and ld.is_draft = false
    and coalesce(ld.effective_at, ld.published_at) <= p_at
  order by coalesce(ld.effective_at, ld.published_at) desc, ld.created_at desc
  limit 1;
$$;