import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { getOnboarding } from '@/features/child/api';
import { useSession } from '@/state/session';
import { colors } from '@/theme/tokens';

/** Child boot: onboarding if not finished, otherwise the daily-set home. */
export default function ChildStart() {
  const activeChildId = useSession((s) => s.activeChildId)!;

  const ob = useQuery({
    queryKey: ['onboarding', activeChildId],
    queryFn: () => getOnboarding(activeChildId),
  });

  if (ob.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const done = ob.data?.completed ?? false;
  return <Redirect href={done ? '/(child)/home' : '/(child)/onboarding'} />;
}
