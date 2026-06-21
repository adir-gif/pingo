import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Button, Card, Screen, Subtitle, Title } from '@/components/ui';
import { ensureFamily, signOut } from '@/features/auth/api';
import { getChildren, getWalletsForChildren } from '@/features/family/api';
import { useSession } from '@/state/session';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

export default function Dashboard() {
  const { t } = useTranslation();
  const router = useRouter();
  const setActiveChild = useSession((s) => s.setActiveChild);
  const setParentUnlocked = useSession((s) => s.setParentUnlocked);

  // Idempotent safety: make sure the family + parent row exist.
  useEffect(() => {
    ensureFamily('').catch(() => {});
  }, []);

  const children = useQuery({ queryKey: ['children'], queryFn: getChildren });
  const wallets = useQuery({
    queryKey: ['wallets', (children.data ?? []).map((c) => c.id)],
    queryFn: () => getWalletsForChildren((children.data ?? []).map((c) => c.id)),
    enabled: !!children.data,
  });

  function enterAsChild(id: string) {
    setActiveChild(id);
    setParentUnlocked(false); // returning to the parent zone requires the PIN again
    router.replace('/(child)/start');
  }

  const list = children.data ?? [];

  return (
    <Screen>
      <View style={styles.topRow}>
        <Title>{t('parent.dashboardTitle')}</Title>
        <Pressable onPress={() => signOut()}>
          <Text style={styles.signOut}>{t('auth.signOut')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.xl }}>
        {list.length === 0 ? (
          <Card>
            <Subtitle>{t('parent.noChildren')}</Subtitle>
          </Card>
        ) : (
          list.map((c) => {
            const w = wallets.data?.[c.id];
            return (
              <Card key={c.id}>
                <View style={styles.childRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.childName}>{c.display_name}</Text>
                    <Text style={styles.childMeta}>
                      {c.age_band === 'big' ? t('parent.ageBig') : t('parent.ageYoung')} ·{' '}
                      {t('parent.balance', { coins: w?.balance ?? 0 })}
                    </Text>
                  </View>
                  <Pressable style={styles.enterBtn} onPress={() => enterAsChild(c.id)}>
                    <Text style={styles.enterText}>{t('parent.openChild', { name: c.display_name })}</Text>
                  </Pressable>
                </View>
              </Card>
            );
          })
        )}

        <Button label={t('parent.addChild')} onPress={() => router.push('/(parent)/new-child')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  signOut: { color: colors.textMuted, fontSize: fontSize.sm },
  childRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  childName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'right' },
  childMeta: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'right', marginTop: 2 },
  enterBtn: {
    backgroundColor: colors.cardAlt,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  enterText: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
});
