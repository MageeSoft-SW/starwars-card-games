import React, { useEffect, useMemo, useState } from 'react';
import { FluentProvider } from '@fluentui/react-components';
import { darkTheme, lightTheme } from './appTheme';
import { ThemeModeContext, type ThemeMode } from './themeContextValue';
import { applyZoom, readUiScale, resolveZoom, saveUiScale, type UiScale } from './uiScale';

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

  const [uiScale, setUiScaleState] = useState<UiScale>(readUiScale);
  const [zoom, setZoom] = useState<number>(() => resolveZoom(readUiScale()));

  // Recompute the automatic zoom when the window changes size
  useEffect(() => {
    const update = () => setZoom(resolveZoom(uiScale));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [uiScale]);

  useEffect(() => { applyZoom(zoom); }, [zoom]);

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
    uiScale,
    zoom,
    setUiScale: (next: UiScale) => {
      setUiScaleState(next);
      saveUiScale(next);
    },
  }), [mode, resolved, uiScale, zoom]);

  return (
    <ThemeModeContext.Provider value={value}>
      <FluentProvider theme={resolved === 'dark' ? darkTheme : lightTheme} style={{ height: '100%' }}>
        {children}
      </FluentProvider>
    </ThemeModeContext.Provider>
  );
};
