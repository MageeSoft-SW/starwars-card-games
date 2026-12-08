// Overrides Fluent UI's font-size / line-height tokens with viewport-scaled values for a subtree,
// so game screens stay readable from laptops up to 4K displays. Spread into a makeStyles rule.
export const FLUID_TYPE = {
  '--fontSizeBase100': 'clamp(10px, calc(0.55 * var(--vw)), 17px)',
  '--fontSizeBase200': 'clamp(12px, calc(0.65 * var(--vw)), 20px)',
  '--fontSizeBase300': 'clamp(14px, calc(0.75 * var(--vw)), 23px)',
  '--fontSizeBase400': 'clamp(16px, calc(0.86 * var(--vw)), 26px)',
  '--fontSizeBase500': 'clamp(20px, calc(1.05 * var(--vw)), 32px)',
  '--fontSizeBase600': 'clamp(24px, calc(1.25 * var(--vw)), 38px)',
  '--fontSizeHero700': 'clamp(28px, calc(1.5 * var(--vw)), 46px)',
  '--lineHeightBase100': '1.4',
  '--lineHeightBase200': '1.4',
  '--lineHeightBase300': '1.4',
  '--lineHeightBase400': '1.4',
  '--lineHeightBase500': '1.3',
  '--lineHeightBase600': '1.3',
  '--lineHeightHero700': '1.25',
} as const;
