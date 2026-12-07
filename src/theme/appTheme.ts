import { createDarkTheme, createLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components';

/** Holo-blue brand ramp shared by both themes. */
const brand: BrandVariants = {
  10: '#020b17',
  20: '#041a33',
  30: '#062a52',
  40: '#073a70',
  50: '#084a8f',
  60: '#0a5aae',
  70: '#0d6bcc',
  80: '#1f7ad9',
  90: '#3f8ee6',
  100: '#5ca2ec',
  110: '#78b4f1',
  120: '#93c5f5',
  130: '#add5f8',
  140: '#c7e4fb',
  150: '#e1f1fd',
  160: '#f4faff',
};

export const lightTheme: Theme = {
  ...createLightTheme(brand),
};

const baseDark = createDarkTheme(brand);
export const darkTheme: Theme = {
  ...baseDark,
  // Navy-tinted neutrals so the chrome matches the holo table art
  colorNeutralBackground1: '#0b1220',
  colorNeutralBackground1Hover: '#111b2e',
  colorNeutralBackground1Pressed: '#0e1727',
  colorNeutralBackground2: '#0e1727',
  colorNeutralBackground2Hover: '#142037',
  colorNeutralBackground2Pressed: '#111b2e',
  colorNeutralBackground3: '#121d30',
  colorNeutralBackground3Hover: '#18253d',
  colorNeutralBackground4: '#16223a',
  colorNeutralStroke1: '#2a3a55',
  colorNeutralStroke2: '#22314a',
  colorBrandForeground1: brand[110],
  colorBrandForeground2: brand[120],
  colorBrandForegroundLink: brand[110],
  colorBrandForegroundLinkHover: brand[120],
};

/** Game tables are always dark (they sit on holo-felt art), whatever the app theme. */
export const tableTheme = darkTheme;
