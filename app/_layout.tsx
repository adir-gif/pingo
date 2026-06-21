import 'react-native-gesture-handler';
import '@/i18n';

import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ensureRTL } from '@/lib/rtl';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/state/auth';
import { colors } from '@/theme/tokens';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export default function RootLayout() {
  // Gate the first render until RTL is guaranteed. On the very first launch this
  // triggers a one-time reload; `ready` stays false so we never flash LTR.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    ensureRTL().then((reloaded) => {
      if (!reloaded && mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Track the Supabase auth session for the whole app.
  useEffect(() => {
    const { setSession, setInitializing } = useAuth.getState();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setInitializing(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
