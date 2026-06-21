import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/state/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors } from '@/theme/tokens';
import { NotConfigured } from '@/components/NotConfigured';

/** Boot router: send the user to auth or the parent zone based on session. */
export default function Boot() {
  const session = useAuth((s) => s.session);
  const initializing = useAuth((s) => s.initializing);

  if (!isSupabaseConfigured) {
    return <NotConfigured />;
  }

  if (initializing) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <Redirect href={session ? '/(parent)/dashboard' : '/(auth)/sign-in'} />;
}
