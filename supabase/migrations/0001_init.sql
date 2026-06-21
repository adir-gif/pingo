-- ============================================================================
-- Pingo — Milestone 1 schema, security (RLS), helper functions, and seed data.
-- Run this in the Supabase SQL editor (Dashboard -> SQL Editor -> New query).
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE throughout.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- TABLES
-- ----------------------------------------------------------------------------

-- A family = one account. The parent owns it via auth; children are rows.
create table if not exists public.families (
  id           uuid primary key default gen_random_uuid(),
  device_model text not null default 'shared' check (device_model in ('shared','separate','mixed')),
  created_at   timestamptz not null default now()
);

-- Members: the parent (with an auth login) and children (profiles, no login).
create table if not exists public.members (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references public.families(id) on delete cascade,
  role         text not null check (role in ('parent','child')),
  auth_user_id uuid references auth.users(id) on delete cascade, -- set for parent, null for child
  display_name text not null,
  age_band     text check (age_band in ('young','big')),         -- null for parent
  created_at   timestamptz not null default now()
);
create index if not exists members_family_idx on public.members(family_id);
create index if not exists members_auth_idx on public.members(auth_user_id);

-- Parent-zone PIN (hashed). Never read/written by the client directly.
create table if not exists public.parent_zone_auth (
  family_id  uuid primary key references public.families(id) on delete cascade,
  pin_hash   text,
  updated_at timestamptz not null default now()
);

-- One companion pet per child (M1). mood is celebratory|neutral — never negative.
create table if not exists public.pets (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null unique references public.members(id) on delete cascade,
  pet_type   text not null check (pet_type in ('penguin','lion','cat','dog')),
  name       text not null,
  level      int  not null default 1,
  mood       text not null default 'celebratory' check (mood in ('celebratory','neutral')),
  created_at timestamptz not null default now()
);

-- Shipped content: starter chores by age band. Read-only to all signed-in users.
create table if not exists public.task_templates (
  id        uuid primary key default gen_random_uuid(),
  age_band  text check (age_band in ('young','big')), -- null = suits both
  anchor    text not null check (anchor in ('wake','afterSchool','afternoon','dinner','bedtime','custom')),
  title     text not null,
  size_tier text not null default 'normal' check (size_tier in ('tiny','normal')),
  sort      int  not null default 0
);

-- A child's tasks (recurring or one-off).
create table if not exists public.tasks (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null references public.families(id) on delete cascade,
  member_id        uuid not null references public.members(id) on delete cascade,
  title            text not null,
  is_recurring     boolean not null default true,
  recurrence_rule  jsonb not null default '{"type":"daily"}'::jsonb,
  anchor           text not null default 'afterSchool'
                     check (anchor in ('wake','afterSchool','afternoon','dinner','bedtime','custom')),
  size_tier        text not null default 'normal' check (size_tier in ('tiny','normal')),
  requires_approval boolean not null default false,
  race_eligible    boolean not null default false,
  status           text not null default 'active' check (status in ('active','archived')),
  created_at       timestamptz not null default now()
);
create index if not exists tasks_member_idx on public.tasks(member_id);

-- The per-day set the child sees. slots is an ordered array of slot objects:
--   { task_id, title, anchor, status: 'pending'|'done' }
create table if not exists public.daily_sets (
  id                  uuid primary key default gen_random_uuid(),
  member_id           uuid not null references public.members(id) on delete cascade,
  service_date        date not null,
  slots               jsonb not null default '[]'::jsonb,
  target_size         int  not null default 3,
  completed_count     int  not null default 0,
  status              text not null default 'ACTIVE' check (status in ('EMPTY','ACTIVE','COMPLETE')),
  daily_bonus_claimed boolean not null default false,
  closed_at           timestamptz,
  created_at          timestamptz not null default now(),
  unique (member_id, service_date)
);

-- Virtual wallet per child. Written ONLY by security-definer RPCs.
create table if not exists public.wallets (
  member_id      uuid primary key references public.members(id) on delete cascade,
  balance        int not null default 0,
  lifetime_earned int not null default 0,
  pending_coins  int not null default 0,
  updated_at     timestamptz not null default now()
);

-- Ledger. Inserted ONLY by RPCs. service_date enables once-per-day idempotency.
create table if not exists public.coin_transactions (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references public.members(id) on delete cascade,
  amount       int not null,
  status       text not null default 'confirmed' check (status in ('pending','confirmed')),
  type         text not null check (type in ('task','dailyBonus','monthlyBox','spend','deposit')),
  source_id    uuid,
  service_date date,
  is_surprise  boolean not null default true,
  created_at   timestamptz not null default now()
);
create index if not exists coin_tx_member_idx on public.coin_transactions(member_id);
-- A given task can only pay out once per service day.
create unique index if not exists coin_tx_task_once
  on public.coin_transactions(member_id, source_id, service_date)
  where type = 'task';

-- The hidden economy config. Single row. NEVER exposed to the client.
create table if not exists public.reward_config (
  id                    int primary key default 1 check (id = 1),
  per_task_distribution jsonb not null,
  daily_bonus_range     jsonb not null,
  day_reset_hour        int  not null default 3,
  monthly_box           jsonb not null,
  updated_at            timestamptz not null default now()
);

-- The child's in-app savings dream.
create table if not exists public.dream_goals (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references public.members(id) on delete cascade,
  name         text not null,
  target_coins int not null default 200,
  saved_coins  int not null default 0,
  created_at   timestamptz not null default now()
);

-- Onboarding progress per child.
create table if not exists public.onboarding_state (
  member_id  uuid primary key references public.members(id) on delete cascade,
  step       text not null default 'pickPet' check (step in ('pickPet','name','dream','warmup','done')),
  completed  boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS (security definer so they can read membership without
-- tripping RLS — this also prevents recursive policy evaluation).
-- ----------------------------------------------------------------------------

-- The family id of the currently signed-in parent.
create or replace function public.my_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.members
  where auth_user_id = auth.uid() and role = 'parent'
  limit 1
$$;

-- True if the given member belongs to the caller's family.
create or replace function public.owns_member(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where id = p_member and family_id = public.my_family_id()
  )
$$;

-- ----------------------------------------------------------------------------
-- ROW-LEVEL SECURITY
-- Every table is locked. A family only ever sees its own data. Sensitive
-- writes (coins, PIN, daily-set generation) go through RPCs only.
-- ----------------------------------------------------------------------------

alter table public.families          enable row level security;
alter table public.members           enable row level security;
alter table public.parent_zone_auth  enable row level security;
alter table public.pets              enable row level security;
alter table public.task_templates    enable row level security;
alter table public.tasks             enable row level security;
alter table public.daily_sets        enable row level security;
alter table public.wallets           enable row level security;
alter table public.coin_transactions enable row level security;
alter table public.reward_config     enable row level security;
alter table public.dream_goals       enable row level security;
alter table public.onboarding_state  enable row level security;

-- families: read own; no client writes (created via ensure_family RPC).
drop policy if exists families_select on public.families;
create policy families_select on public.families
  for select using (id = public.my_family_id());

-- members: read own family; no client writes (ensure_family / create_child RPCs).
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (family_id = public.my_family_id());

-- parent_zone_auth: no client access at all (PIN via RPCs only).

-- task_templates: shipped content, readable by any signed-in user.
drop policy if exists templates_select on public.task_templates;
create policy templates_select on public.task_templates
  for select to authenticated using (true);

-- pets: full client control within the family (set during onboarding).
drop policy if exists pets_all on public.pets;
create policy pets_all on public.pets
  for all using (public.owns_member(member_id))
  with check (public.owns_member(member_id));

-- tasks: full client control within the family.
drop policy if exists tasks_all on public.tasks;
create policy tasks_all on public.tasks
  for all using (family_id = public.my_family_id())
  with check (family_id = public.my_family_id());

-- daily_sets: read only on the client; generated/mutated via RPCs.
drop policy if exists daily_sets_select on public.daily_sets;
create policy daily_sets_select on public.daily_sets
  for select using (public.owns_member(member_id));

-- wallets: read only; written by RPCs.
drop policy if exists wallets_select on public.wallets;
create policy wallets_select on public.wallets
  for select using (public.owns_member(member_id));

-- coin_transactions: read only; written by RPCs.
drop policy if exists coin_tx_select on public.coin_transactions;
create policy coin_tx_select on public.coin_transactions
  for select using (public.owns_member(member_id));

-- reward_config: NO policies => no client access. RPCs (definer) read it.

-- dream_goals: full client control within the family.
drop policy if exists dreams_all on public.dream_goals;
create policy dreams_all on public.dream_goals
  for all using (public.owns_member(member_id))
  with check (public.owns_member(member_id));

-- onboarding_state: full client control within the family.
drop policy if exists onboarding_all on public.onboarding_state;
create policy onboarding_all on public.onboarding_state
  for all using (public.owns_member(member_id))
  with check (public.owns_member(member_id));

-- ----------------------------------------------------------------------------
-- PROVISIONING RPCs
-- ----------------------------------------------------------------------------

-- Idempotently create the family + parent member for the signed-in user.
-- Called right after signup/login. Returns the family id.
create or replace function public.ensure_family(p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select family_id into v_family from public.members
  where auth_user_id = auth.uid() and role = 'parent' limit 1;

  if v_family is not null then
    return v_family;
  end if;

  insert into public.families default values returning id into v_family;

  insert into public.members (family_id, role, auth_user_id, display_name)
  values (v_family, 'parent', auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'הורה'));

  insert into public.parent_zone_auth (family_id) values (v_family)
  on conflict (family_id) do nothing;

  return v_family;
end;
$$;

-- Create a child profile (+ wallet + onboarding state) in the caller's family.
-- Returns the new child's member id.
create or replace function public.create_child(p_name text, p_age_band text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family uuid := public.my_family_id();
  v_child  uuid;
begin
  if v_family is null then
    raise exception 'no family for caller';
  end if;
  if p_age_band not in ('young','big') then
    raise exception 'invalid age band';
  end if;

  insert into public.members (family_id, role, display_name, age_band)
  values (v_family, 'child', coalesce(nullif(trim(p_name), ''), 'ילד/ה'), p_age_band)
  returning id into v_child;

  insert into public.wallets (member_id) values (v_child);
  insert into public.onboarding_state (member_id, step) values (v_child, 'pickPet');

  return v_child;
end;
$$;

-- ----------------------------------------------------------------------------
-- SEED DATA
-- ----------------------------------------------------------------------------

-- Hidden economy config (single row). Tunable here with no code change.
insert into public.reward_config (id, per_task_distribution, daily_bonus_range, day_reset_hour, monthly_box)
values (
  1,
  '[{"c":2,"p":0.50},{"c":3,"p":0.30},{"c":1,"p":0.12},{"c":5,"p":0.05},{"c":10,"p":0.02},{"c":20,"p":0.01}]'::jsonb,
  '{"min":5,"max":15}'::jsonb,
  3,
  '{"daysThreshold":20,"min":50,"max":150}'::jsonb
)
on conflict (id) do nothing;

-- Starter chore templates (Israeli household, age-banded).
insert into public.task_templates (age_band, anchor, title, size_tier, sort) values
  ('young','wake','לסדר את המיטה','normal',1),
  ('young','wake','לצחצח שיניים','tiny',2),
  ('young','afternoon','לאסוף את הצעצועים','normal',3),
  ('young','dinner','לעזור לסדר את השולחן','normal',4),
  ('young','bedtime','להכין בגדים למחר','tiny',5),
  ('big','wake','לסדר את המיטה','normal',1),
  ('big','afterSchool','שיעורי בית','normal',2),
  ('big','afterSchool','לפנות את הצלחת לכיור','tiny',3),
  ('big','afternoon','לסדר את החדר','normal',4),
  ('big','dinner','לעזור בהכנת ארוחת ערב','normal',5),
  ('big','bedtime','להוציא את הזבל','tiny',6)
on conflict do nothing;

-- ============================================================================
-- End of 0001_init.sql
-- ============================================================================
