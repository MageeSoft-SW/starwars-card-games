// Single source of truth for app navigation: every button, menu item and nav link
// routes through these ids so the same label always goes to the same place.

export type Route =
  | 'home'
  | 'pazaak'
  | 'pazaak-multiplayer'
  | 'pazaak-rules'
  | 'sabacc'
  | 'sabacc-multiplayer'
  | 'sabacc-rules'
  | 'dejarik'
  | 'dejarik-multiplayer'
  | 'dejarik-rules';

export const ROUTES: Record<Route, { game?: string; label: string }> = {
  home: { label: 'Home' },
  pazaak: { game: 'Pazaak', label: 'Play vs AI' },
  'pazaak-multiplayer': { game: 'Pazaak', label: 'Multiplayer' },
  'pazaak-rules': { game: 'Pazaak', label: 'Rules' },
  sabacc: { game: 'Corellian Spike Sabacc', label: 'Play vs AI' },
  'sabacc-multiplayer': { game: 'Corellian Spike Sabacc', label: 'Multiplayer' },
  'sabacc-rules': { game: 'Corellian Spike Sabacc', label: 'Rules' },
  dejarik: { game: 'Dejarik', label: 'Play' },
  'dejarik-multiplayer': { game: 'Dejarik', label: 'Multiplayer' },
  'dejarik-rules': { game: 'Dejarik', label: 'Rules' },
};

export const isRoute = (value: string): value is Route => value in ROUTES;

export type GameRoute = 'pazaak' | 'pazaak-multiplayer' | 'sabacc' | 'sabacc-multiplayer' | 'dejarik' | 'dejarik-multiplayer';
export const isGameRoute = (r: Route): r is GameRoute => r === 'pazaak' || r === 'pazaak-multiplayer' || r === 'sabacc' || r === 'sabacc-multiplayer' || r === 'dejarik' || r === 'dejarik-multiplayer';
