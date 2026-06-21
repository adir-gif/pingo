import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';

/** Supabase auth session, kept in sync by a listener in the root layout. */
interface AuthState {
  session: Session | null;
  initializing: boolean;
  setSession: (s: Session | null) => void;
  setInitializing: (v: boolean) => void;
}

export const useAuth = create<AuthState>((set) => ({
  session: null,
  initializing: true,
  setSession: (session) => set({ session }),
  setInitializing: (initializing) => set({ initializing }),
}));
