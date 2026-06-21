import { Redirect, Stack } from 'expo-router';

import { PinGate } from '@/features/parent/PinGate';
import { useAuth } from '@/state/auth';
import { useSession } from '@/state/session';

export default function ParentLayout() {
  const session = useAuth((s) => s.session);
  const unlocked = useSession((s) => s.parentUnlocked);

  if (!session) return <Redirect href="/(auth)/sign-in" />;
  if (!unlocked) return <PinGate />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
