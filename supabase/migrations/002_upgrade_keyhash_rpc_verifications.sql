-- Upgrade existing schema:
-- 1) Store only hashed API keys (key_hash)
-- 2) Add verifications table (core product)
-- 3) Add RPC functions for quota check + atomic consume+persist
-- 4) Enable RLS and deny public access

create extension if not exists "pgcrypto";

-- 1) api_keys: add key_hash, populate from existing key, then drop raw key.
alter table public.api_keys
  add column if not exists key_hash text;

do $$
begin
  -- If raw `key` column already doesn't exist (migration partially applied),
  -- don't fail the whole script.
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'api_keys'
      and column_name = 'key'
  ) then
    update public.api_keys
    set key_hash = encode(digest(key, 'sha256'), 'hex')
    where key_hash is null;
  end if;
end $$;

do $$
begin
  -- Only mark NOT NULL if there are no nulls.
  -- (If `key` already doesn't exist, existing rows may still have key_hash = null.)
  if not exists (select 1 from public.api_keys where key_hash is null) then
    alter table public.api_keys
      alter column key_hash set not null;
  end if;
end $$;

create unique index if not exists idx_api_keys_key_hash on public.api_keys(key_hash);

-- Drop raw key after migration to key_hash (raw key should never be stored).
alter table public.api_keys
  drop column if exists key;

-- Ensure requests_used / requests_limit defaults exist for new rows.
alter table public.api_keys
  alter column requests_used set default 0;

alter table public.api_keys
  alter column requests_limit set default 1000;

-- 2) usage_logs: add status column
alter table public.usage_logs
  add column if not exists status text;

-- 3) verifications table
create table if not exists public.verifications (
  id uuid primary key default gen_random_uuid(),

  api_key_id uuid not null references public.api_keys(id) on delete cascade,

  email text not null,
  normalized_email text not null,
  domain text not null,

  status text not null,
  score numeric(3,2) not null,
  confidence text,
  reason text,

  syntax_valid boolean,
  mx_found boolean,
  disposable boolean,
  catch_all boolean,
  smtp_status text,

  created_at timestamptz not null default now()
);

create index if not exists idx_verifications_email on public.verifications(email);
create index if not exists idx_verifications_api_key on public.verifications(api_key_id);
create index if not exists idx_verifications_created_at on public.verifications(created_at);

-- 4) RLS: enable and enforce deny-public + allow service_role
alter table public.api_keys enable row level security;
alter table public.usage_logs enable row level security;
alter table public.verifications enable row level security;

-- Deny public reads/writes
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'api_keys'
      and policyname = 'api_keys_no_public'
  ) then
    create policy "api_keys_no_public"
    on public.api_keys
    for all
    to public
    using (false)
    with check (false);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'usage_logs'
      and policyname = 'usage_logs_no_public'
  ) then
    create policy "usage_logs_no_public"
    on public.usage_logs
    for all
    to public
    using (false)
    with check (false);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'verifications'
      and policyname = 'verifications_no_public'
  ) then
    create policy "verifications_no_public"
    on public.verifications
    for all
    to public
    using (false)
    with check (false);
  end if;
end $$;

-- Allow service role full access
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'api_keys'
      and policyname = 'api_keys_service_role_full'
  ) then
    create policy "api_keys_service_role_full"
    on public.api_keys
    for all
    to service_role
    using (true)
    with check (true);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'usage_logs'
      and policyname = 'usage_logs_service_role_full'
  ) then
    create policy "usage_logs_service_role_full"
    on public.usage_logs
    for all
    to service_role
    using (true)
    with check (true);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'verifications'
      and policyname = 'verifications_service_role_full'
  ) then
    create policy "verifications_service_role_full"
    on public.verifications
    for all
    to service_role
    using (true)
    with check (true);
  end if;
end $$;

-- 5) RPC: quota check (no writes)
create or replace function public.check_api_key_quota(
  p_api_key_hash text
)
returns table (
  api_key_id uuid,
  allowed boolean,
  status_code int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_used integer;
  v_limit integer;
begin
  select id, requests_used, requests_limit
    into v_id, v_used, v_limit
  from public.api_keys
  where key_hash = p_api_key_hash;

  if v_id is null then
    api_key_id := null;
    allowed := false;
    status_code := 401;
    return next;
  end if;

  if v_used >= v_limit then
    api_key_id := v_id;
    allowed := false;
    status_code := 429;
    return next;
  end if;

  api_key_id := v_id;
  allowed := true;
  status_code := 200;
  return next;
end;
$$;

-- 6) RPC: atomic consume + persist (single transaction inside Postgres)
create or replace function public.consume_api_key_and_persist_verification(
  p_api_key_hash text,
  p_endpoint text,
  p_usage_status text,
  p_verification jsonb
)
returns table (
  success boolean,
  api_key_id uuid,
  status_code int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_used integer;
  v_limit integer;
begin
  select id, requests_used, requests_limit
    into v_id, v_used, v_limit
  from public.api_keys
  where key_hash = p_api_key_hash
  for update;

  if v_id is null then
    success := false;
    api_key_id := null;
    status_code := 401;
    return next;
  end if;

  if v_used >= v_limit then
    success := false;
    api_key_id := v_id;
    status_code := 429;
    return next;
  end if;

  update public.api_keys
  set requests_used = requests_used + 1
  where id = v_id;

  insert into public.usage_logs (api_key_id, endpoint, status)
  values (v_id, p_endpoint, p_usage_status);

  if p_verification is not null then
    insert into public.verifications (
      api_key_id,
      email,
      normalized_email,
      domain,
      status,
      score,
      confidence,
      reason,
      syntax_valid,
      mx_found,
      disposable,
      catch_all,
      smtp_status
    )
    values (
      v_id,
      p_verification->>'email',
      p_verification->>'normalized_email',
      p_verification->>'domain',
      p_verification->>'status',
      (p_verification->>'score')::numeric,
      p_verification->>'confidence',
      p_verification->>'reason',
      (p_verification->'checks'->>'syntax')::boolean,
      (p_verification->'checks'->>'mx')::boolean,
      (p_verification->'checks'->>'disposable')::boolean,
      case
        when p_verification->'checks'->>'catch_all' is null then null
        else (p_verification->'checks'->>'catch_all')::boolean
      end,
      p_verification->'checks'->>'smtp'
    );
  end if;

  success := true;
  api_key_id := v_id;
  status_code := 200;
  return next;
end;
$$;

grant execute on function public.check_api_key_quota(text) to service_role;
grant execute on function public.consume_api_key_and_persist_verification(text, text, text, jsonb) to service_role;

