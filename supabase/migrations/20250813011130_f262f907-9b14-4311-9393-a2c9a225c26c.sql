
-- 1) Message attachments table with legal/compliance and security metadata
create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  -- When message relates to a matter, we store here and may route to matter-documents
  matter_id uuid references public.matters(id),
  -- Storage details
  bucket text not null default 'message-attachments',
  file_path text not null, -- path inside the bucket
  file_name text not null,
  mime_type text,
  file_size integer,
  uploaded_by_user_id uuid not null,
  -- Legal privilege protection
  privilege_claimed boolean not null default false,
  privilege_type text check (privilege_type in ('legal_advice','litigation','settlement','client_communication')),
  -- Classification, retention, confidentiality
  document_classification text check (document_classification in (
    'contract_draft','legal_advice','client_communication',
    'court_document','evidence','internal_memo','other'
  )),
  retention_category text check (retention_category in ('permanent','7_years','3_years','matter_completion')),
  confidentiality_level text not null default 'confidential'
    check (confidentiality_level in ('public','confidential','privileged','restricted')),
  -- Collaboration flags (no FK for now to keep migration non-blocking)
  guild_collaboration_id uuid,
  client_visible boolean not null default false,
  white_labeled boolean not null default false,
  professional_standard_compliance jsonb not null default jsonb_build_object(
    'reviewed', false,
    'approved_by', null,
    'compliance_notes', null
  ),
  -- File security
  virus_scan_status text not null default 'pending'
    check (virus_scan_status in ('pending','clean','infected','failed')),
  virus_scan_date timestamptz,
  encryption_status text not null default 'at_rest'
    check (encryption_status in ('none','at_rest','end_to_end')),
  -- Timestamps
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Uniqueness guard against dupe registrations of same object
  constraint uq_message_attachments_bucket_path unique (bucket, file_path)
);

-- Keep updated_at fresh on updates
drop trigger if exists trg_message_attachments_touch on public.message_attachments;
create trigger trg_message_attachments_touch
before update on public.message_attachments
for each row execute function public.update_updated_at_column();

-- Helpful indexes
create index if not exists idx_message_attachments_message_id on public.message_attachments(message_id);
create index if not exists idx_message_attachments_matter_id on public.message_attachments(matter_id);
create index if not exists idx_message_attachments_uploader on public.message_attachments(uploaded_by_user_id);
create index if not exists idx_message_attachments_privilege on public.message_attachments(privilege_claimed);

alter table public.message_attachments enable row level security;

-- 2) Minimal conflict registry + helper functions (SECURITY DEFINER to avoid RLS recursion in policies)
create table if not exists public.matter_conflicts (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references public.matters(id) on delete cascade,
  conflicted_user_id uuid not null,
  conflict_type text not null default 'other'
    check (conflict_type in ('current_client','former_client','firm_conflict','other')),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid
);

alter table public.matter_conflicts enable row level security;

-- Admins manage conflicts
drop policy if exists "Admins manage matter_conflicts" on public.matter_conflicts;
create policy "Admins manage matter_conflicts"
on public.matter_conflicts
for all
to authenticated
using (public.has_role(auth.uid(), 'admin'::app_role))
with check (public.has_role(auth.uid(), 'admin'::app_role));

-- Helper: check message participation
create or replace function public.user_has_message_participation(p_message_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.messages m
    where m.id = p_message_id
      and (m.sender_id = p_user_id or m.recipient_id = p_user_id)
  );
$$;

-- Helper: check matter access (poster, instructing/responding, or participants)
create or replace function public.user_has_matter_access(p_matter_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matters mm
    join public.jobs jj on jj.id = mm.job_id
    left join public.matter_participants mp on mp.matter_id = mm.id
    where mm.id = p_matter_id
      and (
        jj.posted_by = p_user_id
        or mm.instructing_lawyer_id = p_user_id
        or mm.responding_lawyer_id = p_user_id
        or mp.lawyer_profile_id = p_user_id
      )
  );
$$;

-- Helper: check matter conflict
create or replace function public.user_has_matter_conflict(p_matter_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matter_conflicts mc
    where mc.matter_id = p_matter_id
      and mc.conflicted_user_id = p_user_id
  );
$$;

-- 3) RLS policies for message_attachments

-- SELECT: must be a message participant AND (no privilege claimed or not conflicted); if matter_id present, must also have matter access
drop policy if exists "Read attachments when authorized" on public.message_attachments;
create policy "Read attachments when authorized"
on public.message_attachments
for select
to authenticated
using (
  public.user_has_message_participation(message_id, auth.uid())
  and (
    privilege_claimed = false
    or not public.user_has_matter_conflict(matter_id, auth.uid())
  )
  and (
    matter_id is null
    or public.user_has_matter_access(matter_id, auth.uid())
  )
);

-- INSERT: only participants can attach; matter gate if present; must be uploader
drop policy if exists "Insert attachments by participants" on public.message_attachments;
create policy "Insert attachments by participants"
on public.message_attachments
for insert
to authenticated
with check (
  uploaded_by_user_id = auth.uid()
  and public.user_has_message_participation(message_id, auth.uid())
  and (
    matter_id is null
    or public.user_has_matter_access(matter_id, auth.uid())
  )
);

-- UPDATE: uploader or admin can update metadata
drop policy if exists "Update attachments by uploader or admin" on public.message_attachments;
create policy "Update attachments by uploader or admin"
on public.message_attachments
for update
to authenticated
using (uploaded_by_user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::app_role))
with check (uploaded_by_user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::app_role));

-- DELETE: uploader or admin can delete
drop policy if exists "Delete attachments by uploader or admin" on public.message_attachments;
create policy "Delete attachments by uploader or admin"
on public.message_attachments
for delete
to authenticated
using (uploaded_by_user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::app_role));

-- 4) Allowed file types registry (optional governance)
create table if not exists public.allowed_file_types (
  mime_type text primary key,
  category text not null,
  max_size_mb integer default 50,
  requires_approval boolean default false
);

insert into public.allowed_file_types (mime_type, category, max_size_mb) values
  ('application/pdf', 'document', 25),
  ('application/msword', 'document', 25),
  ('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'document', 25),
  ('image/jpeg', 'image', 10),
  ('image/png', 'image', 10),
  ('text/plain', 'text', 5)
on conflict (mime_type) do nothing;

-- 5) Attachment access audit + logger
create table if not exists public.attachment_access_log (
  id uuid primary key default gen_random_uuid(),
  attachment_id uuid not null references public.message_attachments(id) on delete cascade,
  accessed_by_user_id uuid not null,
  access_type text not null check (access_type in ('view','download','share','delete')),
  ip_address inet,
  user_agent text,
  matter_context uuid references public.matters(id),
  created_at timestamptz not null default now()
);

alter table public.attachment_access_log enable row level security;

-- Only admins can read logs
drop policy if exists "Admins can read attachment access logs" on public.attachment_access_log;
create policy "Admins can read attachment access logs"
on public.attachment_access_log
for select
to authenticated
using (public.has_role(auth.uid(), 'admin'::app_role));

-- Any authenticated insert via function or app
drop policy if exists "Authenticated can insert access logs" on public.attachment_access_log;
create policy "Authenticated can insert access logs"
on public.attachment_access_log
for insert
to authenticated
with check (true);

create or replace function public.log_attachment_access(
  attachment_uuid uuid,
  access_type_param text,
  ip_addr inet default null,
  user_agent_param text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  log_id uuid;
  matter_ctx uuid;
begin
  select ma.matter_id into matter_ctx
  from public.message_attachments ma
  where ma.id = attachment_uuid;

  insert into public.attachment_access_log (
    attachment_id,
    accessed_by_user_id,
    access_type,
    ip_address,
    user_agent,
    matter_context
  ) values (
    attachment_uuid,
    auth.uid(),
    access_type_param,
    ip_addr,
    user_agent_param,
    matter_ctx
  ) returning id into log_id;

  return log_id;
end;
$$;

-- 6) Private bucket for non-matter message attachments and restrictive storage RLS
insert into storage.buckets (id, name, public)
values ('message-attachments','message-attachments', false)
on conflict (id) do nothing;

-- READ: only if an authorized participant and (virus clean OR they are the uploader)
drop policy if exists "Read message attachments when authorized" on storage.objects;
create policy "Read message attachments when authorized"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'message-attachments'
  and exists (
    select 1
    from public.message_attachments ma
    join public.messages m on m.id = ma.message_id
    where ma.bucket = storage.objects.bucket_id
      and ma.file_path = storage.objects.name
      and (
        ma.virus_scan_status = 'clean'
        or ma.uploaded_by_user_id = auth.uid()
      )
      and public.user_has_message_participation(ma.message_id, auth.uid())
      and (
        ma.privilege_claimed = false
        or not public.user_has_matter_conflict(ma.matter_id, auth.uid())
      )
      and (
        ma.matter_id is null
        or public.user_has_matter_access(ma.matter_id, auth.uid())
      )
  )
);

-- INSERT (upload): allow participant to upload if object path starts with a message UUID they participate in
-- Example path convention: {message_id}/{filename}
drop policy if exists "Upload message attachments by participants" on storage.objects;
create policy "Upload message attachments by participants"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'message-attachments'
  and (
    -- Ensure first path segment is a UUID and the user participates in that message
    (regexp_match(name, '^[0-9a-fA-F-]{36}/') is not null)
    and exists (
      select 1
      from public.messages m
      where m.id = (split_part(name, '/', 1))::uuid
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    )
  )
);

-- UPDATE/DELETE: restrict to uploader via join to message_attachments
drop policy if exists "Maintain or remove own message attachments" on storage.objects;
create policy "Maintain or remove own message attachments"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'message-attachments'
  and exists (
    select 1
    from public.message_attachments ma
    where ma.bucket = storage.objects.bucket_id
      and ma.file_path = storage.objects.name
      and (ma.uploaded_by_user_id = auth.uid() or public.has_role(auth.uid(),'admin'::app_role))
  )
)
with check (
  bucket_id = 'message-attachments'
  and exists (
    select 1
    from public.message_attachments ma
    where ma.bucket = storage.objects.bucket_id
      and ma.file_path = storage.objects.name
      and (ma.uploaded_by_user_id = auth.uid() or public.has_role(auth.uid(),'admin'::app_role))
  )
);
