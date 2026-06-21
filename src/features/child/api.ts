import { supabase } from '@/lib/supabase';
import type {
  CompleteTaskResult,
  DailyBonusResult,
  DailySet,
  DreamGoal,
  Member,
  OnboardingState,
  Pet,
  PetType,
  Wallet,
} from '@/types';

/** ---- Member ---- */

export async function getMember(memberId: string): Promise<Member | null> {
  const { data, error } = await supabase
    .from('members')
    .select('id, family_id, role, display_name, age_band')
    .eq('id', memberId)
    .maybeSingle();
  if (error) throw error;
  return (data as Member) ?? null;
}

/** ---- Pet ---- */

export async function getPet(memberId: string): Promise<Pet | null> {
  const { data, error } = await supabase
    .from('pets')
    .select('id, member_id, pet_type, name, level, mood')
    .eq('member_id', memberId)
    .maybeSingle();
  if (error) throw error;
  return (data as Pet) ?? null;
}

export async function createPet(memberId: string, petType: PetType, name: string): Promise<void> {
  const { error } = await supabase
    .from('pets')
    .insert({ member_id: memberId, pet_type: petType, name });
  if (error) throw error;
}

/** ---- Onboarding ---- */

export async function getOnboarding(memberId: string): Promise<OnboardingState | null> {
  const { data, error } = await supabase
    .from('onboarding_state')
    .select('member_id, step, completed')
    .eq('member_id', memberId)
    .maybeSingle();
  if (error) throw error;
  return (data as OnboardingState) ?? null;
}

export async function setOnboarding(
  memberId: string,
  step: OnboardingState['step'],
  completed = false
): Promise<void> {
  const { error } = await supabase
    .from('onboarding_state')
    .upsert({ member_id: memberId, step, completed, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** ---- Dream ---- */

export async function getDream(memberId: string): Promise<DreamGoal | null> {
  const { data, error } = await supabase
    .from('dream_goals')
    .select('id, member_id, name, target_coins, saved_coins')
    .eq('member_id', memberId)
    .maybeSingle();
  if (error) throw error;
  return (data as DreamGoal) ?? null;
}

export async function createDream(memberId: string, name: string, targetCoins = 200): Promise<void> {
  const { error } = await supabase
    .from('dream_goals')
    .insert({ member_id: memberId, name, target_coins: targetCoins });
  if (error) throw error;
}

/** ---- Wallet ---- */

export async function getWallet(memberId: string): Promise<Wallet | null> {
  const { data, error } = await supabase
    .from('wallets')
    .select('member_id, balance, lifetime_earned, pending_coins')
    .eq('member_id', memberId)
    .maybeSingle();
  if (error) throw error;
  return (data as Wallet) ?? null;
}

/** ---- Daily set + economy (RPCs) ---- */

export async function getOrCreateDailySet(memberId: string): Promise<DailySet> {
  const { data, error } = await supabase.rpc('get_or_create_daily_set', { p_member: memberId });
  if (error) throw error;
  return data as DailySet;
}

export async function completeTask(memberId: string, slotId: string): Promise<CompleteTaskResult> {
  const { data, error } = await supabase.rpc('complete_task', {
    p_member: memberId,
    p_slot: slotId,
  });
  if (error) throw error;
  return data as CompleteTaskResult;
}

export async function claimDailyBonus(memberId: string): Promise<DailyBonusResult> {
  const { data, error } = await supabase.rpc('claim_daily_bonus', { p_member: memberId });
  if (error) throw error;
  return data as DailyBonusResult;
}
