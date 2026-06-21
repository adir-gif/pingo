import type { PetType } from '@/types';

/** Placeholder emoji art per pet. Real illustrated/animated art lands later. */
export const PET_EMOJI: Record<PetType, string> = {
  penguin: '🐧',
  lion: '🦁',
  cat: '🐱',
  dog: '🐶',
};

export const PET_ORDER: PetType[] = ['penguin', 'lion', 'cat', 'dog'];
