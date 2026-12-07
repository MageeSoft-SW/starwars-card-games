import React, { useEffect, useMemo, useState } from 'react';
import { FluentProvider } from '@fluentui/react-components';
import { darkTheme, lightTheme } from './appTheme';
import { ThemeModeContext, type ThemeMode } from './themeContextValue';

const STORAGE_KEY = 'swcg.theme';

const readMode = (): ThemeMode => {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch { /* storage unavailable */ }
  return 'system';
};

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** App-wide theme: System / Light / Dark, persisted per browser. */
export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolved: 'light' | 'dark' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    const theme = resolved === 'dark' ? darkTheme : lightTheme;
    document.documentElement.style.colorScheme = resolved;
    document.body.style.backgroundColor = theme.colorNeutralBackground1;
  }, [resolved]);

  const value = useMemo(() => ({
    mode,
    resolved,
    setMode: (next: ThemeMode) => {
      setModeState(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
    },
  }), [mode, resolved]);

  return (
    <ThemeModeContext.Provider value={value}>
      <FluentProvider theme={resolved === 'dark' ? darkTheme : lightTheme} style={{ height: '100%' }}>
        {children}
      </FluentProvider>
    </ThemeModeContext.Provider>
  );
};
