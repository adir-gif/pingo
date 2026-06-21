// End-to-end backend smoke test against the live Supabase project.
// Reads EXPO_PUBLIC_* from .env, then exercises the M1 RPCs as a real user.
//
// Usage: node scripts/verify-db.mjs

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const env = readFileSync(join(__dirname, '..', '.env'), 'utf8');
const get = (k) => (env.match(new RegExp('^' + k + '=(.*)$', 'm')) || [])[1]?.trim();

const url = get('EXPO_PUBLIC_SUPABASE_URL');
const key = get('EXPO_PUBLIC_SUPABASE_ANON_KEY');
const supabase = createClient(url, key, { auth: { persistSession: false } });

function line(label, ok, extra = '') {
  console.log(`${ok ? '✅' : '❌'} ${label}${extra ? ' — ' + extra : ''}`);
}

// 1) Functions exist + DB reachable (unauthenticated call returns false, no error).
{
  const { error } = await supabase.rpc('has_parent_pin');
  line('migrations applied (RPC reachable)', !error, error?.message);
  if (error) process.exit(1);
}

// 2) Sign up a throwaway parent.
const email = `pingo.verify.${Date.now()}@gmail.com`;
const password = 'Test1234!pingo';
const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({ email, password });
if (signUpErr) {
  line('sign up', false, signUpErr.message);
  process.exit(1);
}
if (!signUpData.session) {
  line('sign up', false, 'no session — email confirmation is still ON. Disable it in Supabase Auth.');
  process.exit(1);
}
line('sign up + session', true, email);

// 3) Bootstrap family.
{
  const { data, error } = await supabase.rpc('ensure_family', { p_display_name: 'בודק' });
  line('ensure_family', !error, error?.message || `family ${String(data).slice(0, 8)}…`);
  if (error) process.exit(1);
}

// 4) Create a child (young).
let childId;
{
  const { data, error } = await supabase.rpc('create_child', { p_name: 'נועה', p_age_band: 'young' });
  childId = data;
  line('create_child', !error, error?.message || `child ${String(data).slice(0, 8)}…`);
  if (error) process.exit(1);
}

// 5) Generate today's set (no-empty-day).
let slots = [];
{
  const { data, error } = await supabase.rpc('get_or_create_daily_set', { p_member: childId });
  slots = data?.slots ?? [];
  line('get_or_create_daily_set', !error && slots.length > 0, error?.message || `${slots.length} tasks, status ${data?.status}`);
  if (error || slots.length === 0) process.exit(1);
}

// 6) Complete the first task — server draws coins, returns experience only.
{
  const { data, error } = await supabase.rpc('complete_task', { p_member: childId, p_slot: slots[0].id });
  const okShape = data && typeof data.revealAmount === 'number' && data.revealAmount >= 1 && data.emotion === 'celebratory';
  const leaks = data && ('per_task_distribution' in data || 'odds' in data);
  line('complete_task (coins drawn server-side)', !error && okShape && !leaks, error?.message || `+${data?.revealAmount} coins, no odds leaked`);
  if (error || !okShape) process.exit(1);
}

// 7) Wallet reflects the confirmed coin.
{
  const { data, error } = await supabase
    .from('wallets')
    .select('balance, lifetime_earned')
    .eq('member_id', childId)
    .single();
  line('wallet updated', !error && (data?.balance ?? 0) >= 1, error?.message || `balance ${data?.balance}`);
}

console.log('\nBackend verified end-to-end. 🎉  (A throwaway test user was created; safe to ignore.)');
