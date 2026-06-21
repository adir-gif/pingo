-- ============================================================================
-- Pingo — Daily-set generator. Run AFTER 0003_economy.sql.
--
-- Guarantees "no empty day": recurring tasks due today -> fill from age-banded
-- templates -> a warm-up slot, so an active child always has a set. The service
-- date rolls over at 03:00 Israel time (not midnight).
-- ============================================================================

create or replace function public.get_or_create_daily_set(p_member uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reset        int;
  v_service_date date;
  v_dow          int;
  v_age          text;
  v_target       int;
  v_slots        jsonb;
  v_fill         jsonb;
  v_set          public.daily_sets%rowtype;
begin
  if not public.owns_member(p_member) then
    raise exception 'not authorized for this member';
  end if;

  select age_band into v_age from public.members where id = p_member;
  v_target := case when v_age = 'big' then 5 else 3 end;

  -- Service date with the 03:00 reset, anchored to Israel time.
  select day_reset_hour into v_reset from public.reward_config where id = 1;
  v_service_date := ((now() at time zone 'Asia/Jerusalem') - make_interval(hours => v_reset))::date;
  v_dow := extract(dow from v_service_date)::int; -- 0=Sun .. 6=Sat

  -- Return today's set if it already exists.
  select * into v_set from public.daily_sets
  where member_id = p_member and service_date = v_service_date;
  if v_set.id is not null then
    return to_jsonb(v_set);
  end if;

  -- 1) Recurring tasks due today.
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id', gen_random_uuid(),
             'task_id', t.id,
             'title', t.title,
             'anchor', t.anchor,
             'requires_approval', t.requires_approval,
             'status', 'pending'
           )
         ), '[]'::jsonb)
    into v_slots
  from public.tasks t
  where t.member_id = p_member
    and t.status = 'active'
    and (
      (t.recurrence_rule->>'type') in ('daily', 'timesPerWeek', 'once')
      or (
        (t.recurrence_rule->>'type') = 'daysOfWeek'
        and exists (
          select 1 from jsonb_array_elements_text(coalesce(t.recurrence_rule->'daysOfWeek', '[]'::jsonb)) d
          where d::int = v_dow
        )
      )
    );

  -- 2) Template fill up to target (skip titles already present).
  if jsonb_array_length(v_slots) < v_target then
    select coalesce(jsonb_agg(q.x), '[]'::jsonb) into v_fill
    from (
      select jsonb_build_object(
               'id', gen_random_uuid(),
               'task_id', null,
               'title', tt.title,
               'anchor', tt.anchor,
               'requires_approval', false,
               'status', 'pending'
             ) as x
      from public.task_templates tt
      where (tt.age_band = v_age or tt.age_band is null)
        and tt.title not in (
          select s->>'title' from jsonb_array_elements(v_slots) s
        )
      order by tt.sort
      limit (v_target - jsonb_array_length(v_slots))
    ) q;
    v_slots := v_slots || v_fill;
  end if;

  -- 3) Absolute fallback: never empty.
  if jsonb_array_length(v_slots) = 0 then
    v_slots := jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(),
      'task_id', null,
      'title', 'להגיד שלום לחבר',
      'anchor', 'wake',
      'requires_approval', false,
      'status', 'pending'
    ));
  end if;

  -- Order all slots by anchor (morning -> evening).
  select coalesce(jsonb_agg(s order by (
           case s->>'anchor'
             when 'wake' then 1
             when 'afterSchool' then 2
             when 'afternoon' then 3
             when 'dinner' then 4
             when 'bedtime' then 5
             else 6
           end)), '[]'::jsonb)
    into v_slots
  from jsonb_array_elements(v_slots) s;

  insert into public.daily_sets (member_id, service_date, slots, target_size, completed_count, status)
  values (p_member, v_service_date, v_slots, v_target, 0, 'ACTIVE')
  on conflict (member_id, service_date) do nothing;

  select * into v_set from public.daily_sets
  where member_id = p_member and service_date = v_service_date;

  return to_jsonb(v_set);
end;
$$;
