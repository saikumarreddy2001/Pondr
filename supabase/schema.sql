-- Pondr database schema
-- Run this in the Supabase SQL editor (or `supabase db push` if using CLI).

-- ============================================================
-- Extensions
-- ============================================================
create extension if not exists "pgcrypto";

-- ============================================================
-- Users profile
-- ============================================================
create table if not exists public.users_profile (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  avatar_url text,
  ai_personality text not null default 'coach',
  voice_speed float not null default 1.0,
  streak_count int not null default 0,
  total_sessions int not null default 0,
  created_at timestamptz not null default now()
);

-- Auto-create a profile row when a new auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users_profile (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ============================================================
-- Sessions
-- ============================================================
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users_profile(id) on delete cascade,
  title text,
  category text not null default 'other',
  status text not null default 'active',
  duration_seconds int not null default 0,
  message_count int not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists sessions_user_id_idx on public.sessions(user_id);
create index if not exists sessions_created_at_idx on public.sessions(created_at desc);

-- ============================================================
-- Messages
-- ============================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  audio_url text,
  created_at timestamptz not null default now()
);

create index if not exists messages_session_id_idx on public.messages(session_id);
create index if not exists messages_created_at_idx on public.messages(created_at);

-- ============================================================
-- Action plans
-- ============================================================
create table if not exists public.action_plans (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.users_profile(id) on delete cascade,
  title text not null,
  summary text not null,
  key_insights jsonb not null default '[]'::jsonb,
  blind_spots jsonb not null default '[]'::jsonb,
  action_steps jsonb not null default '[]'::jsonb,
  next_review date,
  success_metric text,
  created_at timestamptz not null default now()
);

create index if not exists action_plans_user_id_idx on public.action_plans(user_id);
create index if not exists action_plans_session_id_idx on public.action_plans(session_id);

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.users_profile enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.action_plans enable row level security;

-- users_profile policies
drop policy if exists "Own profile readable" on public.users_profile;
create policy "Own profile readable"
on public.users_profile for select
using (auth.uid() = id);

drop policy if exists "Own profile upsert" on public.users_profile;
create policy "Own profile upsert"
on public.users_profile for insert
with check (auth.uid() = id);

drop policy if exists "Own profile updatable" on public.users_profile;
create policy "Own profile updatable"
on public.users_profile for update
using (auth.uid() = id)
with check (auth.uid() = id);

-- sessions policies
drop policy if exists "Own sessions select" on public.sessions;
create policy "Own sessions select"
on public.sessions for select
using (auth.uid() = user_id);

drop policy if exists "Own sessions insert" on public.sessions;
create policy "Own sessions insert"
on public.sessions for insert
with check (auth.uid() = user_id);

drop policy if exists "Own sessions update" on public.sessions;
create policy "Own sessions update"
on public.sessions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Own sessions delete" on public.sessions;
create policy "Own sessions delete"
on public.sessions for delete
using (auth.uid() = user_id);

-- messages policies (via session ownership)
drop policy if exists "Messages of own sessions" on public.messages;
create policy "Messages of own sessions"
on public.messages for all
using (
  exists (select 1 from public.sessions s where s.id = messages.session_id and s.user_id = auth.uid())
)
with check (
  exists (select 1 from public.sessions s where s.id = messages.session_id and s.user_id = auth.uid())
);

-- action_plans policies
drop policy if exists "Own action plans" on public.action_plans;
create policy "Own action plans"
on public.action_plans for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
