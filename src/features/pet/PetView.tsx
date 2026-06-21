import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import LottieView from 'lottie-react-native';

import { PET_EMOJI } from '@/features/pet/petAssets';
import type { PetType } from '@/types';
import { colors } from '@/theme/tokens';

/**
 * The companion pet. Tappable, and plays an INSTANT celebration when
 * `celebrateSignal` increments. Celebration is native-driven (Reanimated pop +
 * preloaded Lottie burst) so it never waits on the network — the immediate
 * celebration is the habit-encoding moment.
 */
export function PetView({
  petType,
  size = 140,
  celebrateSignal = 0,
  onTap,
}: {
  petType: PetType;
  size?: number;
  celebrateSignal?: number;
  onTap?: () => void;
}) {
  const scale = useSharedValue(1);
  const lottie = useRef<LottieView>(null);
  const firstRun = useRef(true);

  useEffect(() => {
    // Skip the initial mount; only react to real celebrate signals.
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    scale.value = withSequence(withTiming(1.25, { duration: 120 }), withSpring(1));
    lottie.current?.reset();
    lottie.current?.play();
  }, [celebrateSignal, scale]);

  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  function handleTap() {
    scale.value = withSequence(withTiming(0.9, { duration: 80 }), withSpring(1));
    onTap?.();
  }

  return (
    <View style={[styles.wrap, { width: size * 1.6, height: size * 1.6 }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LottieView
          ref={lottie}
          source={require('../../../assets/lottie/celebrate.json')}
          autoPlay={false}
          loop={false}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <Pressable onPress={handleTap}>
        <Animated.View
          style={[
            styles.pet,
            { width: size, height: size, borderRadius: size / 2 },
            animStyle,
          ]}
        >
          <Text style={{ fontSize: size * 0.6 }}>{PET_EMOJI[petType]}</Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  pet: {
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
