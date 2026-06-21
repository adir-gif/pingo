import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/state/session';

export default function ChildLayout() {
  const activeChildId = useSession((s) => s.activeChildId);

  // No active child selected -> back to the parent zone.
  if (!activeChildId) return <Redirect href="/(parent)/dashboard" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
