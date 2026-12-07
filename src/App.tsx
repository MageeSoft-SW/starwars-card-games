import { useState } from 'react';
import {
  Badge,
  Body1,
  Breadcrumb,
  BreadcrumbButton,
  BreadcrumbDivider,
  BreadcrumbItem,
  Button,
  Card,
  FluentProvider,
  Text,
  Title1,
  Title3,
  Tooltip,
  makeStyles,
  tokens,
  webLightTheme,
} from '@fluentui/react-components';
import {
  Book24Regular,
  Bot24Regular,
  Games24Regular,
  Group24Regular,
  Navigation24Regular,
} from '@fluentui/react-icons';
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
  home: {
    maxWidth: '1400px',
    margin: '0 auto',
    padding: 'clamp(16px, 2vw, 48px)',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  menuGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: tokens.spacingVerticalL,
  },
  gameCard: {
    padding: tokens.spacingVerticalL,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  gameTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
  },
  gameActions: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
    marginTop: 'auto',
  },
});

const AppContent = () => {
  const styles = useStyles();
  const [route, setRoute] = useState<Route>('home');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(readSidebarPref);
  const multiplayer = useMultiplayer();

  const navigate = (next: Route) => setRoute(next);
  const goHome = () => setRoute('home');

  const toggleSidebar = () => {
    setSidebarOpen(open => {
      try { localStorage.setItem(SIDEBAR_KEY, String(!open)); } catch { /* ignore */ }
      return !open;
    });
  };

  const renderHome = () => (
    <div className={styles.home}>
      <Title1>Choose a game</Title1>
      <div className={styles.menuGrid}>
        <Card className={styles.gameCard}>
          <div className={styles.gameTitleRow}>
            <Title3>Pazaak</Title3>
            <Badge appearance="filled" color="success">Available</Badge>
          </div>
          <Body1>Get as close to 20 as you can without going over, using the main deck and a hand of four side cards.</Body1>
          <div className={styles.gameActions}>
            <Button appearance="primary" icon={<Bot24Regular />} onClick={() => navigate('pazaak')}>Play vs AI</Button>
            <Button icon={<Group24Regular />} onClick={() => navigate('pazaak-multiplayer')}>Multiplayer</Button>
            <Button appearance="subtle" icon={<Book24Regular />} onClick={() => navigate('pazaak-rules')}>Rules</Button>
          </div>
        </Card>

        <Card className={styles.gameCard}>
          <div className={styles.gameTitleRow}>
            <Title3>Corellian Spike Sabacc</Title3>
            <Badge appearance="filled" color="success">Available</Badge>
          </div>
          <Body1>Get your hand as close to zero as you can across three rounds of trading, betting and spike dice. A Sabacc wins the Sabacc pot.</Body1>
          <div className={styles.gameActions}>
            <Button appearance="primary" icon={<Bot24Regular />} onClick={() => navigate('sabacc')}>Play vs AI</Button>
            <Tooltip content="Multiplayer Sabacc is coming soon" relationship="label">
              <Button icon={<Group24Regular />} disabled>Multiplayer</Button>
            </Tooltip>
            <Button appearance="subtle" icon={<Book24Regular />} onClick={() => navigate('sabacc-rules')}>Rules</Button>
          </div>
        </Card>

        <Card className={styles.gameCard}>
          <div className={styles.gameTitleRow}>
            <Title3>Kessel Sabacc</Title3>
            <Badge appearance="filled" color="warning">Coming soon</Badge>
          </div>
          <Body1>A faster Sabacc variant with impostor cards and two-card hands.</Body1>
        </Card>
      </div>
    </div>
  );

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
        return renderHome();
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
                Star Wars Card Games
              </BreadcrumbButton>
            </BreadcrumbItem>
            {info.game && (
              <>
                <BreadcrumbDivider />
                <BreadcrumbItem>
                  <Text weight="semibold">{info.game}</Text>
                </BreadcrumbItem>
                <BreadcrumbDivider />
                <BreadcrumbItem>
                  <BreadcrumbButton current>{info.label}</BreadcrumbButton>
                </BreadcrumbItem>
              </>
            )}
          </Breadcrumb>
        </div>
        <div className={styles.headerRight}>
          <AudioPlayer title="Music" autoPlay={true} loop={true} volume={0.3} />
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
    <FluentProvider theme={webLightTheme}>
      <NotificationProvider>
        <MultiplayerProvider>
          <SvgDefs />
          <AppContent />
        </MultiplayerProvider>
      </NotificationProvider>
    </FluentProvider>
  );
}

export default App;
