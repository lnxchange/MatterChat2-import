
-- 1) Add email MIME types to the allowed registry (idempotent)
insert into public.allowed_file_types (mime_type, category, max_size_mb, requires_approval)
values
  ('message/rfc822', 'email', 25, false),
  ('application/vnd.ms-outlook', 'email', 25, false)
on conflict (mime_type) do nothing;

-- 2) Store global max upload size in app_settings (25MB) with upsert
-- Ensure unique index on key to support upsert
create unique index if not exists app_settings_key_unique on public.app_settings(key);

insert into public.app_settings (key, value)
values ('uploads.max_file_size_mb', jsonb_build_object('value', 25))
on conflict (key)
do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();

-- 3) Harden allowed_file_types with RLS: admins manage; everyone authenticated can read
alter table public.allowed_file_types enable row level security;

drop policy if exists "Admins manage allowed_file_types" on public.allowed_file_types;
create policy "Admins manage allowed_file_types"
on public.allowed_file_types
for all
to authenticated
using (public.has_role(auth.uid(), 'admin'::app_role))
with check (public.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists "Authenticated can read allowed_file_types" on public.allowed_file_types;
create policy "Authenticated can read allowed_file_types"
on public.allowed_file_types
for select
to authenticated
using (true);

-- 4) Defaults and validation for message_attachments

-- 4a) Default retention for matter-linked attachments and default confidentiality if missing
create or replace function public.set_message_attachment_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.matter_id is not null) and new.retention_category is null then
    new.retention_category := 'matter_completion';
  end if;
  if new.confidentiality_level is null then
    new.confidentiality_level := 'confidential';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_message_attachments_defaults on public.message_attachments;
create trigger trg_message_attachments_defaults
before insert on public.message_attachments
for each row execute function public.set_message_attachment_defaults();

-- 4b) Validate size ≤ global/app type limits and ensure allowed MIME types (when provided)
create or replace function public.validate_message_attachment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_global_mb int := 25;
  v_type_mb int;
  v_mime text := new.mime_type;
  v_limit_mb int;
begin
  -- Load global limit from app_settings if present
  select coalesce((value->>'value')::int, 25)
  into v_global_mb
  from public.app_settings
  where key = 'uploads.max_file_size_mb'
  limit 1;

  -- MIME type must be registered if provided
  if v_mime is not null then
    select max_size_mb into v_type_mb
    from public.allowed_file_types
    where mime_type = v_mime;

    if v_type_mb is null then
      raise exception 'File type % is not allowed', v_mime;
    end if;
  end if;

  -- Determine effective limit (type-specific if smaller than global)
  v_limit_mb := coalesce(least(coalesce(v_type_mb, v_global_mb), v_global_mb), v_global_mb);

  if new.file_size is not null and new.file_size > (v_limit_mb * 1024 * 1024) then
    raise exception 'Attachment exceeds maximum size of % MB', v_limit_mb;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_message_attachments_validate on public.message_attachments;
create trigger trg_message_attachments_validate
before insert or update on public.message_attachments
for each row execute function public.validate_message_attachment();
