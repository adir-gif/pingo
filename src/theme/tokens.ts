/**
 * Pingo design tokens.
 * Warm, friendly, kid-first. Used across both zones; the child zone leans on the
 * brighter accents, the parent zone stays calmer.
 */

export const colors = {
  // Surfaces
  bg: '#FFF8EF', // warm cream background
  card: '#FFFFFF',
  cardAlt: '#F2F6FF',

  // Brand
  primary: '#2D9CDB', // Pingo sky blue (penguin)
  primaryDark: '#1B6FA8',
  accent: '#FF8A5B', // warm coral

  // Economy / celebration
  coin: '#FFC93C', // gold coin
  success: '#56C596',
  celebrate: '#FFD66B',

  // Text
  text: '#1F2A44',
  textMuted: '#6B7280',
  textOnPrimary: '#FFFFFF',

  // Lines / states
  border: '#E6E8EE',
  disabled: '#C9CED6',
  danger: '#E2574C',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

export const fontSize = {
  xs: 13,
  sm: 15,
  md: 18,
  lg: 22,
  xl: 28,
  xxl: 36,
  hero: 44,
} as const;

export const shadow = {
  card: {
    shadowColor: '#1F2A44',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
} as const;
