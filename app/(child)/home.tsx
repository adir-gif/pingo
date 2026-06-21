import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { PetView } from '@/features/pet/PetView';
import {
  claimDailyBonus,
  completeTask,
  getMember,
  getOrCreateDailySet,
  getPet,
  getWallet,
} from '@/features/child/api';
import { getPetResponse } from '@/content/responseBank';
import { useSession } from '@/state/session';
import type { AgeBand, DailySlot } from '@/types';
import { colors, fontSize, radius, shadow, spacing } from '@/theme/tokens';

type SlotPhase = 'idle' | 'reveal' | 'done';
interface SlotUi {
  phase: SlotPhase;
  amount?: number;
  waiting?: boolean;
}

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const childId = useSession((s) => s.activeChildId)!;
  const setActiveChild = useSession((s) => s.setActiveChild);

  const member = useQuery({ queryKey: ['member', childId], queryFn: () => getMember(childId) });
  const pet = useQuery({ queryKey: ['pet', childId], queryFn: () => getPet(childId) });
  const wallet = useQuery({ queryKey: ['wallet', childId], queryFn: () => getWallet(childId) });
  const set = useQuery({ queryKey: ['dailySet', childId], queryFn: () => getOrCreateDailySet(childId) });

  const ageBand: AgeBand = member.data?.age_band ?? 'young';
  const petType = pet.data?.pet_type ?? 'penguin';
  const petName = pet.data?.name ?? '';
  const childName = member.data?.display_name ?? '';

  const slots: DailySlot[] = set.data?.slots ?? [];

  const [ui, setUi] = useState<Record<string, SlotUi>>({});
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [celebrate, setCelebrate] = useState(0);
  const [addedCoins, setAddedCoins] = useState(0);
  const [helpedMsg, setHelpedMsg] = useState<string | null>(null);
  const [showComplete, setShowComplete] = useState(false);
  const [bonus, setBonus] = useState<number | null>(null);
  const [bonusBusy, setBonusBusy] = useState(false);

  // Seed UI state from the server set (handles revisits where slots are 'done').
  useEffect(() => {
    if (!set.data) return;
    const seed: Record<string, SlotUi> = {};
    for (const s of set.data.slots) {
      seed[s.id] =
        s.status === 'done'
          ? { phase: 'done', amount: s.coins }
          : { phase: 'idle' };
    }
    setUi(seed);
  }, [set.data]);

  // Auto-reveal any slot the child is waiting on once its amount arrives.
  useEffect(() => {
    for (const [id, u] of Object.entries(ui)) {
      if (u.waiting && amounts[id] !== undefined) {
        revealSlot(id, amounts[id]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amounts]);

  const total = slots.length;
  const realDone = useMemo(
    () => slots.filter((s) => ui[s.id]?.phase === 'done').length,
    [slots, ui]
  );
  // Endowed progress: show 1/N before anything is done, capped at N.
  const displayProgress = Math.min(realDone + 1, total || 1);
  const baseBalance = wallet.data?.balance ?? 0;
  const displayedBalance = baseBalance + addedCoins;

  async function markDone(slot: DailySlot) {
    // Sacred order step 1+2: celebrate instantly, BEFORE any network.
    setUi((p) => ({ ...p, [slot.id]: { phase: 'reveal' } }));
    setCelebrate((c) => c + 1);
    setHelpedMsg(getPetResponse('taskComplete', ageBand, { name: childName, taskName: slot.title, petName }));

    try {
      const r = await completeTask(childId, slot.id);
      setAmounts((p) => ({ ...p, [slot.id]: r.revealAmount }));
    } catch {
      // Reconciliation failed — let the child retry this task.
      setUi((p) => ({ ...p, [slot.id]: { phase: 'idle' } }));
      Alert.alert('פינגו', 'נסו שוב עוד רגע');
    }
  }

  function onMysteryPress(slotId: string) {
    const amount = amounts[slotId];
    if (amount !== undefined) revealSlot(slotId, amount);
    else setUi((p) => ({ ...p, [slotId]: { phase: 'reveal', waiting: true } }));
  }

  function revealSlot(slotId: string, amount: number) {
    setUi((p) => ({ ...p, [slotId]: { phase: 'done', amount } }));
    setAddedCoins((c) => c + amount);
    setHelpedMsg(null);
    // Check whole-set completion against the just-updated state.
    setUi((prev) => {
      const next = { ...prev, [slotId]: { phase: 'done' as const, amount } };
      const allDone = slots.length > 0 && slots.every((s) => next[s.id]?.phase === 'done');
      if (allDone) setTimeout(() => setShowComplete(true), 500);
      return next;
    });
  }

  async function openBox() {
    setBonusBusy(true);
    setCelebrate((c) => c + 1);
    try {
      const r = await claimDailyBonus(childId);
      setBonus(r.revealAmount);
      setAddedCoins((c) => c + r.revealAmount);
    } catch {
      setBonus(0);
    } finally {
      setBonusBusy(false);
    }
  }

  if (member.isLoading || pet.isLoading || set.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header: greeting, progress, optional coin meter (big age only) */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            setActiveChild(null);
            router.replace('/(parent)/dashboard');
          }}
        >
          <Text style={styles.exit}>‹ הורים</Text>
        </Pressable>
        {ageBand === 'big' ? (
          <View style={styles.coinPill}>
            <Text style={styles.coinText}>🪙 {displayedBalance}</Text>
          </View>
        ) : (
          <View />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.greeting}>{t('home.greeting', { name: childName })}</Text>

        <View style={styles.petArea}>
          <PetView
            petType={petType}
            celebrateSignal={celebrate}
            size={130}
            onTap={() => setHelpedMsg(getPetResponse('petTapped', ageBand, { name: childName, petName }))}
          />
          {helpedMsg ? <Text style={styles.helped}>{helpedMsg}</Text> : null}
        </View>

        <Text style={styles.progress}>{t('home.progress', { done: displayProgress, total })}</Text>

        <View style={{ gap: spacing.md }}>
          {slots.map((slot) => {
            const u = ui[slot.id] ?? { phase: 'idle' as SlotPhase };
            return (
              <TaskCard
                key={slot.id}
                slot={slot}
                ui={u}
                anchorLabel={t(`anchors.${slot.anchor}`)}
                onDone={() => markDone(slot)}
                onMystery={() => onMysteryPress(slot.id)}
              />
            );
          })}
        </View>
      </ScrollView>

      {showComplete ? (
        <SetCompleteOverlay
          petType={petType}
          celebrate={celebrate}
          bonus={bonus}
          busy={bonusBusy}
          onOpenBox={openBox}
          onClose={() => setShowComplete(false)}
        />
      ) : null}
    </View>
  );
}

function TaskCard({
  slot,
  ui,
  anchorLabel,
  onDone,
  onMystery,
}: {
  slot: DailySlot;
  ui: SlotUi;
  anchorLabel: string;
  onDone: () => void;
  onMystery: () => void;
}) {
  const { t } = useTranslation();

  if (ui.phase === 'done') {
    return (
      <View style={[styles.card, styles.cardDone]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitleDone}>{slot.title}</Text>
        </View>
        <Text style={styles.coinReward}>+{ui.amount ?? 0} 🪙</Text>
      </View>
    );
  }

  if (ui.phase === 'reveal') {
    return (
      <View style={[styles.card, styles.cardReveal]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.helpedSmall}>{t('home.helpedHome')}</Text>
          <Text style={styles.tapMystery}>{t('home.tapMystery')}</Text>
        </View>
        <Pressable onPress={onMystery} style={styles.mystery}>
          {ui.waiting ? (
            <ActivityIndicator color={colors.textOnPrimary} />
          ) : (
            <Text style={styles.mysteryText}>?</Text>
          )}
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{slot.title}</Text>
        <Text style={styles.cardAnchor}>{anchorLabel}</Text>
      </View>
      <Pressable onPress={onDone} style={styles.doneBtn}>
        <Text style={styles.doneText}>{t('common.done')}</Text>
      </Pressable>
    </View>
  );
}

function SetCompleteOverlay({
  petType,
  celebrate,
  bonus,
  busy,
  onOpenBox,
  onClose,
}: {
  petType: any;
  celebrate: number;
  bonus: number | null;
  busy: boolean;
  onOpenBox: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.overlay}>
      <View style={styles.overlayCard}>
        <PetView petType={petType} celebrateSignal={celebrate} size={120} />
        <Text style={styles.overlayTitle}>{t('home.setCompleteTitle')}</Text>

        {bonus === null ? (
          <Pressable onPress={onOpenBox} style={styles.box} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <Text style={styles.boxText}>🎁</Text>
            )}
          </Pressable>
        ) : (
          <Text style={styles.bonusText}>{t('home.youGot', { coins: bonus })}</Text>
        )}

        <Pressable onPress={onClose} style={styles.overlayClose}>
          <Text style={styles.overlayCloseText}>{t('common.done')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  exit: { color: colors.textMuted, fontSize: fontSize.sm },
  coinPill: {
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  coinText: { fontSize: fontSize.md, fontWeight: '800', color: colors.text },

  body: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  greeting: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, textAlign: 'center' },
  petArea: { alignItems: 'center', gap: spacing.sm, minHeight: 230, justifyContent: 'center' },
  helped: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  progress: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    ...shadow.card,
  },
  cardReveal: { backgroundColor: colors.celebrate },
  cardDone: { backgroundColor: colors.cardAlt },
  cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'right' },
  cardTitleDone: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'right',
    textDecorationLine: 'line-through',
  },
  cardAnchor: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'right', marginTop: 2 },
  helpedSmall: { fontSize: fontSize.md, fontWeight: '800', color: colors.text, textAlign: 'right' },
  tapMystery: { fontSize: fontSize.sm, color: colors.text, textAlign: 'right', marginTop: 2 },
  coinReward: { fontSize: fontSize.lg, fontWeight: '800', color: colors.coin },

  doneBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  doneText: { color: colors.textOnPrimary, fontWeight: '800', fontSize: fontSize.md },

  mystery: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mysteryText: { color: colors.textOnPrimary, fontSize: fontSize.xl, fontWeight: '900' },

  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(31,42,68,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  overlayCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    maxWidth: 360,
  },
  overlayTitle: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, textAlign: 'center' },
  box: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxText: { fontSize: 48 },
  bonusText: { fontSize: fontSize.lg, fontWeight: '800', color: colors.coin },
  overlayClose: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
  },
  overlayCloseText: { color: colors.primary, fontWeight: '700', fontSize: fontSize.md },
});
