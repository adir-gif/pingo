-- ============================================================================
-- Pingo — Parent PIN functions (hashing via pgcrypto bcrypt).
-- Run AFTER 0001_init.sql.
-- ============================================================================

-- Whether the caller's family has set a PIN yet (controls set vs enter screen).
create or replace function public.has_parent_pin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(pin_hash is not null, false)
  from public.parent_zone_auth
  where family_id = public.my_family_id()
$$;

-- Set (or change) the 4-digit parent PIN for the caller's family.
create or replace function public.set_parent_pin(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_family uuid := public.my_family_id();
begin
  if v_family is null then
    raise exception 'no family for caller';
  end if;
  if p_pin !~ '^\d{4}$' then
    raise exception 'pin must be exactly 4 digits';
  end if;

  insert into public.parent_zone_auth (family_id, pin_hash, updated_at)
  values (v_family, extensions.crypt(p_pin, extensions.gen_salt('bf')), now())
  on conflict (family_id) do update
    set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

-- Verify a PIN attempt. Returns true on match.
create or replace function public.verify_parent_pin(p_pin text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  select pin_hash into v_hash
  from public.parent_zone_auth
  where family_id = public.my_family_id();

  if v_hash is null then
    return false;
  end if;
  return v_hash = extensions.crypt(p_pin, v_hash);
end;
$$;
