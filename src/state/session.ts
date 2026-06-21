import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Ephemeral app/session state (not server data).
 * - activeChildId: which child profile is currently "in use" on the device.
 *   Persisted so the app reopens into the same child.
 * - parentUnlocked: whether the PIN gate is currently open. NOT persisted —
 *   the parent must re-enter the PIN each app launch.
 */
interface SessionState {
  activeChildId: string | null;
  setActiveChild: (id: string | null) => void;

  parentUnlocked: boolean;
  setParentUnlocked: (v: boolean) => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      activeChildId: null,
      setActiveChild: (id) => set({ activeChildId: id }),

      parentUnlocked: false,
      setParentUnlocked: (v) => set({ parentUnlocked: v }),
    }),
    {
      name: 'pingo-session',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist the active child; the PIN unlock is per-launch.
      partialize: (s) => ({ activeChildId: s.activeChildId }),
    }
  )
);
