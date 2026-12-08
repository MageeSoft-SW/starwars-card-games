import { createContext } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

import type { UiScale } from './uiScale';

export interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
  uiScale: UiScale;
  /** Zoom actually applied (resolves 'auto') */
  zoom: number;
  setUiScale: (scale: UiScale) => void;
}

export const ThemeModeContext = createContext<ThemeContextValue>({
  mode: 'system', resolved: 'dark', setMode: () => {}, uiScale: 'auto', zoom: 1, setUiScale: () => {},
});
