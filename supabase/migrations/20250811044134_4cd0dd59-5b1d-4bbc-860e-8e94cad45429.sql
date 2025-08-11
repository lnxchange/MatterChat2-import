-- Create or replace RPC to fetch initial job attachments for a matter
CREATE OR REPLACE FUNCTION public.get_job_initial_attachments(p_matter_id uuid)
 RETURNS TABLE(id uuid, file_name text, file_type text, file_size integer, uploaded_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

-- Create or replace RPC to fetch a legal document effective at a specific time
CREATE OR REPLACE FUNCTION public.get_legal_document_at(p_doc_type text, p_at timestamp with time zone)
 RETURNS legal_documents
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select ld.*
  from legal_documents ld
  where ld.doc_type::text = p_doc_type
    and ld.is_draft = false
    and coalesce(ld.effective_at, ld.published_at) <= p_at
  order by coalesce(ld.effective_at, ld.published_at) desc, ld.created_at desc
  limit 1;
$function$;