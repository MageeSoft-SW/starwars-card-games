// Shared palette for all SVG game art. Original "holo-tech" look: dark gunmetal bodies,
// brushed-metal rims and a glowing accent panel whose colour encodes the card type.

export type Accent = 'main' | 'plus' | 'minus' | 'dual' | 'special' | 'neutral' | 'sylop';

export interface AccentColors {
  /** Bright glow / text colour */
  glow: string;
  /** Panel gradient start (lighter) */
  from: string;
  /** Panel gradient end (darker) */
  to: string;
  /** Rim stroke */
  stroke: string;
}

export const ACCENTS: Record<Accent, AccentColors> = {
  main: { glow: '#7dffb2', from: '#1f8f5c', to: '#0b3d2a', stroke: '#4fe39a' },
  plus: { glow: '#8fd3ff', from: '#2373c9', to: '#0a2a52', stroke: '#5ab4ff' },
  minus: { glow: '#ff9a9a', from: '#c23434', to: '#4a0c12', stroke: '#ff6262' },
  dual: { glow: '#e6c8ff', from: '#7a3fc4', to: '#2b0f4d', stroke: '#b98cff' },
  special: { glow: '#ffe28a', from: '#c99419', to: '#4d3405', stroke: '#ffcc47' },
  neutral: { glow: '#d6e2f0', from: '#5b6b80', to: '#1d2531', stroke: '#9fb0c4' },
  sylop: { glow: '#f4f4ff', from: '#9aa6c9', to: '#2a2f45', stroke: '#e1e6ff' },
};

export type CardSize = 'tiny' | 'small' | 'normal' | 'large';

/** Rendered pixel widths per card size (height follows the 5:7 ratio). */
export const CARD_WIDTHS: Record<CardSize, number> = { tiny: 56, small: 74, normal: 104, large: 140 };

export const CARD_W = 100;
export const CARD_H = 140;

export const FONT_DISPLAY = '"Orbitron", "Rajdhani", "Segoe UI", system-ui, sans-serif';

/** Ids of the shared <defs> rendered once by <SvgDefs/>. */
export const DEF = {
  body: 'sw-card-body',
  rim: 'sw-card-rim',
  sheen: 'sw-card-sheen',
  glow: 'sw-glow',
  softShadow: 'sw-soft-shadow',
  hex: 'sw-hex-pattern',
  backWeave: 'sw-back-weave',
  panel: (accent: Accent) => `sw-panel-${accent}`,
  chipFace: (color: string) => `sw-chip-${color}`,
} as const;
