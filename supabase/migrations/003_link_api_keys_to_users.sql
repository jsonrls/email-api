-- Link API keys to Supabase Auth users (so we can provision automatically)
alter table public.api_keys
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists idx_api_keys_user_id on public.api_keys (user_id);

-- Enforce one key per user (optional but recommended)
create unique index if not exists idx_api_keys_user_id_unique
  on public.api_keys (user_id)
  where user_id is not null;

