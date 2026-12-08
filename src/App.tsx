import { useState } from 'react';
import {
  Breadcrumb,
  BreadcrumbButton,
  BreadcrumbDivider,
  BreadcrumbItem,
  Button,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuGroupHeader,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Text,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  DarkTheme24Regular,
  Desktop20Regular,
  Games24Regular,
  Navigation24Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
} from '@fluentui/react-icons';
import HomePage from './components/HomePage';
import AudioMenu from './components/AudioMenu';
import { useThemeMode } from './theme/useThemeMode';
import type { ThemeMode } from './theme/themeContextValue';
import { UI_SCALES, type UiScale } from './theme/uiScale';
import PazaakGameLayout from './games/pazaak/PazaakGameLayout';
import PazaakRules from './games/pazaak/PazaakRules';
import SabaccGameLayout from './games/sabacc/SabaccGameLayout';
import SabaccRules from './games/sabacc/SabaccRules';
import SabaccOnline from './games/sabacc/SabaccOnline';
import DejarikGameLayout from './games/dejarik/DejarikGameLayout';
import DejarikRules from './games/dejarik/DejarikRules';
import DejarikOnline from './games/dejarik/DejarikOnline';
import MultiplayerSetup from './components/MultiplayerSetup';
import AppNavigation from './components/AppNavigation';
import { NotificationProvider } from './components/NotificationSystem';
import { MultiplayerProvider, useMultiplayer } from './contexts/MultiplayerContext';
import { SvgDefs } from './components/svg';
import { ROUTES, isGameRoute, type GameRoute, type Route } from './navigation';
import { ScreenActiveContext } from './screenActive';
import RulesDialog from './components/RulesDialog';

const SIDEBAR_KEY = 'swcg.sidebarOpen';

const readSidebarPref = (): boolean => {
  try {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored !== null) return stored === 'true';
  } catch { /* storage unavailable */ }
  return typeof window !== 'undefined' ? window.innerWidth >= 1280 : true;
};

const useStyles = makeStyles({
  app: {
    display: 'flex',
    flexDirection: 'column',
    height: 'calc(100 * var(--vh))',
    width: 'calc(100 * var(--vw))',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
    flexShrink: 0,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    minWidth: 0,
  },
  brandText: {
    '@media (max-width: 600px)': { display: 'none' },
  },
  crumbs: {
    display: 'contents',
    '@media (max-width: 900px)': { display: 'none' },
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  body: {
    display: 'flex',
    flex: 1,
    minHeight: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
  },
  gameContent: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
  },
});

const AppContent = () => {
  const styles = useStyles();
  const [route, setRoute] = useState<Route>('home');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(readSidebarPref);
  const multiplayer = useMultiplayer();
  const { mode, setMode, uiScale, setUiScale, zoom } = useThemeMode();

  // Game screens stay mounted once opened, so navigating away pauses a match instead of losing it
  const [mountedGames, setMountedGames] = useState<GameRoute[]>([]);
  const [sessionKeys, setSessionKeys] = useState<Record<GameRoute, number>>({ pazaak: 0, 'pazaak-multiplayer': 0, sabacc: 0, 'sabacc-multiplayer': 0, dejarik: 0, 'dejarik-multiplayer': 0 });
  const [rulesFor, setRulesFor] = useState<'pazaak' | 'sabacc' | 'dejarik' | null>(null);

  const navigate = (next: Route) => {
    // Rules for the game you are playing open as an overlay instead of leaving the table
    if (next === 'pazaak-rules' && (route === 'pazaak' || route === 'pazaak-multiplayer')) { setRulesFor('pazaak'); return; }
    if (next === 'sabacc-rules' && (route === 'sabacc' || route === 'sabacc-multiplayer')) { setRulesFor('sabacc'); return; }
    if (next === 'dejarik-rules' && (route === 'dejarik' || route === 'dejarik-multiplayer')) { setRulesFor('dejarik'); return; }
    if (isGameRoute(next)) setMountedGames(g => (g.includes(next) ? g : [...g, next]));
    setRoute(next);
  };
  const goHome = () => setRoute('home');
  /** Explicitly leave a game: discard its session and go home. */
  const exitGame = (game: GameRoute) => {
    setMountedGames(g => g.filter(r => r !== game));
    setSessionKeys(k => ({ ...k, [game]: k[game] + 1 }));
    setRoute('home');
  };

  const toggleSidebar = () => {
    setSidebarOpen(open => {
      try { localStorage.setItem(SIDEBAR_KEY, String(!open)); } catch { /* ignore */ }
      return !open;
    });
  };

  const renderGame = (game: GameRoute) => {
    switch (game) {
      case 'pazaak':
        return <PazaakGameLayout onOpenMultiplayer={() => navigate('pazaak-multiplayer')} onOpenRules={() => setRulesFor('pazaak')} onExit={() => exitGame('pazaak')} />;
      case 'pazaak-multiplayer':
        return multiplayer.state.gamePhase === 'playing'
          ? <PazaakGameLayout initialMode="multiplayer" onOpenMultiplayer={() => navigate('pazaak-multiplayer')} onOpenRules={() => setRulesFor('pazaak')} onExit={() => exitGame('pazaak-multiplayer')} />
          : <MultiplayerSetup onGameStart={() => { /* screen switches when the multiplayer phase becomes 'playing' */ }} />;
      case 'sabacc':
        return <SabaccGameLayout onExit={() => exitGame('sabacc')} onOpenRules={() => setRulesFor('sabacc')} onOpenMultiplayer={() => navigate('sabacc-multiplayer')} />;
      case 'sabacc-multiplayer':
        return <SabaccOnline onExit={() => exitGame('sabacc-multiplayer')} onOpenRules={() => setRulesFor('sabacc')} />;
      case 'dejarik':
        return <DejarikGameLayout onExit={() => exitGame('dejarik')} onOpenRules={() => setRulesFor('dejarik')} onOpenMultiplayer={() => navigate('dejarik-multiplayer')} />;
      case 'dejarik-multiplayer':
        return <DejarikOnline onExit={() => exitGame('dejarik-multiplayer')} onOpenRules={() => setRulesFor('dejarik')} />;
    }
  };

  const renderPage = () => {
    switch (route) {
      case 'pazaak-rules':
        return <PazaakRules onBack={goHome} onPlayAI={() => navigate('pazaak')} onPlayPvP={() => navigate('pazaak-multiplayer')} />;
      case 'sabacc-rules':
        return <SabaccRules onBack={goHome} onPlay={() => navigate('sabacc')} />;
      case 'dejarik-rules':
        return <DejarikRules onBack={goHome} onPlay={() => navigate('dejarik')} />;
      case 'home':
        return <HomePage onNavigate={navigate} />;
      default:
        return null;
    }
  };

  const info = ROUTES[route];
  const isGameScreen = isGameRoute(route);

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Tooltip content={sidebarOpen ? 'Hide menu' : 'Show menu'} relationship="label">
            <Button appearance="subtle" icon={<Navigation24Regular />} onClick={toggleSidebar} aria-expanded={sidebarOpen} />
          </Tooltip>
          <Breadcrumb aria-label="Location" size="large">
            <BreadcrumbItem>
              <BreadcrumbButton icon={<Games24Regular />} onClick={goHome} current={route === 'home'}>
                <span className={styles.brandText}>Star Wars Card Games</span>
              </BreadcrumbButton>
            </BreadcrumbItem>
            {info.game && (
              <span className={styles.crumbs}>
                <BreadcrumbDivider />
                <BreadcrumbItem>
                  <Text weight="semibold">{info.game}</Text>
                </BreadcrumbItem>
                <BreadcrumbDivider />
                <BreadcrumbItem>
                  <BreadcrumbButton current>{info.label}</BreadcrumbButton>
                </BreadcrumbItem>
              </span>
            )}
          </Breadcrumb>
        </div>
        <div className={styles.headerRight}>
          <AudioMenu />
          <Menu
            checkedValues={{ theme: [mode], scale: [String(uiScale)] }}
            onCheckedValueChange={(_, data) => {
              if (data.name === 'theme') setMode(data.checkedItems[0] as ThemeMode);
              if (data.name === 'scale') {
                const v = data.checkedItems[0];
                setUiScale(v === 'auto' ? 'auto' : (Number(v) as UiScale));
              }
            }}
          >
            <MenuTrigger disableButtonEnhancement>
              <Tooltip content="Display" relationship="label">
                <Button appearance="subtle" icon={<DarkTheme24Regular />} aria-label="Display settings" />
              </Tooltip>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuGroup>
                  <MenuGroupHeader>Theme</MenuGroupHeader>
                  <MenuItemRadio name="theme" value="system" icon={<Desktop20Regular />}>System</MenuItemRadio>
                  <MenuItemRadio name="theme" value="light" icon={<WeatherSunny20Regular />}>Light</MenuItemRadio>
                  <MenuItemRadio name="theme" value="dark" icon={<WeatherMoon20Regular />}>Dark</MenuItemRadio>
                </MenuGroup>
                <MenuDivider />
                <MenuGroup>
                  <MenuGroupHeader>Interface size</MenuGroupHeader>
                  {UI_SCALES.map(sc => (
                    <MenuItemRadio key={String(sc)} name="scale" value={String(sc)}>
                      {sc === 'auto' ? `Auto (${Math.round(zoom * 100)}%)` : `${Math.round(sc * 100)}%`}
                    </MenuItemRadio>
                  ))}
                </MenuGroup>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </header>

      <div className={styles.body}>
        {sidebarOpen && <AppNavigation route={route} onNavigate={navigate} />}
        <main className={isGameScreen ? styles.gameContent : styles.content}>
          {mountedGames.map(game => (
            <div key={`${game}-${sessionKeys[game]}`} style={{ display: route === game ? 'block' : 'none', height: '100%' }}>
              <ScreenActiveContext.Provider value={route === game}>
                {renderGame(game)}
              </ScreenActiveContext.Provider>
            </div>
          ))}
          {!isGameScreen && renderPage()}
        </main>
        <RulesDialog
          open={rulesFor !== null}
          title={rulesFor === 'sabacc' ? 'Corellian Spike Sabacc rules' : rulesFor === 'dejarik' ? 'Dejarik rules' : 'Pazaak rules'}
          onClose={() => setRulesFor(null)}
        >
          {rulesFor === 'pazaak' && <PazaakRules embedded onBack={() => setRulesFor(null)} onPlayAI={() => setRulesFor(null)} onPlayPvP={() => setRulesFor(null)} />}
          {rulesFor === 'sabacc' && <SabaccRules embedded onBack={() => setRulesFor(null)} onPlay={() => setRulesFor(null)} />}
          {rulesFor === 'dejarik' && <DejarikRules embedded onBack={() => setRulesFor(null)} onPlay={() => setRulesFor(null)} />}
        </RulesDialog>
      </div>
    </div>
  );
};

function App() {
  return (
    <NotificationProvider>
      <MultiplayerProvider>
        <SvgDefs />
        <AppContent />
      </MultiplayerProvider>
    </NotificationProvider>
  );
}

export default App;
