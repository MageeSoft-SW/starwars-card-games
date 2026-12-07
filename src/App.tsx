import { useState } from 'react';
import {
  Breadcrumb,
  BreadcrumbButton,
  BreadcrumbDivider,
  BreadcrumbItem,
  Button,
  Menu,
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
import SoundSettings from './components/SoundSettings';
import { useThemeMode } from './theme/useThemeMode';
import type { ThemeMode } from './theme/themeContextValue';
import PazaakGameLayout from './games/pazaak/PazaakGameLayout';
import PazaakRules from './games/pazaak/PazaakRules';
import SabaccGameLayout from './games/sabacc/SabaccGameLayout';
import SabaccRules from './games/sabacc/SabaccRules';
import MultiplayerSetup from './components/MultiplayerSetup';
import AppNavigation from './components/AppNavigation';
import { AudioPlayer } from './components/AudioPlayer';
import { NotificationProvider } from './components/NotificationSystem';
import { MultiplayerProvider, useMultiplayer } from './contexts/MultiplayerContext';
import { SvgDefs } from './components/svg';
import { ROUTES, type Route } from './navigation';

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
    height: '100vh',
    width: '100vw',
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
  const { mode, setMode } = useThemeMode();

  const navigate = (next: Route) => setRoute(next);
  const goHome = () => setRoute('home');

  const toggleSidebar = () => {
    setSidebarOpen(open => {
      try { localStorage.setItem(SIDEBAR_KEY, String(!open)); } catch { /* ignore */ }
      return !open;
    });
  };

  const renderRoute = () => {
    switch (route) {
      case 'pazaak':
        return <PazaakGameLayout onOpenMultiplayer={() => navigate('pazaak-multiplayer')} onExit={goHome} />;
      case 'pazaak-multiplayer':
        return multiplayer.state.gamePhase === 'playing'
          ? <PazaakGameLayout initialMode="multiplayer" onOpenMultiplayer={() => navigate('pazaak-multiplayer')} onExit={goHome} />
          : <MultiplayerSetup onGameStart={() => { /* screen switches when the multiplayer phase becomes 'playing' */ }} />;
      case 'pazaak-rules':
        return <PazaakRules onBack={goHome} onPlayAI={() => navigate('pazaak')} onPlayPvP={() => navigate('pazaak-multiplayer')} />;
      case 'sabacc':
        return <SabaccGameLayout onExit={goHome} onOpenRules={() => navigate('sabacc-rules')} />;
      case 'sabacc-rules':
        return <SabaccRules onBack={goHome} onPlay={() => navigate('sabacc')} />;
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  const info = ROUTES[route];
  const isGameScreen = route === 'pazaak' || route === 'pazaak-multiplayer' || route === 'sabacc';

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
          <AudioPlayer title="Music" autoPlay={true} loop={true} volume={0.3} />
          <SoundSettings />
          <Menu
            checkedValues={{ theme: [mode] }}
            onCheckedValueChange={(_, data) => setMode(data.checkedItems[0] as ThemeMode)}
          >
            <MenuTrigger disableButtonEnhancement>
              <Tooltip content="Theme" relationship="label">
                <Button appearance="subtle" icon={<DarkTheme24Regular />} />
              </Tooltip>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItemRadio name="theme" value="system" icon={<Desktop20Regular />}>System</MenuItemRadio>
                <MenuItemRadio name="theme" value="light" icon={<WeatherSunny20Regular />}>Light</MenuItemRadio>
                <MenuItemRadio name="theme" value="dark" icon={<WeatherMoon20Regular />}>Dark</MenuItemRadio>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </header>

      <div className={styles.body}>
        {sidebarOpen && <AppNavigation route={route} onNavigate={navigate} />}
        <main className={isGameScreen ? styles.gameContent : styles.content}>
          {renderRoute()}
        </main>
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
