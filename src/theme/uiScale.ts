// Interface scale. "auto" picks a zoom so large viewports (e.g. 4K at 100% OS scaling, which
// reports 3840 CSS px) get the same comfortable density as a 2560×1440 screen. A fixed value
// lets players choose their own size. Applied as CSS zoom on <html>; see --vw/--vh in index.css.

export type UiScale = 'auto' | 1 | 1.25 | 1.5 | 1.75 | 2;
export const UI_SCALES: UiScale[] = ['auto', 1, 1.25, 1.5, 1.75, 2];

const STORAGE_KEY = 'swcg.uiScale';
const REFERENCE = { width: 2560, height: 1440 };

export function readUiScale(): UiScale {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'auto' || raw === null) return 'auto';
    const n = Number(raw);
    if (UI_SCALES.includes(n as UiScale)) return n as UiScale;
  } catch { /* storage unavailable */ }
  return 'auto';
}

export function saveUiScale(scale: UiScale) {
  try { localStorage.setItem(STORAGE_KEY, String(scale)); } catch { /* ignore */ }
}

export function resolveZoom(scale: UiScale): number {
  if (scale !== 'auto') return scale;
  if (typeof window === 'undefined') return 1;
  const z = Math.min(window.innerWidth / REFERENCE.width, window.innerHeight / REFERENCE.height);
  // Only ever scale up, in small steps so text stays crisp
  return Math.max(1, Math.min(2.5, Math.round(z * 4) / 4));
}

export function applyZoom(zoom: number) {
  const root = document.documentElement;
  root.style.setProperty('--zoom', String(zoom));
  (root.style as CSSStyleDeclaration & { zoom: string }).zoom = zoom === 1 ? '' : String(zoom);
}
