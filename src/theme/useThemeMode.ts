import { useContext } from 'react';
import { ThemeModeContext } from './themeContextValue';

export const useThemeMode = () => useContext(ThemeModeContext);
