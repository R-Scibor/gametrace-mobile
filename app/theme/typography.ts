export const fs = {
  xs: 12,
  sm: 13,
  md: 14,
  lg: 16,
  xl: 20,
} as const;

export const capsLetterSpacing = (fontSize: number): number =>
  Math.round(fontSize * 0.12 * 100) / 100;

export const radius = {
  sm: 6,
  md: 8,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;
