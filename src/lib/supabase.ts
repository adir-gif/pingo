import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase client.
 *
 * Reads the project URL + anon (public) key from EXPO_PUBLIC_ env vars so they
 * are embedded at build time. The anon key is safe to ship; all real security
 * lives in Row-Level Security and security-definer RPCs on the server.
 *
 * If the env vars are missing we expose `isSupabaseConfigured = false` instead
 * of throwing, so the app still boots (useful before the keys are added).
 */

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient = createClient(
  url ?? 'https://placeholder.supabase.co',
  anonKey ?? 'placeholder-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // no URL-based auth on native
    },
  }
);
