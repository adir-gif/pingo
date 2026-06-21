import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fontSize, spacing } from '@/theme/tokens';

/**
 * Shown when the Supabase env vars are missing. This lets the app boot (and the
 * UI be previewed) before the keys are added, instead of crashing.
 */
export function NotConfigured() {
  return (
    <SafeAreaView style={styles.c}>
      <Text style={styles.emoji}>🔌</Text>
      <Text style={styles.title}>כמעט מוכן</Text>
      <Text style={styles.body}>
        צריך לחבר את פינגו לשרת (Supabase).{'\n'}
        העתיקו את הקובץ .env.example ל־.env והכניסו את הכתובת והמפתח.
      </Text>
      <View style={styles.codeBox}>
        <Text style={styles.code}>EXPO_PUBLIC_SUPABASE_URL=...</Text>
        <Text style={styles.code}>EXPO_PUBLIC_SUPABASE_ANON_KEY=...</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  c: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emoji: { fontSize: 56 },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text },
  body: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center', lineHeight: 26 },
  codeBox: {
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  code: { fontFamily: 'monospace', fontSize: fontSize.sm, color: colors.text },
});
