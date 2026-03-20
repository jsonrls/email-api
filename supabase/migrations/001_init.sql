create extension if not exists "pgcrypto";

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  email text not null,
  created_at timestamptz not null default now(),
  requests_used integer not null default 0 check (requests_used >= 0),
  requests_limit integer not null default 1000 check (requests_limit > 0)
);

create index if not exists idx_api_keys_email on public.api_keys (email);

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  endpoint text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_logs_api_key_id on public.usage_logs (api_key_id);
create index if not exists idx_usage_logs_created_at on public.usage_logs (created_at);
create index if not exists idx_usage_logs_api_key_id_created_at
  on public.usage_logs (api_key_id, created_at);
