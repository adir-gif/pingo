-- ============================================================================
-- Pingo — Economy engine (server-trusted). Run AFTER 0002_pin.sql.
--
-- The coin draw lives ONLY here, inside a security-definer function. The client
-- calls complete_task / claim_daily_bonus and receives ONLY the experience
-- payload (an amount to reveal + emotion). The odds in reward_config are never
-- exposed. This is the spec's two-layer rule enforced in the database.
--
-- Each daily_set slot is an object:
--   { "id": uuid, "task_id": uuid|null, "title": text, "anchor": text,
--     "requires_approval": bool, "status": "pending"|"done", "coins": int? }
-- ============================================================================

-- Mark a task slot done: draw coins server-side, write the ledger + wallet,
-- update the set. Returns the experience payload only.
create or replace function public.complete_task(p_member uuid, p_slot uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_set        public.daily_sets%rowtype;
  v_slot       jsonb;
  v_idx        int;
  v_dist       jsonb;
  v_item       jsonb;
  v_rand       double precision := random();
  v_acc        double precision := 0;
  v_amount     int;
  v_requires   boolean;
  v_tx_status  text;
  v_new_slot   jsonb;
  v_new_slots  jsonb;
  v_completed  int;
  v_total      int;
  v_complete   boolean;
begin
  if not public.owns_member(p_member) then
    raise exception 'not authorized for this member';
  end if;

  -- Lock the child's current set so concurrent completes serialize.
  select * into v_set from public.daily_sets
  where member_id = p_member
  order by service_date desc
  limit 1
  for update;

  if v_set.id is null then
    raise exception 'no daily set for member';
  end if;

  -- Locate the slot by id (0-based index for jsonb_set).
  select t.s, (t.ord - 1) into v_slot, v_idx
  from jsonb_array_elements(v_set.slots) with ordinality as t(s, ord)
  where t.s->>'id' = p_slot::text;

  if v_slot is null then
    raise exception 'slot not found in current set';
  end if;

  -- Idempotent: already done -> return the previously revealed amount.
  if (v_slot->>'status') = 'done' then
    return jsonb_build_object(
      'revealAmount', coalesce((v_slot->>'coins')::int, 1),
      'emotion', 'celebratory',
      'setComplete', v_set.status = 'COMPLETE',
      'alreadyDone', true
    );
  end if;

  -- Weighted random draw from the hidden distribution. Always >= 1.
  select per_task_distribution into v_dist from public.reward_config where id = 1;
  for v_item in select * from jsonb_array_elements(v_dist) loop
    v_acc := v_acc + (v_item->>'p')::double precision;
    if v_rand <= v_acc then
      v_amount := (v_item->>'c')::int;
      exit;
    end if;
  end loop;
  if v_amount is null then
    v_amount := (v_dist->0->>'c')::int;
  end if;
  if v_amount < 1 then
    v_amount := 1;
  end if;

  v_requires  := coalesce((v_slot->>'requires_approval')::boolean, false);
  v_tx_status := case when v_requires then 'pending' else 'confirmed' end;

  -- Ledger (unique index blocks any double-pay for this slot/day).
  insert into public.coin_transactions
    (member_id, amount, status, type, source_id, service_date, is_surprise)
  values
    (p_member, v_amount, v_tx_status, 'task', p_slot, v_set.service_date, true);

  -- Wallet: confirmed coins hit balance + lifetime; pending wait for approval.
  if v_tx_status = 'confirmed' then
    update public.wallets
      set balance = balance + v_amount,
          lifetime_earned = lifetime_earned + v_amount,
          updated_at = now()
      where member_id = p_member;
  else
    update public.wallets
      set pending_coins = pending_coins + v_amount,
          updated_at = now()
      where member_id = p_member;
  end if;

  -- Update the slot + set progress.
  v_new_slot  := v_slot || jsonb_build_object('status', 'done', 'coins', v_amount);
  v_new_slots := jsonb_set(v_set.slots, array[v_idx::text], v_new_slot);
  v_total     := jsonb_array_length(v_new_slots);
  select count(*) into v_completed
    from jsonb_array_elements(v_new_slots) e where e->>'status' = 'done';
  v_complete  := v_completed >= v_total;

  update public.daily_sets
    set slots = v_new_slots,
        completed_count = v_completed,
        status = case when v_complete then 'COMPLETE' else 'ACTIVE' end,
        closed_at = case when v_complete then now() else closed_at end
    where id = v_set.id;

  -- Experience payload ONLY. No odds, no averages, no config.
  return jsonb_build_object(
    'revealAmount', v_amount,
    'emotion', 'celebratory',
    'setComplete', v_complete,
    'pending', v_tx_status = 'pending'
  );
end;
$$;

-- Daily set-close bonus box. Once per day, only when the set is complete.
create or replace function public.claim_daily_bonus(p_member uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_set    public.daily_sets%rowtype;
  v_range  jsonb;
  v_min    int;
  v_max    int;
  v_amount int;
begin
  if not public.owns_member(p_member) then
    raise exception 'not authorized for this member';
  end if;

  select * into v_set from public.daily_sets
  where member_id = p_member
  order by service_date desc
  limit 1
  for update;

  if v_set.id is null or v_set.status <> 'COMPLETE' then
    raise exception 'set not complete';
  end if;

  if v_set.daily_bonus_claimed then
    return jsonb_build_object('alreadyClaimed', true, 'revealAmount', 0, 'emotion', 'celebratory');
  end if;

  select daily_bonus_range into v_range from public.reward_config where id = 1;
  v_min := (v_range->>'min')::int;
  v_max := (v_range->>'max')::int;
  v_amount := v_min + floor(random() * (v_max - v_min + 1))::int;
  if v_amount < 1 then v_amount := 1; end if;

  insert into public.coin_transactions
    (member_id, amount, status, type, source_id, service_date, is_surprise)
  values
    (p_member, v_amount, 'confirmed', 'dailyBonus', v_set.id, v_set.service_date, true);

  update public.wallets
    set balance = balance + v_amount,
        lifetime_earned = lifetime_earned + v_amount,
        updated_at = now()
    where member_id = p_member;

  update public.daily_sets set daily_bonus_claimed = true where id = v_set.id;

  return jsonb_build_object('revealAmount', v_amount, 'emotion', 'celebratory');
end;
$$;
