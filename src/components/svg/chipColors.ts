export interface ChipColor {
  light: string;
  base: string;
  dark: string;
  /** Edge inlay colour */
  inlay: string;
}

/** Credit chip denominations / colours shared by Pazaak set markers and Sabacc pots. */
export const CHIP_COLORS = {
  gold: { light: '#ffeaa0', base: '#d9a21b', dark: '#6b4a05', inlay: '#fff6d6' },
  blue: { light: '#a9d8ff', base: '#2f78c8', dark: '#0c2a52', inlay: '#e3f2ff' },
  red: { light: '#ffb3b3', base: '#c33a3a', dark: '#4d0d10', inlay: '#ffe4e4' },
  green: { light: '#b4f5cf', base: '#2c9a5e', dark: '#0b3d24', inlay: '#e2fff0' },
  black: { light: '#7c8796', base: '#2a313c', dark: '#0b0e13', inlay: '#c9d2de' },
  dim: { light: '#4a5463', base: '#262d38', dark: '#12161d', inlay: '#5b6677' },
} satisfies Record<string, ChipColor>;

export type ChipColorName = keyof typeof CHIP_COLORS;
