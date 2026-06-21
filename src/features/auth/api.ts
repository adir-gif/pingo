import { supabase } from '@/lib/supabase';

/** Auth actions + family bootstrap. Thin wrappers over Supabase. */

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * Idempotently create the family + parent member for the signed-in user.
 * Safe to call on every login. Returns the family id.
 */
export async function ensureFamily(displayName: string): Promise<string> {
  const { data, error } = await supabase.rpc('ensure_family', { p_display_name: displayName });
  if (error) throw error;
  return data as string;
}
