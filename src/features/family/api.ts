import { supabase } from '@/lib/supabase';
import type { AgeBand, Member, Wallet } from '@/types';

/** ---- Children ---- */

export async function getChildren(): Promise<Member[]> {
  const { data, error } = await supabase
    .from('members')
    .select('id, family_id, role, display_name, age_band')
    .eq('role', 'child')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Member[];
}

export async function createChild(name: string, ageBand: AgeBand): Promise<string> {
  const { data, error } = await supabase.rpc('create_child', {
    p_name: name,
    p_age_band: ageBand,
  });
  if (error) throw error;
  return data as string;
}

export async function getWalletsForChildren(childIds: string[]): Promise<Record<string, Wallet>> {
  if (childIds.length === 0) return {};
  const { data, error } = await supabase
    .from('wallets')
    .select('member_id, balance, lifetime_earned, pending_coins')
    .in('member_id', childIds);
  if (error) throw error;
  const map: Record<string, Wallet> = {};
  for (const w of (data ?? []) as Wallet[]) map[w.member_id] = w;
  return map;
}

/** ---- Parent PIN ---- */

export async function hasParentPin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_parent_pin');
  if (error) throw error;
  return Boolean(data);
}

export async function setParentPin(pin: string): Promise<void> {
  const { error } = await supabase.rpc('set_parent_pin', { p_pin: pin });
  if (error) throw error;
}

export async function verifyParentPin(pin: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('verify_parent_pin', { p_pin: pin });
  if (error) throw error;
  return Boolean(data);
}
