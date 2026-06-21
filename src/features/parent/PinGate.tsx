import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui';
import { hasParentPin, setParentPin, verifyParentPin } from '@/features/family/api';
import { useSession } from '@/state/session';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

type Phase = 'enter' | 'set' | 'confirm';

export function PinGate() {
  const { t } = useTranslation();
  const setUnlocked = useSession((s) => s.setParentUnlocked);

  const pinExists = useQuery({ queryKey: ['hasPin'], queryFn: hasParentPin });

  const [phase, setPhase] = useState<Phase>('enter');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Decide initial phase once we know whether a PIN is set.
  useEffect(() => {
    if (pinExists.data === undefined) return;
    setPhase(pinExists.data ? 'enter' : 'set');
  }, [pinExists.data]);

  async function complete(value: string) {
    setBusy(true);
    try {
      if (phase === 'enter') {
        const ok = await verifyParentPin(value);
        if (ok) setUnlocked(true);
        else fail(t('pin.wrong'));
      } else if (phase === 'set') {
        setFirstPin(value);
        setPin('');
        setError(null);
        setPhase('confirm');
      } else {
        if (value === firstPin) {
          await setParentPin(value);
          setUnlocked(true);
        } else {
          setFirstPin('');
          setPhase('set');
          fail(t('pin.mismatch'));
        }
      }
    } catch {
      fail(t('auth.errorGeneric'));
    } finally {
      setBusy(false);
    }
  }

  function fail(msg: string) {
    setError(msg);
    setPin('');
  }

  function press(d: string) {
    if (busy || pin.length >= 4) return;
    setError(null);
    const next = pin + d;
    setPin(next);
    if (next.length === 4) complete(next);
  }

  function backspace() {
    setPin((p) => p.slice(0, -1));
  }

  const titleKey =
    phase === 'enter' ? 'pin.enterTitle' : phase === 'set' ? 'pin.setTitle' : 'pin.confirmTitle';

  return (
    <Screen center>
      <View style={styles.header}>
        <Text style={styles.lock}>🔒</Text>
        <Text style={styles.title}>{t(titleKey)}</Text>
        {phase !== 'enter' ? <Text style={styles.subtitle}>{t('pin.setSubtitle')}</Text> : null}
      </View>

      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, i < pin.length && styles.dotFilled]} />
        ))}
      </View>

      <Text style={styles.error}>{error ?? ' '}</Text>

      <View style={styles.pad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} label={d} onPress={() => press(d)} />
        ))}
        <View style={styles.key} />
        <Key label="0" onPress={() => press('0')} />
        <Key label="⌫" onPress={backspace} />
      </View>
    </Screen>
  );
}

function Key({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
    >
      <Text style={styles.keyText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  lock: { fontSize: 44 },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },

  dots: { flexDirection: 'row', gap: spacing.md, justifyContent: 'center', marginTop: spacing.sm },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  dotFilled: { backgroundColor: colors.primary },

  error: { color: colors.danger, textAlign: 'center', minHeight: 22, marginVertical: spacing.sm },

  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
    maxWidth: 320,
    alignSelf: 'center',
  },
  key: {
    width: 88,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: { backgroundColor: colors.cardAlt },
  keyText: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
});
