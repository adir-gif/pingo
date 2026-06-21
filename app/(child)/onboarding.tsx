import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { Button, Screen, Subtitle, TextField, Title } from '@/components/ui';
import { PetView } from '@/features/pet/PetView';
import { PET_EMOJI, PET_ORDER } from '@/features/pet/petAssets';
import { createDream, createPet, getMember, setOnboarding } from '@/features/child/api';
import { useSession } from '@/state/session';
import type { PetType } from '@/types';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

type Step = 'pickPet' | 'name' | 'dream' | 'warmup';

const DREAMS = ['אופניים חדשים', 'יום כיף בפארק', 'משחק חדש', 'ערב סרט מיוחד'];

export default function Onboarding() {
  const router = useRouter();
  const qc = useQueryClient();
  const activeChildId = useSession((s) => s.activeChildId)!;
  const member = useQuery({ queryKey: ['member', activeChildId], queryFn: () => getMember(activeChildId) });

  const [step, setStep] = useState<Step>('pickPet');
  const [pet, setPet] = useState<PetType>('penguin');
  const [petName, setPetName] = useState('');
  const [dream, setDream] = useState<string>(DREAMS[0]);
  const [celebrate, setCelebrate] = useState(0);
  const [busy, setBusy] = useState(false);

  const displayName = member.data?.display_name ?? '';

  function choosePet(p: PetType) {
    setPet(p);
    setCelebrate((c) => c + 1);
  }

  async function finish() {
    setBusy(true);
    try {
      await createPet(activeChildId, pet, petName.trim() || PET_EMOJI[pet]);
      await createDream(activeChildId, dream);
      await setOnboarding(activeChildId, 'done', true);
      await qc.invalidateQueries({ queryKey: ['onboarding', activeChildId] });
      router.replace('/(child)/home');
    } catch {
      Alert.alert('פינגו', 'משהו השתבש, נסו שוב');
      setBusy(false);
    }
  }

  return (
    <Screen>
      {step === 'pickPet' && (
        <View style={styles.container}>
          <Title>בחרו חבר</Title>
          <Subtitle>על מי תרצו לשמור?</Subtitle>
          <View style={styles.center}>
            <PetView petType={pet} celebrateSignal={celebrate} size={120} />
          </View>
          <View style={styles.roster}>
            {PET_ORDER.map((p) => (
              <Pressable
                key={p}
                onPress={() => choosePet(p)}
                style={[styles.petChip, pet === p && styles.petChipActive]}
              >
                <Text style={{ fontSize: 40 }}>{PET_EMOJI[p]}</Text>
              </Pressable>
            ))}
          </View>
          <Button label="המשך" onPress={() => setStep('name')} />
        </View>
      )}

      {step === 'name' && (
        <View style={styles.container}>
          <Title>איך נקרא לו?</Title>
          <View style={styles.center}>
            <PetView petType={pet} size={120} />
          </View>
          <TextField
            value={petName}
            onChangeText={setPetName}
            placeholder="שם החבר"
            maxLength={16}
            autoFocus
          />
          <Button
            label="המשך"
            onPress={() => setStep('dream')}
            disabled={!petName.trim()}
          />
        </View>
      )}

      {step === 'dream' && (
        <View style={styles.container}>
          <Title>מה החלום שלכם?</Title>
          <Subtitle>נחסוך אליו יחד</Subtitle>
          <View style={styles.dreams}>
            {DREAMS.map((d) => (
              <Pressable
                key={d}
                onPress={() => setDream(d)}
                style={[styles.dreamChip, dream === d && styles.dreamChipActive]}
              >
                <Text style={[styles.dreamText, dream === d && styles.dreamTextActive]}>{d}</Text>
              </Pressable>
            ))}
          </View>
          <Button label="המשך" onPress={() => setStep('warmup')} />
        </View>
      )}

      {step === 'warmup' && (
        <View style={styles.container}>
          <Title>בואו ננסה משימה ראשונה!</Title>
          <View style={styles.center}>
            <PetView petType={pet} celebrateSignal={celebrate} size={140} />
            <Text style={styles.warmupTask}>
              תגידו שלום ל{petName.trim() || PET_EMOJI[pet]} 👋
            </Text>
          </View>
          <Button
            label="עשיתי! 🎉"
            loading={busy}
            onPress={() => {
              setCelebrate((c) => c + 1);
              setTimeout(finish, 700);
            }}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: spacing.md },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  roster: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center' },
  petChip: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  petChipActive: { borderColor: colors.primary, backgroundColor: colors.cardAlt },
  dreams: { gap: spacing.sm, marginTop: spacing.md },
  dreamChip: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
  },
  dreamChipActive: { borderColor: colors.primary, backgroundColor: colors.cardAlt },
  dreamText: { fontSize: fontSize.md, color: colors.text, textAlign: 'right' },
  dreamTextActive: { color: colors.primary, fontWeight: '700' },
  warmupTask: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
});
