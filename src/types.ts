/** Shared domain types. Mirror the Supabase schema and the RPC contracts. */

export type AgeBand = 'young' | 'big';
export type PetType = 'penguin' | 'lion' | 'cat' | 'dog';
export type Anchor = 'wake' | 'afterSchool' | 'afternoon' | 'dinner' | 'bedtime' | 'custom';
export type PetMood = 'celebratory' | 'neutral';

export interface Member {
  id: string;
  family_id: string;
  role: 'parent' | 'child';
  display_name: string;
  age_band: AgeBand | null;
}

export interface Pet {
  id: string;
  member_id: string;
  pet_type: PetType;
  name: string;
  level: number;
  mood: PetMood;
}

export interface Wallet {
  member_id: string;
  balance: number;
  lifetime_earned: number;
  pending_coins: number;
}

export type SlotStatus = 'pending' | 'done';

export interface DailySlot {
  id: string;
  task_id: string | null;
  title: string;
  anchor: Anchor;
  requires_approval: boolean;
  status: SlotStatus;
  coins?: number;
}

export type DailySetStatus = 'EMPTY' | 'ACTIVE' | 'COMPLETE';

export interface DailySet {
  id: string;
  member_id: string;
  service_date: string;
  slots: DailySlot[];
  target_size: number;
  completed_count: number;
  status: DailySetStatus;
  daily_bonus_claimed: boolean;
}

export interface DreamGoal {
  id: string;
  member_id: string;
  name: string;
  target_coins: number;
  saved_coins: number;
}

export type OnboardingStep = 'pickPet' | 'name' | 'dream' | 'warmup' | 'done';

export interface OnboardingState {
  member_id: string;
  step: OnboardingStep;
  completed: boolean;
}

/** ---- RPC experience payloads (what the child app receives) ---- */

export interface CompleteTaskResult {
  revealAmount: number;
  emotion: 'celebratory';
  setComplete: boolean;
  pending?: boolean;
  alreadyDone?: boolean;
}

export interface DailyBonusResult {
  revealAmount: number;
  emotion: 'celebratory';
  alreadyClaimed?: boolean;
}
