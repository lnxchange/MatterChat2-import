
-- 1) Enum for legal document types
create type public.legal_doc_type as enum ('terms_of_service', 'privacy_policy');

-- 2) Versioned legal documents table
create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  doc_type public.legal_doc_type not null,
  version text not null,                          -- e.g., "v1.0" or "2025-01"
  title text not null,                            -- e.g., "Terms of Service"
  content_md text not null,                       -- markdown content
  content_html text,                              -- optional: server-rendered HTML if you want to store it
  summary text,                                   -- optional executive summary / highlights
  change_notes text,                              -- optional editor notes
  effective_at timestamptz not null default now(),-- when the version takes effect
  published_at timestamptz,                       -- null while draft, set on publish
  is_draft boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),

  constraint legal_documents_unique_version_per_type unique (doc_type, version)
);

-- Helpful indexes for fast resolution
create index legal_documents_type_effective_idx on public.legal_documents (doc_type, effective_at desc);
create index legal_documents_published_idx on public.legal_documents (published_at);

-- 3) Acceptances table (per user, per document version)
create table public.user_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.legal_documents(id) on delete restrict,
  doc_type public.legal_doc_type not null,
  accepted_version text not null,
  accepted_at timestamptz not null default now(),
  user_agent text,
  ip_address inet,
  created_at timestamptz not null default now(),

  constraint unique_user_document_acceptance unique (user_id, document_id)
);

create index user_legal_acceptances_user_idx on public.user_legal_acceptances (user_id, doc_type, accepted_at desc);

-- 4) RLS
alter table public.legal_documents enable row level security;
alter table public.user_legal_acceptances enable row level security;

-- Public (including unauthenticated) can view published legal documents
create policy "Public can view published legal documents"
on public.legal_documents
for select
using ((published_at is not null) and (is_draft = false));

-- Admins can manage legal documents (create/edit/publish/delete)
create policy "Admins can manage legal documents"
on public.legal_documents
for all
using (has_role(auth.uid(), 'admin'::app_role))
with check (has_role(auth.uid(), 'admin'::app_role));

-- Users can view their own acceptances; admins/moderators can view all
create policy "Users can view their own legal acceptances"
on public.user_legal_acceptances
for select
using (
  (user_id = auth.uid())
  or has_role(auth.uid(), 'admin'::app_role)
  or has_role(auth.uid(), 'moderator'::app_role)
);

-- Users can record acceptance for themselves of published docs; admins can insert on behalf of users
create policy "Users can record acceptance for published docs"
on public.user_legal_acceptances
for insert
with check (
  (
    user_id = auth.uid()
    and document_id in (select id from public.legal_documents where published_at is not null and is_draft = false)
  )
  or has_role(auth.uid(), 'admin'::app_role)
);

-- No UPDATE/DELETE policies to preserve audit trail

-- 5) Prevent deleting published legal documents
create or replace function public.prevent_delete_published_legal_doc()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if old.published_at is not null and coalesce(old.is_draft, false) = false then
    raise exception 'Published legal documents cannot be deleted';
  end if;
  return old;
end;
$$;

create trigger trg_prevent_delete_published_legal_doc
before delete on public.legal_documents
for each row execute function public.prevent_delete_published_legal_doc();

-- 6) Set audit fields (created_by/updated_by and updated_at)
create or replace function public.set_legal_documents_audit_fields()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if tg_op = 'INSERT' then
    if new.created_by is null then new.created_by := auth.uid(); end if;
    if new.updated_by is null then new.updated_by := new.created_by; end if;
    new.updated_at := now();
  elsif tg_op = 'UPDATE' then
    new.updated_by := auth.uid();
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger trg_set_legal_documents_audit_fields
before insert or update on public.legal_documents
for each row execute function public.set_legal_documents_audit_fields();

-- 7) Helper function to resolve the "current" document by type and as-of date
create or replace function public.get_current_legal_document(
  p_doc_type public.legal_doc_type,
  p_as_of timestamptz default now()
)
returns public.legal_documents
language sql
stable
security definer
set search_path to ''
as $$
  select ld.*
  from public.legal_documents ld
  where ld.doc_type = p_doc_type
    and coalesce(ld.is_draft, false) = false
    and ld.published_at is not null
    and ld.effective_at <= p_as_of
  order by ld.effective_at desc, ld.published_at desc, ld.created_at desc
  limit 1;
$$;

-- 8) Helper function to record acceptance (with optional IP/UA) and log an event
create or replace function public.record_legal_acceptance(
  p_document_id uuid,
  p_user_agent text default null,
  p_ip inet default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_doc public.legal_documents%rowtype;
  v_id uuid;
begin
  select * into v_doc from public.legal_documents where id = p_document_id;
  if not found then
    raise exception 'Document not found';
  end if;

  if v_doc.is_draft or v_doc.published_at is null then
    raise exception 'Cannot accept an unpublished document';
  end if;

  insert into public.user_legal_acceptances (user_id, document_id, doc_type, accepted_version, user_agent, ip_address)
  values (auth.uid(), p_document_id, v_doc.doc_type, v_doc.version, p_user_agent, p_ip)
  on conflict (user_id, document_id) do update
    set accepted_at = now(),
        user_agent = coalesce(excluded.user_agent, public.user_legal_acceptances.user_agent),
        ip_address = coalesce(excluded.ip_address, public.user_legal_acceptances.ip_address)
  returning id into v_id;

  perform public.log_security_event(
    auth.uid(),
    'legal_acceptance',
    jsonb_build_object('document_id', p_document_id, 'doc_type', v_doc.doc_type, 'version', v_doc.version),
    p_ip,
    p_user_agent,
    null,
    10
  );

  return v_id;
end;
$$;
