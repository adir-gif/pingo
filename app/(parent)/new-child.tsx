import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Button, Screen, TextField, Title } from '@/components/ui';
import { createChild } from '@/features/family/api';
import type { AgeBand } from '@/types';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

export default function NewChild() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();

  const [name, setName] = useState('');
  const [ageBand, setAgeBand] = useState<AgeBand>('young');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createChild(name.trim(), ageBand);
      await qc.invalidateQueries({ queryKey: ['children'] });
      router.back();
    } catch {
      Alert.alert(t('common.appName'), t('auth.errorGeneric'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>{t('parent.addChild')}</Title>

      <TextField
        label={t('parent.childName')}
        value={name}
        onChangeText={setName}
        placeholder={t('parent.childName')}
        autoFocus
      />

      <Text style={styles.label}>{t('parent.ageBand')}</Text>
      <View style={styles.ageRow}>
        <AgeChip
          label={t('parent.ageYoung')}
          active={ageBand === 'young'}
          onPress={() => setAgeBand('young')}
        />
        <AgeChip
          label={t('parent.ageBig')}
          active={ageBand === 'big'}
          onPress={() => setAgeBand('big')}
        />
      </View>

      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        <Button label={t('parent.createChild')} onPress={save} loading={busy} />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

function AgeChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'right', marginTop: spacing.sm },
  ageRow: { flexDirection: 'row', gap: spacing.md },
  chip: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.cardAlt },
  chipText: { fontSize: fontSize.md, fontWeight: '700', color: colors.textMuted },
  chipTextActive: { color: colors.primary },
});
